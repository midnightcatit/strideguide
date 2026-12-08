import { expect, it } from 'vitest';
import type { Env } from '../env';
import {
	gatePlanReview,
	reviewPlan,
	templatePlanReview,
	type PlanReviewContext,
} from './narration';

/** A stub Env whose Workers AI binding is whatever the test hands it. */
function envWithAi(run: (model: unknown, opts: unknown) => Promise<unknown>): Env {
	return { AI: { run } } as unknown as Env;
}

const ctx: PlanReviewContext = {
	goalName: 'Half marathon',
	totalWeeks: 12,
	phases: ['base', 'build', 'peak', 'taper'],
	strengthPerWeek: 2,
	firstWeek: ['Easy run', 'Strength'],
};

it('keeps a review that only states figures the plan facts carry', () => {
	expect(
		gatePlanReview(
			ctx,
			'This plan is built for the half marathon across 12 weeks, with 2 strength sessions a week.',
		),
	).toBe(
		'This plan is built for the half marathon across 12 weeks, with 2 strength sessions a week.',
	);
	expect(gatePlanReview(ctx, 'It moves through 4 phases.')).toBe('It moves through 4 phases.');
});

it('drops a review that invents a number or bakes in a distance', () => {
	expect(gatePlanReview(ctx, 'This plan runs for 16 weeks.')).toBeUndefined();
	expect(gatePlanReview(ctx, 'You will run 5 km this week.')).toBeUndefined();
	expect(gatePlanReview(ctx, '   ')).toBeUndefined();
});

it('falls back to the deterministic review when the model is unavailable', async () => {
	const env = envWithAi(async () => {
		throw new Error('daily limit');
	});
	const result = await reviewPlan(env, ctx);
	expect(result.usedAi).toBe(false);
	expect(result.text).toBe(templatePlanReview(ctx));
});

it('retries a dropped call once and keeps the review it then returns', async () => {
	let calls = 0;
	const env = envWithAi(async () => {
		calls++;
		if (calls === 1) throw new Error('rate limited');
		return {
			response:
				'This plan builds over 12 weeks, with 2 strength sessions a week to protect the joints.',
		};
	});
	const result = await reviewPlan(env, ctx);
	expect(calls).toBe(2);
	expect(result.usedAi).toBe(true);
	expect(result.text).toContain('12 weeks');
});

it('keeps the deterministic review when the model states an invented figure', async () => {
	const env = envWithAi(async () => ({ response: 'This plan runs for 16 weeks.' }));
	const result = await reviewPlan(env, ctx);
	expect(result.usedAi).toBe(false);
	expect(result.text).toBe(templatePlanReview(ctx));
});
