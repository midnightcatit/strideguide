import { sanitizeText } from '@strideguide/shared/writing';
import {
	GROUND_ONLY_FACTS,
	NO_DISTANCE_OR_PACE,
	NO_INVENTED_NUMBER,
	writingSystemPrompt,
} from '@strideguide/shared/prompt';
import type {
	MobilityIntent,
	QualityKind,
	StrengthIntent,
	VolumeIntent,
	WeekShape,
	WeekOnePattern,
} from '@strideguide/shared/plan';
import { runAi, type AiMessage } from './ai';
import type { Env } from '../env';

const ALL: QualityKind[] = ['tempo', 'hills', 'interval', 'race-pace'];
const INTENTS: VolumeIntent[] = ['ease', 'hold', 'build'];
const STRENGTH_INTENTS: StrengthIntent[] = ['ease', 'hold', 'build'];
const MOBILITY_INTENTS: MobilityIntent[] = ['ease', 'hold', 'build'];

/**
 * Weeks per model call, chosen so one reply stays well inside the output cap. The
 * engine's plan can run past twenty weeks, and one call for all of them truncates
 * the JSON past the token limit and reads as no reply at all, so the shaping
 * silently did nothing. Batching keeps each reply whole, and a single dropped
 * call costs one batch, not the whole plan.
 */
export const SHAPE_BATCH_SIZE = 8;

export interface ShapeContext {
	goalName: string;
	weeks: {
		weekNumber: number;
		phase: string;
		volumeKm: number;
		/** Strength sessions the engine has laid out for the week. */
		strengthDays?: number;
		/** Mobility sessions the engine has laid out for the week. */
		mobilityDays?: number;
	}[];
	/** Quality kinds this profile allows. */
	allowed: QualityKind[];
	/** Baseline and preferences to reason from. */
	prefs: Record<string, unknown>;
	/** What the runner has actually been doing, from their own logs. */
	fitness?: {
		recentWeeklyKm?: number;
		rpeTrend?: 'rising' | 'steady' | 'falling';
		likedTypes?: string[];
		dislikedTypes?: string[];
		samples?: number;
	};
	/**
	 * The runner's approved week one, when the plan is being rebuilt from it. The
	 * model shapes the later weeks around these days, types and added workouts.
	 */
	weekOne?: WeekOnePattern;
}

/** A one-line read of the approved week one, or empty when there is none. */
function weekOneLine(weekOne?: WeekOnePattern): string {
	if (!weekOne || !weekOne.days.length) return '';
	const days = weekOne.days.map((d) => `day ${d.day} ${d.slot} ${d.type}`);
	const added = weekOne.recurring.map((r) => `day ${r.day} ${r.slot} the ${r.type} they added`);
	const bits = [`the days the runner trains: ${days.join('; ')}`];
	if (added.length) bits.push(`workouts to keep on their days: ${added.join('; ')}`);
	if (weekOne.qualityKinds.length)
		bits.push(`quality in week one: ${weekOne.qualityKinds.join(', ')}`);
	return ` The runner approved their first week: ${bits.join('. ')}. Shape the later weeks around that pattern, keeping the same training days and mirroring the session types and any added workouts.`;
}

/** A one-line read of the runner's recent training, or empty when there is none. */
function fitnessLine(fitness: ShapeContext['fitness']): string {
	if (!fitness || (fitness.samples ?? 0) <= 0) return '';
	const bits: string[] = [];
	if (fitness.recentWeeklyKm) bits.push(`about ${fitness.recentWeeklyKm} km a week`);
	if (fitness.rpeTrend) bits.push(`effort lately ${fitness.rpeTrend}`);
	if (fitness.likedTypes?.length) bits.push(`rated ${fitness.likedTypes.join(', ')} well`);
	if (fitness.dislikedTypes?.length) bits.push(`rated ${fitness.dislikedTypes.join(', ')} poorly`);
	if (!bits.length) return '';
	return ` What the runner has actually been doing: ${bits.join('; ')}. Lean toward the sessions they rated well and away from the ones they did not, when the phase allows it.`;
}

function extractJsonArray(text: string): unknown[] | null {
	const start = text.indexOf('[');
	const end = text.lastIndexOf(']');
	if (start === -1 || end === -1 || end <= start) return null;
	try {
		const parsed = JSON.parse(text.slice(start, end + 1));
		return Array.isArray(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

/** A model answer kept only when it names a choice in the closed set, else dropped. */
function pickEnum<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
	const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
	return allowed.includes(raw as T) ? (raw as T) : undefined;
}

/** Turn one model row into a week shape, dropping anything outside the closed set. */
function mapEntry(raw: unknown, ctx: ShapeContext): WeekShape | undefined {
	if (!raw || typeof raw !== 'object') return undefined;
	const row = raw as Record<string, unknown>;
	const qualityRaw = pickEnum(row.qualityKind, ALL);
	const qualityKind = qualityRaw && ctx.allowed.includes(qualityRaw) ? qualityRaw : undefined;
	const emphasis =
		typeof row.emphasis === 'string' ? sanitizeText(row.emphasis).slice(0, 140) : undefined;
	const volumeIntent = pickEnum(row.volumeIntent, INTENTS);
	const strengthIntent = pickEnum(row.strengthIntent, STRENGTH_INTENTS);
	const mobilityIntent = pickEnum(row.mobilityIntent, MOBILITY_INTENTS);
	if (!qualityKind && !emphasis && !volumeIntent && !strengthIntent && !mobilityIntent)
		return undefined;
	return {
		qualityKind,
		emphasis: emphasis || undefined,
		volumeIntent,
		strengthIntent,
		mobilityIntent,
	};
}

/** The messages one batch of weeks is shaped with, built to the shared standard. */
function buildShapeMessages(ctx: ShapeContext): AiMessage[] {
	const system = writingSystemPrompt({
		role: 'a coach shaping a plan the engine has already laid out, across running, strength and mobility',
		job: "For each week, choose the kind of quality session, whether to hold, ease or build that week's volume, strength and mobility, and write a short line on what the week is for, using the goal, the phase and the runner's preferences.",
		grounded: [
			'The engine has already computed every number and laid out every session. You choose only within the closed sets below and never change a distance, a count or a pace.',
			GROUND_ONLY_FACTS,
			NO_INVENTED_NUMBER,
			NO_DISTANCE_OR_PACE,
		],
		contract: [
			'Reply with ONLY a JSON array, one object per week, in order: {"qualityKind": "...", "volumeIntent": "...", "strengthIntent": "...", "mobilityIntent": "...", "emphasis": "..."}.',
			`qualityKind must be one of: ${ctx.allowed.join(', ')}.`,
			'volumeIntent, strengthIntent and mobilityIntent must each be one of: ease, hold, build.',
			'Write nothing before or after the array.',
		],
		scope: [
			'The emphasis is 16 words or fewer, and must never state a distance or a unit, since it is stored and shown whatever units the runner later picks.',
		],
		rules: [
			'Most weeks build; hold or ease suits a recovery week or the week before a hard block, and easing strength or mobility suits a week that is already heavy.',
			"strengthIntent leans the week's strength work and mobilityIntent the stretching; a week the engine gives no strength or mobility can just hold.",
		],
	});
	return [
		{ role: 'system', content: system },
		{
			role: 'user',
			content: `Goal: ${ctx.goalName}. Runner preferences: ${JSON.stringify(ctx.prefs)}.${fitnessLine(ctx.fitness)}${weekOneLine(ctx.weekOne)} Weeks: ${JSON.stringify(ctx.weeks)}`,
		},
	];
}

/**
 * Shape one batch of weeks. Returns the shapes aligned to the batch, and whether
 * the reply read as an array of the right length. A dropped call is retried once;
 * a reply that is not a full array is not a failure worth repeating.
 */
async function shapeBatch(
	env: Env,
	ctx: ShapeContext,
	weeks: ShapeContext['weeks'],
): Promise<{ shapes: (WeekShape | undefined)[]; parsed: boolean }> {
	const batchCtx: ShapeContext = { ...ctx, weeks };
	const messages = buildShapeMessages(batchCtx);
	const empty = () => weeks.map(() => undefined);
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await runAi(env, messages, {
				maxTokens: Math.min(1600, 240 + weeks.length * 90),
				timeoutMs: 4000,
			});
			const arr = extractJsonArray(res.text);
			if (!arr || arr.length !== weeks.length) return { shapes: empty(), parsed: false };
			return { shapes: arr.map((entry) => mapEntry(entry, batchCtx)), parsed: true };
		} catch {
			// Retry once on a dropped call; fall through to no shapes for this batch.
		}
	}
	return { shapes: empty(), parsed: false };
}

/**
 * Ask the model to shape the plan, one choice per week, within the profile's
 * rules. Bounded and best-effort: on any failure it returns null, and the
 * deterministic plan stands unchanged. Runs in batches so a long plan is shaped
 * whole, and a batch the model never answers costs only its own weeks. Every
 * choice is validated here and again in the engine, so a bad answer can never
 * produce a broken plan.
 */
export async function shapePlan(
	env: Env,
	ctx: ShapeContext,
): Promise<(WeekShape | undefined)[] | null> {
	if (!ctx.allowed.length || !ctx.weeks.length) return null;

	const out: (WeekShape | undefined)[] = [];
	let anyParsed = false;
	for (let b = 0; b < ctx.weeks.length; b += SHAPE_BATCH_SIZE) {
		const part = ctx.weeks.slice(b, b + SHAPE_BATCH_SIZE);
		const { shapes, parsed } = await shapeBatch(env, ctx, part);
		if (parsed) anyParsed = true;
		out.push(...shapes);
	}
	return anyParsed ? out : null;
}
