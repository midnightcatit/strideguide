import type { Env } from '../env';
import { runAi, type AiMessage } from './ai';
import { sanitizeText, WRITING_RULES } from '@strideguide/shared/writing';

/**
 * Each phase as one clause about what the week does, rather than a repeat of the
 * phase's own label, so the deterministic fallback reads as a note about the week.
 * Unit-free on purpose, since a runner may read kilometres or miles.
 */
const PHASE_FOCUS: Record<string, string> = {
	base: 'volume builds while every run stays easy',
	build: 'quality returns and volume keeps climbing',
	peak: 'volume starts to come down as goal pace sharpens',
	taper: 'volume drops away and short efforts keep the legs sharp',
	recovery: 'volume eases back and the legs stay fresh',
};

/** Deterministic fallback summary, used whenever AI is unavailable or fails. */
export function templateWeekSummary(weekNumber: number, phase: string, volumeKm: number): string {
	const focus = PHASE_FOCUS[phase] ?? phase;
	return `Week ${weekNumber}: ${focus}.`;
}

/**
 * What the plan review is written from. No distances or paces: the text is stored.
 */
export interface PlanReviewContext {
	goalName: string;
	totalWeeks: number;
	/** Age in whole years, when the runner gave one. Drives the age-band wording. */
	age?: number;
	/** Phase of each week, in order (base, build, peak, taper, recovery). */
	phases: string[];
	/** Strength sessions a week, so the review can name the balance. */
	strengthPerWeek: number;
	/** The first week's session names, plainly. */
	firstWeek: string[];
}

// A baked distance, pace or unit token, e.g. "5 km", "3.1 mi", "5:30 /km". The
// stored review must stay unit-free, so a reply that carries one is rejected and
// the deterministic template is used instead.
const BAKED_UNIT = /\d\s*(km|mi|kilometres?|kilometers?|miles?|metres?|meters?|yards?)\b|\b\d{1,2}:\d{2}\s*\/\s*(km|mi)\b/i;

/** Deterministic fallback review, used whenever AI is unavailable or fails. */
export function templatePlanReview(ctx: PlanReviewContext): string {
	const startFocus = PHASE_FOCUS[ctx.phases[0] ?? 'base'] ?? 'building the aerobic base';
	const strength =
		ctx.strengthPerWeek > 0
			? ` Strength work runs alongside it, ${ctx.strengthPerWeek} session${ctx.strengthPerWeek === 1 ? '' : 's'} a week, to protect the joints that carry the running.`
			: '';
	const ageNote = ctx.age && ctx.age >= 50 ? ' Your age band shapes how gently the plan climbs, with recovery built in. ' : ' ';
	return (
		`This plan is built for ${ctx.goalName}, starting by ${startFocus}.` +
		` This week keeps the effort controlled so you can absorb the work, and the weeks build from there toward the goal, with lighter weeks to recover.` +
		ageNote +
		strength +
		' Trust the easy days and let the harder ones come to you.'
	);
}

export interface PlanReviewResult {
	text: string;
	usedAi: boolean;
	model?: string;
}

/**
 * Best-effort AI plan review: a short, human paragraph on why the plan is shaped
 * as it is, what to expect this week, and what to expect as it moves forward.
 * Always returns usable text: falls back to the deterministic template on any
 * failure, and rejects a reply that bakes in units, since the text is stored.
 */
export async function reviewPlan(env: Env, ctx: PlanReviewContext): Promise<PlanReviewResult> {
	const fallback = templatePlanReview(ctx);
	try {
		const messages: AiMessage[] = [
			{
				role: 'system',
				content: `${WRITING_RULES}

You are a sports-scientist running coach writing a short review of a plan you just built. Write one short paragraph, about 90 to 130 words, that covers three things in order: why this plan is shaped the way it is, what the runner should expect this week, and what to expect as the plan moves forward. Write warmly and plainly, as if talking to the runner. No headings, no lists. Never state a distance, a pace or any unit, and never invent research or citations. Where a training principle matters, describe it in plain words instead.`,
			},
			{
				role: 'user',
				content: `Goal: ${ctx.goalName}. Plan length: ${ctx.totalWeeks} weeks. Phases, in order: ${ctx.phases.join(', ')}. Strength sessions a week: ${ctx.strengthPerWeek}.${ctx.age ? ` Runner age: ${ctx.age}.` : ''} First week sessions: ${ctx.firstWeek.join(', ')}.`,
			},
		];
		const res = await runAi(env, messages, { maxTokens: 500, timeoutMs: 4000 });
		const text = sanitizeText(res.text).slice(0, 1200);
		if (text && !BAKED_UNIT.test(text)) return { text, usedAi: true, model: res.model };
	} catch {
		// fall through to the deterministic review
	}
	return { text: fallback, usedAi: false };
}
