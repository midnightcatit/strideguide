import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import { generatePlan } from './engine';
import type { PlanDraft, PlanInput } from './types';
import { planProjection } from './projection';

const profile = (slug: string) => GOAL_PROFILES.find((p) => p.slug === slug)!;

function addWeeks(iso: string, weeks: number): string {
	const d = new Date(`${iso}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + weeks * 7);
	return d.toISOString().slice(0, 10);
}

const start = '2026-11-30';
const buildWeeks = (draft: PlanDraft) =>
	draft.weeks.filter((w) => w.phase === 'base' || w.phase === 'build' || w.phase === 'peak');

describe('volume ramp starts from the runner, guarded against an implausible report', () => {
	// The old bug: baseWeeklyKm capped the reported volume at the goal-and-
	// experience suggestion for every runner, so a beginner reporting 23 km a week
	// for a half marathon was pulled down to about 13, a step back from their real
	// volume. The cap is now a guard. A report the stated experience can plausibly
	// run is the start, eased in by the preference; only a report above the next
	// tier's suggestion (inconsistent with the tier the runner picked) is treated
	// as implausible and capped to the experience figure.
	const fiveK = (weeklyKm: number): PlanInput => ({
		profile: profile('5k'),
		baseline: { experience: 'beginner', weeklyKm, buildPreference: 'ease-in' },
		availableDays: [0, 2, 4, 6],
		startDate: start,
		targetDate: addWeeks(start, 12),
	});
	const half = (weeklyKm: number): PlanInput => ({
		...fiveK(weeklyKm),
		profile: profile('half-marathon'),
	});

	it('starts a plausible high report near its own volume, not the goal ramp', () => {
		// 23 km a week is under the next tier's suggestion for both goals (the
		// intermediate 5k suggestion is 28, the intermediate half marathon 39), so
		// it is a plausible report and the plan opens at 70 percent of it (ease-in).
		const five = generatePlan(fiveK(23));
		expect(five.meta.baseWeeklyKm).toBe(23);
		expect(five.weeks[0]!.targetVolumeKm).toBeGreaterThan(14);
		// The same report on a half marathon plan also anchors on the report, so the
		// goal no longer drives the start down.
		const halfPlan = generatePlan(half(23));
		expect(halfPlan.meta.baseWeeklyKm).toBe(23);
		expect(halfPlan.weeks[0]!.targetVolumeKm).toBeGreaterThan(14);
	});

	it('caps only a report that is inconsistent with the stated experience', () => {
		// 60 km a week is far above the next tier (intermediate) 5k suggestion of
		// 28, so a beginner cannot plausibly have run it: the plan opens at the
		// beginner's own figure (4 km) instead.
		const implausible = generatePlan(fiveK(60));
		expect(implausible.meta.baseWeeklyKm).toBe(4);
		// A report under the next tier's suggestion is used as given, even well above
		// the beginner's own suggestion: 23 km stays 23.
		expect(generatePlan(fiveK(23)).meta.baseWeeklyKm).toBe(23);
		// Below the suggestion the honest report is respected as the base.
		expect(generatePlan(fiveK(3)).meta.baseWeeklyKm).toBe(3);
		// Two implausible reports give the same start: the experience figure.
		expect(implausible.weeks[0]!.targetVolumeKm).toBe(
			generatePlan(fiveK(45)).weeks[0]!.targetVolumeKm,
		);
	});
});

describe('the peak comes from the goal, and the runway sizes the bridge', () => {
	it('peaks the long run at the goal the profile describes', () => {
		for (const slug of ['5k', '10k', 'half-marathon', 'marathon']) {
			const prof = profile(slug);
			const draft = generatePlan({
				profile: prof,
				baseline: { experience: 'intermediate' },
				availableDays: [0, 2, 4, 6],
				startDate: start,
				targetDate: addWeeks(start, 20),
			});
			const raceKm: Record<string, number> = {
				'5k': 5,
				'10k': 10,
				'half-marathon': 21.0975,
				marathon: 42.195,
			};
			const expected = Math.min(
				round1(prof.longRun!.peakFractionOfRace! * raceKm[slug]!),
				prof.longRun!.maxKm,
			);
			expect(planProjection(draft).peakLongKm).toBeCloseTo(expected, 0);
		}
	});

	it('gives a longer runway gentler weekly steps than a shorter one', () => {
		const avgStep = (weeks: number) => {
			const draft = generatePlan({
				profile: profile('5k'),
				baseline: { experience: 'intermediate', weeklyKm: 20 },
				availableDays: [0, 2, 4, 6],
				startDate: start,
				targetDate: addWeeks(start, weeks),
			});
			const build = buildWeeks(draft).map((w) => w.targetVolumeKm);
			const first = build[0]!;
			const last = build[build.length - 1]!;
			return Math.pow(last / first, 1 / (build.length - 1)) - 1;
		};
		const short = avgStep(10);
		const long = avgStep(20);
		expect(short).toBeGreaterThan(0);
		expect(long).toBeLessThan(short);
	});
});

describe('planProjection', () => {
	it('returns the peak week and the capped-from figure', () => {
		const input: PlanInput = {
			profile: profile('5k'),
			baseline: { experience: 'beginner', weeklyKm: 60 },
			availableDays: [0, 2, 4, 6],
			startDate: start,
			targetDate: addWeeks(start, 12),
		};
		const draft = generatePlan(input);
		const projection = planProjection(draft, input);
		const build = buildWeeks(draft);
		const peakWeek = build.reduce((a, b) => (b.targetVolumeKm > a.targetVolumeKm ? b : a)).weekNumber;
		expect(projection.peakWeek).toBe(peakWeek);
		expect(projection.peakWeeklyKm).toBe(Math.max(...build.map((w) => w.targetVolumeKm)));
		expect(projection.cappedFrom).toBe(60);
	});

	it('leaves cappedFrom off when the report is plausible', () => {
		const input: PlanInput = {
			profile: profile('5k'),
			baseline: { experience: 'beginner', weeklyKm: 8 },
			availableDays: [0, 2, 4, 6],
			startDate: start,
			targetDate: addWeeks(start, 12),
		};
		const projection = planProjection(generatePlan(input), input);
		expect(projection.cappedFrom).toBeUndefined();
	});
});

describe('determinism', () => {
	it('reproduces the same plan from the same seed and inputs', () => {
		const input: PlanInput = {
			profile: profile('marathon'),
			baseline: { experience: 'intermediate', weeklyKm: 55 },
			availableDays: [0, 2, 4, 6],
			startDate: start,
			targetDate: addWeeks(start, 18),
		};
		expect(generatePlan(input)).toEqual(generatePlan(input));
	});
});

function round1(n: number): number {
	return Math.round(n * 10) / 10;
}
