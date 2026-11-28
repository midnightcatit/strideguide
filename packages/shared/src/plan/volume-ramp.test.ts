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

describe('volume ramp starts from the runner, capped by the goal', () => {
	// The bug this protects: week one was anchored on the runner's reported volume
	// for every goal, so a 5k ease-in beginner who runs 23 km a week opened at
	// half-marathon volume (the report is above the 5k suggestion of 15 km).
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

	it('opens a 5k ease-in beginner at the goal suggestion, not the reported volume', () => {
		const easeKm = (input: PlanInput) => {
			const draft = generatePlan(input);
			return {
				base: draft.meta.baseWeeklyKm,
				volume: draft.weeks[0]!.targetVolumeKm,
				easy: Math.max(
					...(draft.weeks[0]!.sessions
						.filter((s) => s.type === 'easy')
						.map((s) => s.prescription.targetDistanceKm ?? 0) as number[]),
				),
			};
		};
		// The 5k beginner suggestion is 10 km, so the reported 23 is capped and
		// week one opens at 70 percent (ease-in) of the goal, not of the report.
		const five = easeKm(fiveK(23));
		expect(five.base).toBe(10);
		// The same report on a half-marathon plan, whose suggestion is higher
		// (13 km), anchors week one higher: the goal shapes the start.
		const halfPlan = easeKm(half(23));
		expect(five.volume).toBeLessThan(halfPlan.volume * 0.8);
		// The week-one easy distance drops with the lower anchor.
		expect(five.easy).toBeLessThan(halfPlan.easy);
	});

	it('caps a reported volume above the suggestion and uses the report below it', () => {
		// Above the suggestion: the plan starts at the suggestion, never the report.
		const high = generatePlan(fiveK(60));
		expect(high.meta.baseWeeklyKm).toBe(10);
		// Below the suggestion: the honest report is respected as the base.
		const low = generatePlan(fiveK(8));
		expect(low.meta.baseWeeklyKm).toBe(8);
		// A report above the suggestion and one far above it give the same start.
		expect(high.weeks[0]!.targetVolumeKm).toBe(generatePlan(fiveK(45)).weeks[0]!.targetVolumeKm);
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

	it('leaves cappedFrom off when the report is under the suggestion', () => {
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
