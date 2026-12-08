import type { Env } from '../env';
import { runAi, type AiMessage } from './ai';
import {
	gateGroundedText,
	GROUND_ONLY_FACTS,
	NO_DISTANCE_OR_PACE,
	NO_INVENTED_NUMBER,
	OUT_OF_SCOPE_ANSWER,
	writingSystemPrompt,
} from '@strideguide/shared/prompt';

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

/** Deterministic fallback review, used whenever AI is unavailable or fails. */
export function templatePlanReview(ctx: PlanReviewContext): string {
	const startFocus = PHASE_FOCUS[ctx.phases[0] ?? 'base'] ?? 'building the aerobic base';
	const strength =
		ctx.strengthPerWeek > 0
			? ` Strength work runs alongside it, ${ctx.strengthPerWeek} session${ctx.strengthPerWeek === 1 ? '' : 's'} a week, to protect the joints that carry the running.`
			: '';
	const ageNote =
		ctx.age && ctx.age >= 50
			? ' Your age band shapes how gently the plan climbs, with recovery built in. '
			: ' ';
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

/** The review may run a little long, but it sits in a card. */
const MAX_LEN = 1200;

/**
 * The plan facts a review may draw on, as text. Every number the review may state
 * is here: the plan length, the phase count, the strength sessions a week and the
 * runner's age. Nothing else is allowed through the gate.
 */
function reviewFactsText(ctx: PlanReviewContext): string {
	return JSON.stringify({
		goal: ctx.goalName,
		totalWeeks: ctx.totalWeeks,
		phaseCount: ctx.phases.length,
		phases: ctx.phases,
		strengthPerWeek: ctx.strengthPerWeek,
		age: ctx.age ?? null,
		firstWeek: ctx.firstWeek,
	});
}

/**
 * Clean the review and keep it only when it is safe to show: non-empty after
 * sanitizing, within the length bound, carrying no distance or pace, and stating
 * no number the plan facts did not already hold. Runs the shared grounded gate
 * (packages/shared/src/prompt.ts). Returns the cleaned text, or undefined so the
 * caller uses the deterministic review.
 */
export function gatePlanReview(ctx: PlanReviewContext, candidate: string): string | undefined {
	return gateGroundedText(candidate, {
		factsText: reviewFactsText(ctx),
		maxLength: MAX_LEN,
		banUnits: true,
	}).text;
}

/**
 * Best-effort AI plan review: a short, human paragraph on why the plan is shaped
 * as it is, what to expect this week, and what to expect as it moves forward.
 * Always returns usable text: falls back to the deterministic template on any
 * failure, rejects a reply that bakes in units or states a number the plan facts
 * did not carry, and retries a dropped call once so a transient hiccup does not
 * cost the review.
 */
export async function reviewPlan(env: Env, ctx: PlanReviewContext): Promise<PlanReviewResult> {
	const fallback = templatePlanReview(ctx);
	const messages: AiMessage[] = [
		{
			role: 'system',
			content: writingSystemPrompt({
				role: 'a sports-scientist running coach writing a short review of a plan you just built',
				job: 'Write one short paragraph that says, in order, why the plan is shaped the way it is, what the runner should expect this week, and what to expect as the plan moves forward.',
				grounded: [
					'Use only the plan facts you are given: the goal, the plan length, its phases, its strength sessions a week, and the first week sessions.',
					GROUND_ONLY_FACTS,
					NO_INVENTED_NUMBER,
					NO_DISTANCE_OR_PACE,
					OUT_OF_SCOPE_ANSWER,
				],
				contract: [
					'Reply with only the review paragraph, nothing before or after it.',
					'About 90 to 130 words, as one paragraph. No headings, no lists.',
				],
				scope: ['Speak warmly and plainly, as if talking to the runner.'],
				rules: [
					'Where a training principle matters, describe it in plain words instead of naming research or citing anything.',
				],
			}),
		},
		{
			role: 'user',
			content: `Goal: ${ctx.goalName}. Plan length: ${ctx.totalWeeks} weeks. Phases, in order: ${ctx.phases.join(', ')}. Strength sessions a week: ${ctx.strengthPerWeek}.${ctx.age ? ` Runner age: ${ctx.age}.` : ''} First week sessions: ${ctx.firstWeek.join(', ')}.`,
		},
	];
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await runAi(env, messages, { maxTokens: 500, timeoutMs: 4000 });
			const text = gatePlanReview(ctx, res.text);
			if (text) return { text, usedAi: true, model: res.model };
			// The model did reply, so a repeat is unlikely to read any better.
			break;
		} catch {
			// Retry once on a dropped call; fall through to the deterministic review.
		}
	}
	return { text: fallback, usedAi: false };
}
