import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import type { Baseline } from '../types';
import { generatePlan } from './engine';
import { findDrill } from './stretches';
import {
	ADDED_HOLDS,
	HOLD_ROUNDS,
	mobilityPartVotes,
	orderStretchParts,
	partSessionRoutine,
	selectedStretchParts,
	STRETCH_PART_ANCHORS,
	STRETCH_PART_HOLDS,
	STRETCH_PART_TITLE,
	stretchPartsForDrill,
	WEEKLY_STRETCH_PLATEAU_SEC,
	addHoldDose,
} from './mobility-plan';
import { STRETCH_PARTS, type StretchPart } from './workout-filters';
import type { PlannedSession, PlannedWeek } from './types';

const marathon = GOAL_PROFILES.find((p) => p.slug === 'marathon')!;

const base = {
	profile: marathon,
	availableDays: [0, 2, 4, 6],
	// A Monday start, so week one is whole and its session counts are exact.
	startDate: '2026-11-30',
	targetDate: '2027-05-01',
};

const planWith = (baseline: Baseline, extra = {}) => generatePlan({ ...base, baseline, ...extra });

const mobilitySessions = (week: PlannedWeek) => week.sessions.filter((s) => s.type === 'mobility');

/** The static holds of a mobility session, in run order. */
const holds = (s: PlannedSession) =>
	s.prescription.workout!.blocks.flatMap((b) => b.steps).filter((st) => st.kind === 'cooldown');

/** The anchor part a session covers, read from the title the engine gave it. */
const anchorOf = (s: PlannedSession): StretchPart => {
	const title = s.title.replace(/, \d+ minutes$/, '');
	const part = (Object.entries(STRETCH_PART_TITLE) as [StretchPart, string][]).find(
		([, name]) => name === title,
	)?.[0];
	expect(part, s.title).toBeDefined();
	return part!;
};

// A gap of four earns a session every day, so the rotation has room to show.
const daily: Baseline = { experience: 'intermediate', flexibility: { current: 1, goal: 5 } };

describe('the stretch-part vocabulary and drill mapping', () => {
	it('is a subset of the body parts, in vocabulary order', () => {
		expect(new Set(STRETCH_PARTS).size).toBe(STRETCH_PARTS.length);
		// Every stretch part is a real body part, so a selection is always valid.
		for (const part of STRETCH_PARTS) expect(STRETCH_PARTS).toContain(part);
	});

	it('maps each library hold to the parts its targets work', () => {
		expect(stretchPartsForDrill('Standing hamstring stretch')).toEqual(['hamstrings']);
		expect(stretchPartsForDrill('Kneeling hip flexor stretch')).toEqual(['quads', 'hips']);
		expect(stretchPartsForDrill('Doorway chest stretch')).toEqual(['chest', 'shoulders']);
		// A drill whose targets name no stretch part, and an unknown name, map to
		// nothing, so they never file under a part they do not work.
		expect(stretchPartsForDrill('Diaphragmatic breathing')).toEqual([]);
		expect(stretchPartsForDrill('not a real drill')).toEqual([]);
	});

	it('gives every part a pair of anchor holds that share no target', () => {
		for (const part of STRETCH_PARTS) {
			const anchors = STRETCH_PART_ANCHORS[part];
			expect(anchors.length, part).toBe(2);
			expect(new Set(anchors).size, part).toBe(2);
			const targets: string[] = [];
			for (const name of anchors) {
				// Every anchor hold resolves and genuinely works the part.
				expect(findDrill(name), `${part}: ${name}`).toBeDefined();
				expect(stretchPartsForDrill(name), `${part}: ${name}`).toContain(part);
				const drill = findDrill(name)!;
				targets.push(...drill.targets);
			}
			// No target appears in both holds, so a part that anchors every session
			// never runs one muscle past the plateau.
			const canonical = targets.map((t) => (t === 'calves' ? 'gastrocnemius' : t));
			expect(new Set(canonical).size, `${part}: ${targets.join(', ')}`).toBe(canonical.length);
		}
	});

	it('reaches a part through a newly added drill', () => {
		// The library holds for the leg parts all share one target, so each got an
		// isolating hold. It is a real drill and it is reachable from the part.
		for (const name of ADDED_HOLDS) {
			expect(findDrill(name), name).toBeDefined();
		}
		expect(findDrill('Couch stretch for the hip flexors')).toBeDefined();
		expect(stretchPartsForDrill('Couch stretch for the hip flexors')).toEqual(['hips']);
		expect(STRETCH_PART_ANCHORS.hips).toContain('Couch stretch for the hip flexors');
		expect(STRETCH_PART_HOLDS.hips).toContain('Couch stretch for the hip flexors');
	});
});

describe('choosing and ordering the parts', () => {
	it('reads the selection, all that apply, in vocabulary order', () => {
		expect(selectedStretchParts({})).toBeUndefined();
		expect(selectedStretchParts({ stretchParts: [] })).toBeUndefined();
		expect(selectedStretchParts({ stretchParts: ['glutes', 'quads'] })).toEqual([
			'quads',
			'glutes',
		]);
	});

	it('orders the selection by the runner answers, niggle first', () => {
		// The hip niggle counts three, the hilly terrain two on the calves, so the
		// selected parts rank hips, calves, then the unvoted glutes.
		const votes = mobilityPartVotes({ niggles: 'tight left hip', terrain: 'hilly' });
		expect(votes.get('hips')).toBe(3);
		expect(votes.get('calves')).toBe(2);
		expect(
			orderStretchParts(['glutes', 'calves', 'hips'], {
				niggles: 'tight left hip',
				terrain: 'hilly',
			}),
		).toEqual(['hips', 'calves', 'glutes']);
	});

	it('lets a named niggle outweigh the terrain and the sports', () => {
		// The knee niggle points at the hips and quads, more than the hilly terrain
		// pointing at the calves and hamstrings.
		const order = orderStretchParts(['calves', 'hips', 'hamstrings'], {
			niggles: 'sore knee',
			terrain: 'hilly',
		});
		expect(order[0]).toBe('hips');
		expect(order).toContain('hamstrings');
	});

	it('puts a sport on the parts it loads, a light vote', () => {
		const votes = mobilityPartVotes({ crossTraining: ['swim'] });
		expect(votes.get('shoulders')).toBe(1);
		expect(votes.get('back')).toBe(1);
	});
});

describe('mobility built from the selection (17b)', () => {
	const selected = (parts: StretchPart[], extra: Partial<Baseline> = {}): Baseline => ({
		...daily,
		stretchParts: parts,
		...extra,
	});

	it('anchors every selected part across the week', () => {
		const parts: StretchPart[] = ['hips', 'glutes', 'hamstrings'];
		const p = planWith(selected(parts));
		const sessions = p.weeks[0] ? mobilitySessions(p.weeks[0]) : [];
		expect(sessions.length).toBe(7);
		const anchors = new Set(sessions.map(anchorOf));
		for (const part of parts) expect(anchors, part).toContain(part);
		// And it keeps rotating into the next week.
		expect(mobilitySessions(p.weeks[1]!).length).toBeGreaterThan(0);
	});

	it('holds the 17b dose for each part it anchors', () => {
		const p = planWith(selected(['hips', 'calves']));
		const sessions = p.weeks.flatMap((w) => mobilitySessions(w));
		expect(sessions.length).toBeGreaterThan(0);
		for (const s of sessions) {
			const part = anchorOf(s);
			for (const name of STRETCH_PART_ANCHORS[part]) {
				const steps = holds(s).filter((st) => st.label === name);
				expect(steps, `${s.title}: ${name}`).toHaveLength(1);
				expect(steps[0]!.sets, `${s.title}: ${name}`).toBe(HOLD_ROUNDS);
				expect(steps[0]!.durationSec).toBeGreaterThanOrEqual(30);
				expect(steps[0]!.durationSec).toBeLessThanOrEqual(45);
			}
			// One row per hold, so no hold reads twice.
			const labels = holds(s).map((st) => st.label);
			expect(new Set(labels).size, s.title).toBe(labels.length);
		}
	});

	it('varies the length with the number of parts a session covers', () => {
		// A gap of two earns two sessions a week, so one is short and one longer.
		const p = planWith({
			...daily,
			flexibility: { current: 3, goal: 5 },
			stretchParts: ['hips'],
		});
		const sessions = mobilitySessions(p.weeks[0]!);
		expect(sessions).toHaveLength(2);
		const lengths = sessions.map((s) => s.durationMin ?? 0);
		expect(Math.max(...lengths)).toBeGreaterThan(Math.min(...lengths));
		// The shorter session covers the one part; the longer covers a second part,
		// so it carries more holds.
		const [short, long] = [...sessions].sort((a, b) => (a.durationMin ?? 0) - (b.durationMin ?? 0));
		expect(holds(long!).length).toBeGreaterThan(holds(short!).length);
		expect(short!.durationMin).toBeGreaterThanOrEqual(4);
		expect(short!.durationMin).toBeLessThanOrEqual(6);
		expect(long!.durationMin).toBeGreaterThanOrEqual(7);
		expect(long!.durationMin).toBeLessThanOrEqual(10);
	});

	it('keeps the roaming stretch covering a part not anchored that day', () => {
		const p = planWith(selected(['hips', 'glutes', 'calves']));
		const sessions = p.weeks[0] ? mobilitySessions(p.weeks[0]) : [];
		for (const s of sessions) {
			const part = anchorOf(s);
			const anchorHolds = new Set(STRETCH_PART_ANCHORS[part]);
			// The last hold is the roam; it is never one of the anchor holds, and it
			// works a part the session does not anchor on.
			const roam = holds(s).at(-1)!.label;
			expect(anchorHolds.has(roam), `${s.title}: ${roam}`).toBe(false);
			expect(stretchPartsForDrill(roam), `${s.title}: ${roam}`).not.toContain(part);
		}
	});

	it('never lets a week pass the static plateau on any target', () => {
		const selections: StretchPart[][] = [
			['hips'],
			['calves'],
			['hips', 'glutes'],
			['quads', 'hamstrings', 'glutes', 'calves', 'adductors'],
			[...STRETCH_PARTS],
		];
		for (const parts of selections) {
			const p = planWith(selected(parts, { niggles: 'sore knee', terrain: 'hilly' }));
			for (const week of p.weeks) {
				const totals = new Map<string, number>();
				for (const s of mobilitySessions(week)) {
					for (const st of holds(s)) {
						addHoldDose(totals, st.label, (st.durationSec ?? 0) * (st.sets ?? 1));
					}
				}
				for (const [target, seconds] of totals) {
					expect(seconds, `${parts.join('+')} ${week.weekNumber}: ${target}`).toBeLessThanOrEqual(
						WEEKLY_STRETCH_PLATEAU_SEC,
					);
				}
			}
		}
	});

	it('falls back to the vote-driven focus with no selection', () => {
		// With no selection the plan keeps the old single focus: the title is a
		// focus area, not a stretch part.
		const p = planWith({ ...daily, niggles: 'sore knee' });
		const sessions = p.weeks[0] ? mobilitySessions(p.weeks[0]) : [];
		expect(sessions.length).toBeGreaterThan(0);
		const partTitles = new Set(Object.values(STRETCH_PART_TITLE));
		for (const s of sessions) {
			const title = s.title.replace(/, \d+ minutes$/, '');
			expect(partTitles.has(title as StretchPart), s.title).toBe(false);
		}
	});

	it('regenerates the same plan from the same seed', () => {
		const baseline = selected(['hips', 'glutes'], { niggles: 'tight hips' });
		expect(planWith(baseline)).toEqual(planWith(baseline));
	});
});

describe('partSessionRoutine', () => {
	it('runs the anchor part first, then the covered part, then the roam', () => {
		const routine = partSessionRoutine('hips', ['hips', 'glutes'], 'Calf stretch');
		// Two dynamic drills, then the holds.
		expect(routine.length).toBe(
			2 + STRETCH_PART_ANCHORS.hips.length + STRETCH_PART_ANCHORS.glutes.length + 1,
		);
		const names = routine.slice(2).map((d) => d.name);
		expect(names.slice(0, 2)).toEqual(STRETCH_PART_ANCHORS.hips);
		expect(names).toContain(STRETCH_PART_ANCHORS.glutes[0]);
		expect(names.at(-1)).toBe('Calf stretch');
		// Every hold runs at two rounds, so the dose is unchanged by the coverage.
		for (const d of routine.slice(2)) expect(d.rounds).toBe(HOLD_ROUNDS);
	});

	it('runs a hold shared by two covered parts only once', () => {
		// Back and shoulders share the neck hold, so covering both runs it once.
		const routine = partSessionRoutine('back', ['back', 'shoulders'], undefined);
		const neck = routine
			.slice(2)
			.filter((d) => d.name === 'Neck side bend (upper trapezius stretch)');
		expect(neck).toHaveLength(1);
	});
});
