import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import { generatePlan } from './engine';
import type { PlannedWeek } from './types';
import type { WeekTemplate } from '../types';

const half = GOAL_PROFILES.find((p) => p.slug === 'half-marathon')!;

const isoToDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
/** 0 = Monday … 6 = Sunday for an ISO date. */
const weekdayOf = (iso: string) => (isoToDate(iso).getUTCDay() + 6) % 7;
const addDays = (iso: string, n: number) => {
	const d = isoToDate(iso);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};
const sessionWeekday = (w: PlannedWeek, s: { day: number }) =>
	weekdayOf(addDays(w.startDate, s.day));

// Monday start, so a session's weekday equals its day offset.
const START = '2026-12-01';

/** Mon run, Tue strength, Wed run, Thu rest, Fri run, Sat long, Sun rest. */
const TEMPLATE: WeekTemplate = [
	{ role: 'run' },
	{ role: 'strength' },
	{ role: 'run' },
	{ role: 'rest' },
	{ role: 'run' },
	{ role: 'long' },
	{ role: 'rest' },
];

function planWith(
	template: WeekTemplate,
	baselineExtra: Record<string, unknown> = {},
) {
	return generatePlan({
		profile: half,
		baseline: { experience: 'intermediate', weekTemplate: template, ...baselineExtra },
		// Ignored when a template is present, kept so the input shape is valid.
		availableDays: [0, 2, 4, 6],
		startDate: START,
		targetDate: '2027-03-01',
	});
}

const longWeekdays = (plan: { weeks: PlannedWeek[] }) =>
	plan.weeks.flatMap((w) =>
		w.sessions.filter((s) => s.type === 'long').map((s) => sessionWeekday(w, s)),
	);

describe('weekly template honoured', () => {
	it('places runs on the run days, the long run on the long day, strength on the strength days', () => {
		const plan = planWith(TEMPLATE);
		const runWeekdays = new Set([0, 2, 4, 5]); // run, run, run, long
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				if (s.type === 'race') continue;
				// The post-race recovery window keeps its own easy, upper-body-led
				// strength on the run-free days, not the template's strength day.
				if (s.title === 'Recovery strength') continue;
				const wd = sessionWeekday(w, s);
				if (s.modality === 'running') expect(runWeekdays.has(wd)).toBe(true);
				if (s.modality === 'strength') expect(wd).toBe(1);
			}
		}
		expect(longWeekdays(plan).every((d) => d === 5)).toBe(true);
	});

	it('keeps the declared rest days clear of running and strength', () => {
		const plan = planWith(TEMPLATE);
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				if (s.type === 'race') continue;
				if (s.modality === 'running' || s.modality === 'strength') {
					expect([3, 6]).not.toContain(sessionWeekday(w, s));
				}
			}
		}
	});

	it('puts no session on a day outside the template', () => {
		const plan = planWith(TEMPLATE);
		const allowed = new Set([0, 1, 2, 4, 5]); // the training roles; mobility may join a rest day
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				if (s.type === 'race' || s.modality === 'mobility') continue;
				expect(allowed.has(sessionWeekday(w, s))).toBe(true);
			}
		}
	});

	it('carries a cross-train session on a cross-train day and keeps running off it', () => {
		const template: WeekTemplate = [
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'cross-train' },
			{ role: 'run' },
			{ role: 'long' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		for (const w of plan.weeks) {
			if (w.phase === 'recovery') continue;
			const thursday = w.sessions.filter((s) => sessionWeekday(w, s) === 3);
			expect(thursday.some((s) => s.type === 'cross-train')).toBe(true);
			expect(thursday.some((s) => s.modality === 'running')).toBe(false);
		}
	});

	it('builds a week with no long run when the template marks none', () => {
		const template: WeekTemplate = [
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'rest' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		for (const w of plan.weeks) {
			if (w.phase === 'recovery') continue;
			expect(w.sessions.some((s) => s.type === 'long')).toBe(false);
		}
	});
});

describe('long-run rotation is opt-in', () => {
	it('holds the long run on the declared day by default', () => {
		const plan = planWith(TEMPLATE);
		expect(new Set(longWeekdays(plan)).size).toBe(1);
	});

	it('moves the long run across the run days when moveLongRun is set', () => {
		const plan = planWith(TEMPLATE, { moveLongRun: true });
		expect(new Set(longWeekdays(plan)).size).toBeGreaterThan(1);
		// It still stays on a declared run day.
		for (const d of longWeekdays(plan)) expect([0, 2, 4, 5]).toContain(d);
	});
});

describe('strength focus', () => {
	it('assigns a full-body focus label when the runner asked for full-body', () => {
		const plan = planWith(TEMPLATE, { strengthFocus: 'full-body' });
		const strength = plan.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
		expect(strength.title).toBe('Upper body lift');
	});

	it('assigns a running-focused label when the runner asked for running', () => {
		const plan = planWith(TEMPLATE, { strengthFocus: 'running' });
		const strength = plan.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
		expect(strength.title).toBe('Leg day');
	});

	it('honours a focus pinned on a day', () => {
		const pinned: WeekTemplate = TEMPLATE.map((d, i) =>
			i === 1 ? { role: 'strength' as const, focus: 'back' as const } : d,
		);
		const plan = planWith(pinned);
		const strength = plan.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
		expect(strength.title).toBe('Back day');
	});

	it('rotates the body-part days across a week of three strength days', () => {
		const three: WeekTemplate = [
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'long' },
			{ role: 'strength' },
		];
		const plan = planWith(three, { strengthFocus: 'full-body' });
		const titles = plan.weeks[0]!.sessions
			.filter((s) => s.modality === 'strength')
			.map((s) => s.title);
		expect(titles).toEqual(['Upper body lift', 'Leg day', 'Back day']);
	});

	it('keeps the engine lean rotation for a plan with no template', () => {
		const plan = generatePlan({
			profile: half,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: START,
			targetDate: '2027-03-01',
		});
		// The composition title, not a declared-focus title.
		const strength = plan.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
		expect(strength.title).not.toBe('Upper body lift');
	});
});

describe('spacing nudges', () => {
	it('warns when a hard session lands the day before the long run', () => {
		// Friday run, Saturday long: the only run day is the day before the long run.
		const template: WeekTemplate = [
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'run' },
			{ role: 'long' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		expect(plan.meta.warnings?.some((w) => /day before your long run/.test(w))).toBe(true);
	});

	it('warns when two hard sessions land back to back', () => {
		// Monday long, then four run days: in build the second hard day falls the
		// day after the long run.
		const template: WeekTemplate = [
			{ role: 'long' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'rest' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		expect(plan.meta.warnings?.some((w) => /back-to-back days/.test(w))).toBe(true);
	});

	it('warns when the template has no rest day', () => {
		const template: WeekTemplate = [
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'run' },
			{ role: 'long' },
			{ role: 'run' },
		];
		const plan = planWith(template);
		expect(plan.meta.warnings?.some((w) => /no rest day/.test(w))).toBe(true);
	});

	it('adds no spacing note for a well-spaced template', () => {
		// Mon run, Tue strength, Wed run, Thu rest, Fri rest, Sat long, Sun rest:
		// no consecutive runs, no hard day next to the long run, a rest day present.
		const template: WeekTemplate = [
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'long' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		const notes = (plan.meta.warnings ?? []).filter(
			(w) => /long run|back-to-back|no rest day/.test(w),
		);
		expect(notes).toEqual([]);
	});

	it('nudges when the template runs on consecutive days', () => {
		// Fri run, Sat long: runs on back-to-back days.
		const plan = planWith(TEMPLATE);
		expect(plan.meta.warnings?.some((w) => /back-to-back days/.test(w))).toBe(true);
	});

	it('sizes the day after the long run short and easy', () => {
		// Sat long, Sun run (the only other run is Monday, so Sunday stays easy and
		// never a quality day): the Sunday run is a recovery run, clearly below the
		// long run.
		const template: WeekTemplate = [
			{ role: 'run' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'rest' },
			{ role: 'long' },
			{ role: 'run' },
		];
		const plan = planWith(template);
		for (const w of plan.weeks) {
			const long = w.sessions.find((s) => s.type === 'long');
			const sun = w.sessions.find(
				(s) => sessionWeekday(w, s) === 6 && s.modality === 'running',
			);
			if (!long || !sun) continue;
			const longKm = long.prescription.targetDistanceKm ?? 0;
			const sunKm = sun.prescription.targetDistanceKm ?? 0;
			expect(sunKm).toBeLessThan(longKm);
			expect(sunKm).toBeLessThanOrEqual(8);
		}
	});
});

describe('strength count is honoured exactly', () => {
	it('keeps every marked strength day through base, build and peak', () => {
		const three: WeekTemplate = [
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'long' },
			{ role: 'strength' },
		];
		const plan = planWith(three);
		for (const w of plan.weeks) {
			if (w.phase === 'base' || w.phase === 'build' || w.phase === 'peak') {
				const strength = w.sessions.filter(
					(s) => s.modality === 'strength' && s.title !== 'Recovery strength',
				);
				expect(strength.length).toBe(3);
			}
		}
	});

	it('does not trim a marked strength day to add an easy run', () => {
		// One long day, one run day and three strength days: the old run-sharing
		// rule would drop a strength day here. The template keeps all three.
		const template: WeekTemplate = [
			{ role: 'long' },
			{ role: 'strength' },
			{ role: 'run' },
			{ role: 'strength' },
			{ role: 'strength' },
			{ role: 'rest' },
			{ role: 'rest' },
		];
		const plan = planWith(template);
		const baseWeek = plan.weeks.find((w) => w.phase === 'base')!;
		expect(baseWeek.sessions.filter((s) => s.modality === 'strength').length).toBe(3);
	});
});

describe('additive: a plan with no template is unchanged', () => {
	it('ignores a malformed template and falls back to available days', () => {
		const plan = generatePlan({
			profile: half,
			baseline: {
				experience: 'intermediate',
				weekTemplate: [{ role: 'long' }] as unknown as WeekTemplate,
			},
			availableDays: [0, 2, 4, 6],
			startDate: START,
			targetDate: '2027-03-01',
		});
		const runWeekdays = new Set([0, 2, 4, 6]);
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				if (s.type === 'race' || s.modality !== 'running') continue;
				expect(runWeekdays.has(sessionWeekday(w, s))).toBe(true);
			}
		}
	});
});
