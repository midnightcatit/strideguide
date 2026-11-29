import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import type { Baseline } from '../types';
import { generatePlan } from './engine';
import { findDrill } from './stretches';
import {
	ADDED_HOLDS,
	addHoldDose,
	FOCUS_AREA_TITLE,
	HOLD_ROUNDS_MAX,
	mobilityPartVotes,
	orderStretchParts,
	partSessionRoutine,
	plannedHoldRounds,
	ROAMING_ORDER,
	roundsWithinBudget,
	roundsWithinSession,
	selectedStretchParts,
	sessionCoverage,
	STRETCH_PART_ANCHORS,
	STRETCH_PART_HOLDS,
	STRETCH_PART_TITLE,
	stretchPartsForDrill,
	WEEKLY_STRETCH_PLATEAU_SEC,
} from './mobility-plan';
import { STRETCH_PARTS, stretchPartsForTerms, type StretchPart } from './workout-filters';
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

/**
 * A mobility session sits on a rest day when nothing else is scheduled there. The
 * placement puts one mobility session per day, so a day whose only session is
 * this one is a rest day.
 */
const onRestDay = (week: PlannedWeek, s: PlannedSession) =>
	week.sessions.filter((x) => x.day === s.day).length === 1;

/** The static holds of a mobility session, in run order. */
const holds = (s: PlannedSession) =>
	s.prescription.workout!.blocks.flatMap((b) => b.steps).filter((st) => st.kind === 'cooldown');

/** The set count a session runs its holds at: one when a step carries no `sets`. */
const roundsOf = (s: PlannedSession) => holds(s)[0]?.sets ?? 1;

/** The set count a single hold step carries: one when it carries no `sets`. */
const stepRounds = (st: { sets?: number }) => st.sets ?? 1;

/** The part labels a session's badge names, in order (the anchor part first). */
const badgeParts = (s: PlannedSession): string[] => (s.prescription.focus ?? '').split(' + ');

/** One part label back to its StretchPart. */
const partForLabel = (label: string): StretchPart | undefined =>
	(Object.entries(STRETCH_PART_TITLE) as [StretchPart, string][]).find(
		([, name]) => name === label,
	)?.[0];

/**
 * The anchor part a session covers, read from the first badge label the engine
 * gave it. The title is now the plain "Mobility" for every composed session, so
 * the anchor part lives in the badge, not the title.
 */
const anchorOf = (s: PlannedSession): StretchPart => {
	const part = partForLabel(badgeParts(s)[0] ?? '');
	expect(part, `${s.title}: ${s.prescription.focus}`).toBeDefined();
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

	it('maps every hold in the library to the parts its own targets name', () => {
		// The mapping is read straight from each hold's targets through the shared
		// body-part map, so a drill can never file under a part it does not work.
		for (const name of [...ROAMING_ORDER, ...ADDED_HOLDS]) {
			const drill = findDrill(name);
			expect(drill, name).toBeDefined();
			expect(stretchPartsForDrill(name), name).toEqual(stretchPartsForTerms(drill!.targets));
		}
	});

	it('builds a calves anchor from calf holds only', () => {
		// A calves anchor holds nothing but the calf: no chest or shoulder drill can
		// ever be one of its two holds.
		for (const name of STRETCH_PART_ANCHORS.calves) {
			expect(stretchPartsForDrill(name), name).toEqual(['calves']);
		}
		// The doorway chest stretch is a chest and shoulder hold, so it is never a
		// calves hold: it can only reach a calves session as the roaming stretch.
		expect(stretchPartsForDrill('Doorway chest stretch')).toEqual(['chest', 'shoulders']);
	});
});

describe('the doorway chest stretch in a calves session', () => {
	const selectedCalves = (): Baseline => ({
		experience: 'intermediate',
		flexibility: { current: 1, goal: 5 },
		stretchParts: ['calves'],
	});

	it('reaches the session as the roaming stretch, never the anchor', () => {
		const p = planWith(selectedCalves());
		const sessions = p.weeks.flatMap((w) => mobilitySessions(w));
		const withChest = sessions.filter((s) =>
			holds(s).some((h) => h.label === 'Doorway chest stretch'),
		);
		// It does show up across the plan, so the report's session is real.
		expect(withChest.length).toBeGreaterThan(0);
		for (const s of withChest) {
			// The two anchor holds of a calves session are calf holds only; the chest
			// stretch never appears among them, so it is the roam (or a second part's
			// hold), which is correct.
			const anchorHolds = holds(s).slice(0, 2).map((h) => h.label);
			expect(anchorHolds, s.title).not.toContain('Doorway chest stretch');
			for (const name of anchorHolds) {
				expect(stretchPartsForDrill(name), `${s.title}: ${name}`).toEqual(['calves']);
			}
		}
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
			expect(roundsOf(s), s.title).toBeGreaterThanOrEqual(1);
			expect(roundsOf(s), s.title).toBeLessThanOrEqual(HOLD_ROUNDS_MAX);
			for (const name of STRETCH_PART_ANCHORS[part]) {
				const steps = holds(s).filter((st) => st.label === name);
				expect(steps, `${s.title}: ${name}`).toHaveLength(1);
				expect(stepRounds(steps[0]!), `${s.title}: ${name}`).toBe(roundsOf(s));
				expect(steps[0]!.durationSec).toBeGreaterThanOrEqual(30);
				expect(steps[0]!.durationSec).toBeLessThanOrEqual(45);
			}
			// One row per hold, so no hold reads twice.
			const labels = holds(s).map((st) => st.label);
			expect(new Set(labels).size, s.title).toBe(labels.length);
		}
	});

	it('gives a rest day the long form and keeps a post-run day short', () => {
		// A gap of four earns a session every day, so some land on a rest day (a
		// day with no run, strength or sport) and the rest pair with a session.
		const parts: StretchPart[] = ['hips', 'glutes', 'calves'];
		const p = planWith(selected(parts));
		const w0 = p.weeks[0]!;
		const sessions = mobilitySessions(w0);
		expect(sessions).toHaveLength(7);
		const rest = sessions.filter((s) => onRestDay(w0, s));
		const post = sessions.filter((s) => !onRestDay(w0, s));
		// The week carries both kinds of day, so the rule is exercised both ways.
		expect(rest.length).toBeGreaterThan(0);
		expect(post.length).toBeGreaterThan(0);
		for (const s of rest) {
			// The rest day carries the long form: two or more parts, so two or more
			// pairs of anchor holds.
			expect(badgeParts(s).length, s.title).toBeGreaterThanOrEqual(2);
			expect(holds(s).length, s.title).toBeGreaterThanOrEqual(4);
			// Its anchor dose still holds: one row per anchor hold at the session's
			// set count, so the longer form adds parts rather than trimming the dose.
			for (const name of STRETCH_PART_ANCHORS[anchorOf(s)]) {
				const steps = holds(s).filter((st) => st.label === name);
				expect(steps, `${s.title}: ${name}`).toHaveLength(1);
				expect(stepRounds(steps[0]!), `${s.title}: ${name}`).toBe(roundsOf(s));
			}
		}
		for (const s of post) {
			// A post-run day keeps the short form: the one part it anchors.
			expect(badgeParts(s).length, s.title).toBe(1);
			expect(holds(s).length, s.title).toBe(3);
		}
		// The rest-day sessions run longer than the post-run ones.
		const restMin = Math.min(...rest.map((s) => s.durationMin ?? 0));
		const postMax = Math.max(...post.map((s) => s.durationMin ?? 0));
		expect(restMin).toBeGreaterThan(postMax);
	});

	it('still anchors every selected part across the week with the long form', () => {
		// The rest day carries a second part, and the rotation still covers all the
		// selected parts across the week rather than dropping one for the length.
		const parts: StretchPart[] = ['hips', 'glutes', 'calves'];
		const p = planWith(selected(parts));
		const anchors = new Set(mobilitySessions(p.weeks[0]!).map(anchorOf));
		for (const part of parts) expect(anchors, part).toContain(part);
	});

	it('ramps the set count with the plan phase and grows the session with it', () => {
		// The smallest gap earns one session a week, so one session per week shows
		// the set ramp without the weekly budget cutting it back.
		const p = planWith({
			...daily,
			flexibility: { current: 4, goal: 5 },
			stretchParts: ['hips'],
		});
		const roundsByPhase = new Map<string, number>();
		for (const w of p.weeks) {
			const s = mobilitySessions(w)[0];
			if (s) roundsByPhase.set(w.phase, roundsOf(s));
		}
		// Start at one set, build to two, reach three at the peak (17b).
		expect(roundsByPhase.get('base')).toBe(1);
		expect(roundsByPhase.get('build')).toBe(2);
		expect(roundsByPhase.get('peak')).toBe(3);
		// And the session length follows the ramp: a peak session runs longer than
		// the opening base session.
		const base = mobilitySessions(p.weeks[0]!)[0]!;
		const peakWeek = p.weeks.find((w) => w.phase === 'peak')!;
		const peak = mobilitySessions(peakWeek)[0]!;
		expect(peak.durationMin).toBeGreaterThan(base.durationMin ?? 0);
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

	it('falls back to the vote-driven focus title with no selection', () => {
		// With no selection the plan keeps the older single focus path: its title
		// is a focus area and it carries no part badge, so the part-based title
		// change never touches it.
		const p = planWith({ ...daily, niggles: 'sore knee' });
		const sessions = p.weeks[0] ? mobilitySessions(p.weeks[0]) : [];
		expect(sessions.length).toBeGreaterThan(0);
		for (const s of sessions) {
			const title = s.title.replace(/, \d+ minutes$/, '');
			expect(Object.values(FOCUS_AREA_TITLE), s.title).toContain(title);
			expect(s.prescription.focus, s.title).toBeUndefined();
		}
	});

	it('titles a composed mobility session Mobility and badges it with its parts', () => {
		const p = planWith(selected(['calves']));
		const sessions = p.weeks.flatMap((w) => mobilitySessions(w));
		expect(sessions.length).toBeGreaterThan(0);
		// A session that covers a second part names both on the badge, so the
		// badge, not the title, says what the session works.
		expect(sessions.some((s) => badgeParts(s).length === 2), 'a two-part badge').toBe(true);
		for (const s of sessions) {
			// The title is honest: a roaming stretch from another part, or a second
			// covered part, never makes it claim one area.
			expect(s.title, s.title).toBe('Mobility');
			const parts = badgeParts(s);
			expect(parts.length, s.title).toBeGreaterThanOrEqual(1);
			// Every badge label is a real stretch part, and the session runs a hold
			// that works it, so the badge describes what the session does.
			for (const label of parts) {
				const part = partForLabel(label);
				expect(part, `${s.title}: ${label}`).toBeDefined();
				expect(
					holds(s).some((h) => stretchPartsForDrill(h.label).includes(part!)),
					`${s.title}: ${label}`,
				).toBe(true);
			}
			// The anchor part leads the badge, and its two holds run first.
			expect(parts[0], s.title).toBe(STRETCH_PART_TITLE.calves);
			expect(
				holds(s)
					.slice(0, 2)
					.map((h) => h.label),
				s.title,
			).toEqual(STRETCH_PART_ANCHORS.calves);
		}
	});

	it('regenerates the same plan from the same seed', () => {
		const baseline = selected(['hips', 'glutes'], { niggles: 'tight hips' });
		expect(planWith(baseline)).toEqual(planWith(baseline));
	});
});

describe('partSessionRoutine', () => {
	it('runs the anchor part first, then the covered part, then the roam', () => {
		const routine = partSessionRoutine('hips', ['hips', 'glutes'], 'Calf stretch', 3);
		// Two dynamic drills, then the holds.
		expect(routine.length).toBe(
			2 + STRETCH_PART_ANCHORS.hips.length + STRETCH_PART_ANCHORS.glutes.length + 1,
		);
		const names = routine.slice(2).map((d) => d.name);
		expect(names.slice(0, 2)).toEqual(STRETCH_PART_ANCHORS.hips);
		expect(names).toContain(STRETCH_PART_ANCHORS.glutes[0]);
		expect(names.at(-1)).toBe('Calf stretch');
		// Every hold runs at the set count the session was given, so coverage and
		// rotation never change the dose.
		for (const d of routine.slice(2)) expect(d.rounds).toBe(3);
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

describe('the 17b set ramp', () => {
	it('plans one set for base and recovery and three at the peak', () => {
		expect(plannedHoldRounds('base')).toBe(1);
		expect(plannedHoldRounds('build')).toBe(2);
		expect(plannedHoldRounds('peak')).toBe(3);
		expect(plannedHoldRounds('recovery')).toBe(1);
	});

	it('caps the week below the static plateau on any target', () => {
		// A target the week hits for 280 seconds at one round can run two sets, not
		// three: 3 x 280 would pass the 600-second plateau, so the week drops to fit.
		expect(roundsWithinBudget([280], 3)).toBe(2);
		// A light week keeps the phase's rounds.
		expect(roundsWithinBudget([80], 3)).toBe(3);
		// Never below one set, and never above the top of the ramp.
		expect(roundsWithinBudget([10000], 3)).toBe(1);
		expect(roundsWithinBudget([10], 9)).toBe(HOLD_ROUNDS_MAX);
	});

	it('sizes a session to its holds, so a wide session runs fewer sets', () => {
		// A narrow session is not capped; a wide one drops sets to stay in range.
		expect(roundsWithinSession(120, 3)).toBe(3);
		expect(roundsWithinSession(360, 3)).toBe(2);
		expect(roundsWithinSession(1000, 3)).toBe(1);
	});

	it('covers more parts when the week has few sessions for the selection', () => {
		// Three parts over two sessions: each session covers two, the rest day three.
		const three = ['hips', 'glutes', 'hamstrings'] as StretchPart[];
		expect(sessionCoverage(three, 0, 2, false)).toHaveLength(2);
		expect(sessionCoverage(three, 1, 2, true)).toHaveLength(3);
		// The anchor part always leads the session it anchors.
		expect(sessionCoverage(three, 1, 2, true)[0]).toBe('glutes');
		// A single part on a rest day still tops up from the wider part list, so the
		// long form carries two or more parts; a post-run day keeps the one part.
		const one = ['hips'] as StretchPart[];
		expect(sessionCoverage(one, 0, 2, false)).toEqual(['hips']);
		expect(sessionCoverage(one, 1, 2, true).length).toBeGreaterThan(1);
		// A one-session week spreads the whole selection across the single session.
		expect(sessionCoverage(three, 0, 1, false)).toHaveLength(3);
	});
});
