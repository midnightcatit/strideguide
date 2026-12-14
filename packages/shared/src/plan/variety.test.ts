import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import type { RunFamily } from '../types';
import {
	allowedQualityFamilies,
	familyForArchetype,
	longRunCharacterFor,
	qualityArchetype,
	qualityFamilyFor,
	runSessionTitle,
	timeTrialLabel,
} from './variety';
import { generatePlan } from './engine';

const marathon = GOAL_PROFILES.find((p) => p.slug === 'marathon')!;
const fiveK = GOAL_PROFILES.find((p) => p.slug === '5k')!;

const RICH_ALLOWED: RunFamily[] = [
	'tempo',
	'cruise',
	'fartlek',
	'interval',
	'reps',
	'hills',
	'race-pace',
	'time-trial',
];
const FLAT_ALLOWED = RICH_ALLOWED.filter((f) => f !== 'hills');

describe('allowedQualityFamilies', () => {
	it('gives a tempo-and-interval profile tempo, cruise, fartlek and the race work, but hills only on hilly ground', () => {
		const flat = allowedQualityFamilies(marathon.sessionTypes, 'flat');
		expect(flat).toEqual([
			'tempo',
			'cruise',
			'fartlek',
			'interval',
			'reps',
			'race-pace',
			'time-trial',
		]);
		const hilly = allowedQualityFamilies(marathon.sessionTypes, 'hilly');
		expect(hilly).toContain('hills');
	});

	it('gives a speed profile no tempo or fartlek, only interval work, the race work and the time trial', () => {
		const flat = allowedQualityFamilies(fiveK.sessionTypes, 'flat');
		expect(flat).toEqual(['interval', 'reps', 'race-pace', 'time-trial']);
	});

	it('reads an unset terrain as no hill signal', () => {
		expect(allowedQualityFamilies(marathon.sessionTypes)).not.toContain('hills');
	});
});

describe('qualityFamilyFor (rotation by phase)', () => {
	const pick = (
		phase: string,
		slot: number,
		weekInPhase: number,
		allowed: RunFamily[] = RICH_ALLOWED,
		timeTrialWeek = false,
	) => qualityFamilyFor({ phase, slot, weekInPhase, allowed, timeTrialWeek });

	it('opens the base on tempo, then leans to hills on hilly ground', () => {
		expect(pick('base', 0, 1)).toBe('tempo');
		expect(pick('base', 0, 2)).toBe('hills');
	});

	it('keeps a flat base on tempo, with an occasional fartlek', () => {
		expect(pick('base', 0, 1, FLAT_ALLOWED)).toBe('tempo');
		// The flat base list is tempo, tempo, tempo, fartlek, so the fourth week in
		// the phase is the fartlek.
		expect(pick('base', 0, 4, FLAT_ALLOWED)).toBe('fartlek');
		expect(pick('base', 0, 1, FLAT_ALLOWED)).not.toBe('hills');
		expect(pick('base', 0, 5, FLAT_ALLOWED)).not.toBe('hills');
	});

	it('builds with tempo work and threshold intervals', () => {
		expect(pick('build', 0, 1)).toBe('cruise');
		expect(pick('build', 1, 1)).toBe('interval');
	});

	it('sharpens the peak with race pace and short reps', () => {
		expect(pick('peak', 0, 1)).toBe('race-pace');
		expect(pick('peak', 1, 1)).toBe('reps');
	});

	it('keeps the taper short, on fartlek or intervals', () => {
		expect(['fartlek', 'interval', 'tempo']).toContain(pick('taper', 0, 1));
	});

	it('draws the plan one time trial when the week asks for it', () => {
		expect(pick('peak', 0, 1, RICH_ALLOWED, true)).toBe('time-trial');
	});

	it('skips a family the profile does not allow for the next one', () => {
		// No tempo work allowed: the build's first slot falls through to interval.
		const noTempo = RICH_ALLOWED.filter((f) => f !== 'tempo' && f !== 'cruise' && f !== 'fartlek');
		expect(pick('build', 0, 1, noTempo)).toBe('interval');
	});
});

describe('longRunCharacterFor', () => {
	it('keeps the base mostly plain, with an occasional progression', () => {
		expect(longRunCharacterFor({ phase: 'base', weekInPhase: 0 })).toBe('unstructured');
		expect(longRunCharacterFor({ phase: 'base', weekInPhase: 2 })).toBe('progressive');
	});

	it('alternates plain and progressive in the build', () => {
		expect(longRunCharacterFor({ phase: 'build', weekInPhase: 0 })).toBe('unstructured');
		expect(longRunCharacterFor({ phase: 'build', weekInPhase: 1 })).toBe('progressive');
	});

	it('alternates progression and race pace in the peak', () => {
		expect(longRunCharacterFor({ phase: 'peak', weekInPhase: 0 })).toBe('progressive');
		expect(longRunCharacterFor({ phase: 'peak', weekInPhase: 1 })).toBe('race-pace');
	});

	it('holds one short race-pace rehearsal in the taper', () => {
		expect(longRunCharacterFor({ phase: 'taper', weekInPhase: 0, raceRehearsalWeek: true })).toBe(
			'race-pace',
		);
		expect(longRunCharacterFor({ phase: 'taper', weekInPhase: 1 })).toBe('unstructured');
	});
});

describe('qualityArchetype / familyForArchetype', () => {
	it('maps the families to an honest archetype and back', () => {
		expect(qualityArchetype('cruise')).toBe('tempo');
		expect(qualityArchetype('reps')).toBe('interval');
		expect(qualityArchetype('time-trial')).toBe('interval');
		expect(qualityArchetype('fartlek')).toBe('fartlek');
		expect(familyForArchetype('interval')).toBe('interval');
		expect(familyForArchetype('hills')).toBe('hills');
		expect(familyForArchetype('tempo')).toBe('tempo');
	});
});

describe('runSessionTitle (the wave-15, 7.2 scheme)', () => {
	it('names each family on the family word, never a bare number', () => {
		const cases: [Parameters<typeof runSessionTitle>[0], string][] = [
			[
				{ variety: { family: 'long', character: 'progressive', terrain: 'hilly' } },
				'Hilly progressive long run',
			],
			[{ variety: { family: 'long', character: 'progressive' } }, 'Progression long run'],
			[{ variety: { family: 'long', character: 'race-pace' } }, 'Race pace long run'],
			[
				{ variety: { family: 'long', character: 'unstructured', terrain: 'hilly' } },
				'Hilly long run',
			],
			[{ variety: { family: 'tempo', repM: 1200 } }, 'Tempo 1200'],
			[{ variety: { family: 'tempo' } }, 'Tempo run'],
			[{ variety: { family: 'interval', repM: 400 } }, '400 m repeats'],
			[{ variety: { family: 'cruise', reps: 4, repSec: 360 } }, 'Cruise intervals 4 x 6 min'],
			[{ variety: { family: 'reps', reps: 10, repM: 200 } }, 'Short reps 10 x 200 m'],
			[{ variety: { family: 'hills', reps: 8, repM: 400 } }, 'Hill reps 8 x 400 m'],
			[{ variety: { family: 'fartlek', phase: 'taper' } }, 'Taper fartlek'],
			[{ variety: { family: 'fartlek' } }, 'Fartlek'],
			[{ variety: { family: 'race-pace', reps: 3, repM: 2000 } }, 'Race pace 3 x 2000 m'],
			[{ variety: { family: 'time-trial', repM: 5000 } }, '5K time trial'],
			[{ variety: { family: 'time-trial', repM: 3000 } }, '3K time trial'],
			[{ variety: { family: 'time-trial' } }, 'Time trial'],
			[{ variety: { family: 'easy', strides: true } }, 'Easy run with strides'],
		];
		for (const [prescription, expected] of cases) {
			expect(runSessionTitle(prescription)).toBe(expected);
		}
	});

	it('returns null when there is no recorded structure or the family keeps its own title', () => {
		expect(runSessionTitle({})).toBeNull();
		expect(runSessionTitle({ variety: { family: 'easy' } })).toBeNull();
		expect(runSessionTitle({ variety: { family: 'recovery' } })).toBeNull();
	});

	it('derives an English name, never the word threshold', () => {
		for (const family of RICH_ALLOWED) {
			const title = runSessionTitle({
				variety: { family, reps: 4, repM: 800, repSec: 360, character: 'progressive' },
			});
			if (title) expect(title.toLowerCase()).not.toContain('threshold');
		}
	});
});

// End-to-end: the engine records the structure and the derived name follows it.
const plan = generatePlan({
	profile: marathon,
	baseline: { experience: 'intermediate', terrain: 'hilly' },
	availableDays: [0, 1, 2, 3, 4, 5, 6],
	startDate: '2026-12-01',
	targetDate: '2027-05-01',
});
const allSessions = plan.weeks.flatMap((w) => w.sessions);
const qualityFamiliesByPhase = (phase: string): RunFamily[] =>
	plan.weeks
		.filter((w) => w.phase === phase)
		.flatMap((w) => w.sessions)
		.map((s) => s.prescription.variety?.family)
		.filter((f): f is RunFamily => Boolean(f));

describe('engine variety', () => {
	it('draws each phase from its own family set', () => {
		expect(qualityFamiliesByPhase('base')).toEqual(expect.arrayContaining(['tempo']));
		expect(qualityFamiliesByPhase('build')).toEqual(expect.arrayContaining(['cruise', 'interval']));
		expect(qualityFamiliesByPhase('peak')).toEqual(expect.arrayContaining(['race-pace', 'reps']));
	});

	it('gives a hilly plan hill work and a flat plan none', () => {
		expect(allSessions.some((s) => s.type === 'hills')).toBe(true);
		const flat = generatePlan({
			profile: marathon,
			baseline: { experience: 'intermediate', terrain: 'flat' },
			availableDays: [0, 1, 2, 3, 4, 5, 6],
			startDate: '2026-12-01',
			targetDate: '2027-05-01',
		});
		expect(flat.weeks.flatMap((w) => w.sessions).some((s) => s.type === 'hills')).toBe(false);
	});

	it('gives the long run a character over the plan', () => {
		const characters = allSessions
			.filter((s) => s.type === 'long')
			.map((s) => s.prescription.variety?.character);
		expect(characters).toContain('unstructured');
		expect(characters).toContain('progressive');
		expect(characters).toContain('race-pace');
	});

	it('runs exactly one time trial in a race plan, and names it for the distance it runs', () => {
		const timeTrials = allSessions.filter((s) => s.prescription.variety?.family === 'time-trial');
		expect(timeTrials.length).toBe(1);
		const tt = timeTrials[0]!;
		const ttM = tt.prescription.variety!.repM!;
		// The recorded distance is the distance the workout actually runs.
		const workStep = tt.prescription.workout!.blocks
			.flatMap((b) => b.steps)
			.find((st) => st.kind === 'work' && st.label === 'Time trial')!;
		expect(workStep.distanceM).toBe(ttM);
		expect(runSessionTitle(tt.prescription)).toBe(`${timeTrialLabel(ttM)} time trial`);
	});

	it('records the built distance on every quality session, so the week is not overcounted', () => {
		const quality = allSessions.filter(
			(s) => s.modality === 'running' && s.type !== 'easy' && s.type !== 'long' && s.type !== 'race',
		);
		expect(quality.length).toBeGreaterThan(0);
		for (const s of quality) {
			const built = s.prescription.workout?.totalDistanceKm;
			expect(built).toBeDefined();
			expect(s.prescription.targetDistanceKm).toBe(built);
		}
	});

	it('keeps strides off recovery runs: not a recovery week, the day after the long run, or after a race', () => {
		const stridesRuns = allSessions.filter((s) => s.prescription.variety?.strides);
		expect(stridesRuns.length).toBeGreaterThan(0);
		for (const s of stridesRuns) {
			const week = plan.weeks.find((wk) => wk.sessions.includes(s))!;
			expect(week.phase).not.toBe('recovery');
			const longDay = week.sessions.find((x) => x.type === 'long')?.day;
			if (longDay !== undefined) expect(s.day).not.toBe((longDay + 1) % 7);
		}
		// No strides on any session after race day in a race week.
		const race = allSessions.find((s) => s.type === 'race');
		if (race) {
			const raceWeek = plan.weeks.find((wk) => wk.sessions.includes(race))!;
			for (const s of stridesRuns) {
				if (!raceWeek.sessions.includes(s)) continue;
				expect(s.day).toBeLessThanOrEqual(race.day);
			}
		}
	});

	it('carries a strides set on one or two easy runs a week, with real structure', () => {
		const stridesRuns = allSessions.filter((s) => s.prescription.variety?.strides);
		expect(stridesRuns.length).toBeGreaterThan(0);
		for (const s of stridesRuns) {
			const strides = s.prescription.workout!.blocks.find((b) => b.label === 'Strides')!;
			expect(strides.repeat).toBeGreaterThanOrEqual(4);
			expect(strides.repeat).toBeLessThanOrEqual(6);
			const stride = strides.steps.find((st) => st.kind === 'work')!;
			expect(stride.durationSec).toBeGreaterThanOrEqual(15);
			expect(stride.durationSec).toBeLessThanOrEqual(20);
			expect(runSessionTitle(s.prescription)).toBe('Easy run with strides');
		}
	});

	it('records structure on every quality session and long run, so the name derives', () => {
		for (const s of allSessions) {
			if (s.type === 'long' || s.prescription.variety?.family !== undefined) continue;
			if (s.modality !== 'running' || s.type === 'race' || s.type === 'easy') continue;
			// Any other running session (a quality family) must carry its structure.
			expect(s.prescription.variety).toBeDefined();
		}
		// The long runs and the quality families all derive a name.
		const named = allSessions.filter(
			(s) =>
				s.type === 'long' || (s.modality === 'running' && s.type !== 'easy' && s.type !== 'race'),
		);
		for (const s of named) {
			expect(runSessionTitle(s.prescription)).toBeTruthy();
		}
	});
});
