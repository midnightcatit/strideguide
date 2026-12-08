import { expect, it } from 'vitest';
import type { Prefs } from '@strideguide/shared/units';
import type { Env } from '../env';
import {
	buildDayInsight,
	dayFingerprint,
	generateDayInsight,
	gateInsight,
	selectInsightFocus,
	EMPTY_INSIGHT,
	type DayInsightInput,
	type InsightWeekSessionInput,
} from './insights';

/** A stub Env whose Workers AI binding is whatever the test hands it. */
function envWithAi(run: (model: unknown, opts: unknown) => Promise<unknown>): Env {
	return { AI: { run } } as unknown as Env;
}

const metric: Prefs = { units: 'metric', weekStart: 0 };
const imperial: Prefs = { units: 'imperial', weekStart: 0 };

/** One session in the plan week, so a test can change a single field. */
function weekRun(overrides: Partial<InsightWeekSessionInput> = {}): InsightWeekSessionInput {
	return {
		date: '2026-11-26',
		day: 3,
		title: 'Easy run',
		modality: 'running',
		type: 'easy',
		state: 'logged',
		plannedDistanceKm: 8,
		plannedDurationMin: 45,
		actualDistanceKm: 8,
		rpe: 4,
		...overrides,
	};
}

/** One day's own workout, in the detailed shape the read is given. */
function dayWorkout(overrides: Partial<DayInsightInput['workouts'][number]> = {}) {
	return {
		title: 'Easy run',
		modality: 'running',
		type: 'easy',
		state: 'logged' as const,
		plannedDistanceKm: 8,
		plannedPaceSecPerKm: [330, 350] as [number, number],
		plannedDurationMin: 45,
		actualDistanceKm: 8.1,
		actualDurationSec: 2760,
		actualPaceSecPerKm: 341,
		rpe: 4,
		feedback: 'up' as const,
		notes: null,
		loggedAt: '2026-11-26T07:00:00Z',
		...overrides,
	};
}

function input(overrides: Partial<DayInsightInput> = {}): DayInsightInput {
	return {
		date: '2026-11-26',
		day: 3,
		goalName: 'marathon',
		weekNumber: 8,
		phase: 'build',
		workouts: [dayWorkout()],
		week: [weekRun()],
		...overrides,
	};
}

/* ------------------------------- selection -------------------------------- */

it('returns no focus for a plain logged easy day, so the empty state is honest', () => {
	expect(selectInsightFocus(input(), metric)).toBeNull();
});

it('flags a key session that was skipped this week', () => {
	const week = [
		weekRun({ day: 1, title: 'Long run', type: 'long', state: 'skipped', plannedDistanceKm: 24 }),
		weekRun({ day: 5, title: 'Tempo run', type: 'tempo', state: 'pending', plannedDistanceKm: 10 }),
	];
	const focus = selectInsightFocus(input({ week }), metric);
	expect(focus?.kind).toBe('key_session_missed');
	expect(focus?.summary).toContain('skipped');
	expect(focus?.summary).toContain('Tempo run');
});

it('flags a key session coming up in the next two days', () => {
	const week = [
		weekRun({ day: 5, title: 'Long run', type: 'long', state: 'pending', plannedDistanceKm: 24 }),
	];
	const focus = selectInsightFocus(input({ week }), metric);
	expect(focus?.kind).toBe('key_session_ahead');
	expect(focus?.summary).toContain('24');
});

it('does not flag a key session more than two days out on its own', () => {
	const week = [
		weekRun({ day: 6, title: 'Long run', type: 'long', state: 'pending', plannedDistanceKm: 24 }),
	];
	expect(selectInsightFocus(input({ week }), metric)).toBeNull();
});

it('flags a logged run that overshot its plan by a real margin', () => {
	const week = [weekRun({ day: 1, plannedDistanceKm: 8, actualDistanceKm: 11 })];
	const focus = selectInsightFocus(input({ week }), metric);
	expect(focus?.kind).toBe('session_exceeded');
	expect(focus?.summary).toContain('11');
});

it('does not flag a small overshoot', () => {
	const week = [weekRun({ day: 1, plannedDistanceKm: 8, actualDistanceKm: 8.6 })];
	expect(selectInsightFocus(input({ week }), metric)).toBeNull();
});

it('flags easy days logged hard, on two or more days', () => {
	const week = [weekRun({ day: 1, rpe: 7 }), weekRun({ day: 2, rpe: 8 })];
	const focus = selectInsightFocus(input({ week }), metric);
	expect(focus?.kind).toBe('effort_pattern');
	expect(focus?.summary).toContain('RPE 7');
});

it('does not flag a single hard easy day as a pattern', () => {
	const week = [weekRun({ day: 1, rpe: 9 })];
	expect(selectInsightFocus(input({ week }), metric)).toBeNull();
});

it('counts effort-pattern days, not easy runs on one day', () => {
	const week = [weekRun({ day: 1, rpe: 7 }), weekRun({ day: 1, rpe: 8 })];
	expect(selectInsightFocus(input({ week }), metric)).toBeNull();
});

it('formats the focus in the runner own units', () => {
	const week = [
		weekRun({ day: 5, title: 'Long run', type: 'long', state: 'pending', plannedDistanceKm: 24 }),
	];
	const focus = selectInsightFocus(input({ week }), imperial);
	expect(focus?.summary).toContain('mi');
});

/* --------------------------------- facts ---------------------------------- */

it('carries no focus in the facts when nothing qualifies', () => {
	expect(buildDayInsight(input(), metric).facts.focus).toBeNull();
});

it('carries the chosen focus in the facts otherwise', () => {
	const week = [
		weekRun({ day: 5, title: 'Long run', type: 'long', state: 'pending', plannedDistanceKm: 24 }),
	];
	expect(buildDayInsight(input({ week }), metric).facts.focus?.kind).toBe('key_session_ahead');
});

it('moves the fingerprint when a logged workout changes', () => {
	const before = dayFingerprint(input());
	const after = dayFingerprint(input({ workouts: [dayWorkout({ rpe: 7 })] }));
	expect(after).not.toBe(before);
});

it('leaves the fingerprint alone when the plan ahead changes', () => {
	const before = dayFingerprint(input());
	const after = dayFingerprint(
		input({ week: [weekRun({ day: 5, title: 'Long run', type: 'long', state: 'pending' })] }),
	);
	expect(after).toBe(before);
});

it('leaves the fingerprint alone when the runner switches units', () => {
	const a = buildDayInsight(input(), metric);
	const b = buildDayInsight(input(), imperial);
	expect(b.fingerprint).toBe(a.fingerprint);
});

it("formats the facts in the runner's own units", () => {
	const metricFacts = buildDayInsight(input(), metric).facts;
	const imperialFacts = buildDayInsight(input(), imperial).facts;
	expect(metricFacts.workouts[0]?.actual).toContain('km');
	expect(imperialFacts.workouts[0]?.actual).toContain('mi');
});

/* --------------------------------- gate ----------------------------------- */

it('rejects a number the facts did not carry', () => {
	const { facts } = buildDayInsight(input(), metric);
	expect(
		gateInsight(facts, 'You ran 8.1 km, well ahead of the 42 km in the plan.'),
	).toBeUndefined();
});

it('keeps a reply that only restates figures from the facts', () => {
	const { facts } = buildDayInsight(input(), metric);
	const kept = gateInsight(
		facts,
		'You ran 8.1 km at 5:41 /km and rated it RPE 4. Easy, and it matches the 8 km on the plan.',
	);
	expect(kept).toBeTruthy();
});

it('exposes the empty state text', () => {
	expect(EMPTY_INSIGHT).toBe('Nothing worth flagging today');
});

/* ------------------------------ fallbacks --------------------------------- */

it('does not call the model when nothing is worth flagging', async () => {
	let called = false;
	const env = envWithAi(async () => {
		called = true;
		return { response: 'x' };
	});
	expect(await generateDayInsight(env, buildDayInsight(input(), metric).facts)).toBeNull();
	expect(called).toBe(false);
});

it('retries a dropped call once and keeps the read it then returns', async () => {
	let calls = 0;
	const env = envWithAi(async () => {
		calls++;
		if (calls === 1) throw new Error('rate limited');
		return { response: 'You ran 8.1 km at 5:41 /km and rated it RPE 4. Easy going.' };
	});
	const week = [
		weekRun({ day: 5, title: 'Long run', type: 'long', state: 'pending', plannedDistanceKm: 24 }),
	];
	const { facts } = buildDayInsight(input({ week }), metric);
	expect(facts.focus).not.toBeNull();
	expect(await generateDayInsight(env, facts)).toBeTruthy();
	expect(calls).toBe(2);
});
