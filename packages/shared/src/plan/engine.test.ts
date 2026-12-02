import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from '../goal-profiles';
import { generatePlan, minRealRunKm } from './engine';
import { findMove, moveCategory } from './catalog';
import type { MovePattern } from './machines';
import { WORKOUT_LIBRARY } from './library';
import type { PlannedSession, PlannedWeek } from './types';

const marathon = GOAL_PROFILES.find((p) => p.slug === 'marathon')!;
const wholeFitness = GOAL_PROFILES.find((p) => p.slug === 'whole-fitness')!;

/** The lower-body spine every strength session keeps (research/wave-7/17a). */
const SPINE: MovePattern[] = ['squat', 'hinge', 'knee-flexion', 'calf'];
const coversSpine = (s: PlannedSession) => {
	const patterns = new Set((s.prescription.blocks ?? []).map((b) => findMove(b.machine)?.pattern));
	return SPINE.every((p) => patterns.has(p));
};

const isoToDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const addDays = (iso: string, n: number) => {
	const d = isoToDate(iso);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};
/** 0 = Monday … 6 = Sunday for an ISO date. */
const weekdayOf = (iso: string) => (isoToDate(iso).getUTCDay() + 6) % 7;

const plan = generatePlan({
	profile: marathon,
	baseline: { recentTimes: { '5k': '22:00' }, experience: 'intermediate' },
	availableDays: [0, 2, 4, 6],
	startDate: '2026-12-01',
	targetDate: '2027-05-01',
});

describe('generatePlan (marathon)', () => {
	it('produces the expected number of weeks', () => {
		expect(plan.weeks.length).toBe(plan.meta.totalWeeks);
		expect(plan.meta.totalWeeks).toBeGreaterThanOrEqual(4);
	});

	it('starts in base, tapers into the race, then recovers', () => {
		expect(plan.weeks[0]!.phase).toBe('base');
		// The plan no longer stops at the finish line: the race week is the last
		// taper week, and the goal's easy weeks follow it.
		const raceWeek = plan.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		expect(raceWeek.phase).toBe('taper');
		expect(plan.weeks[plan.weeks.length - 1]!.phase).toBe('recovery');
	});

	it('places every training session on an available day', () => {
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				// The race sits on its fixed date, so it can fall off the usual days.
				if (s.type === 'race') continue;
				// A day is an offset into the week, so read the real weekday from
				// the session's date.
				expect([0, 2, 4, 6]).toContain(weekdayOf(addDays(w.startDate, s.day)));
			}
		}
	});

	it('includes long, quality, easy, and strength sessions', () => {
		const types = new Set(plan.weeks.flatMap((w) => w.sessions).map((s) => s.type));
		expect(types.has('long')).toBe(true);
		expect([...types].some((t) => t === 'tempo' || t === 'interval')).toBe(true);
		expect(types.has('easy')).toBe(true);
		expect(plan.weeks.flatMap((w) => w.sessions).some((s) => s.modality === 'strength')).toBe(true);
	});

	it('tapers volume down from the peak', () => {
		const vols = plan.weeks.map((w) => w.targetVolumeKm);
		expect(vols[vols.length - 1]!).toBeLessThan(Math.max(...vols));
	});

	it('assigns a VDOT when a baseline race time is given', () => {
		expect(plan.meta.vdot).toBeGreaterThan(30);
		expect(plan.meta.vdot).toBeLessThan(70);
	});

	it('handles a plan shorter than the sum of phase weeks', () => {
		const short = generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === 'marathon')!,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4],
			startDate: '2026-12-01',
			targetDate: '2027-01-12', // ~6 weeks, far shorter than the profile default
		});
		expect(short.weeks.length).toBe(short.meta.totalWeeks);
		for (const w of short.weeks) {
			expect(w.phase).toBeTruthy();
			expect(w.sessions.length).toBeGreaterThan(0);
		}
		expect(short.weeks[short.weeks.length - 1]!.phase).toBe('recovery');
	});

	it('builds structured workouts (warm-up, set, cool-down)', () => {
		const interval = plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === 'interval');
		expect(interval).toBeTruthy();
		const w = interval!.prescription.workout;
		expect(w).toBeTruthy();
		const kinds = w!.blocks.flatMap((b) => b.steps.map((s) => s.kind));
		expect(kinds).toContain('warmup');
		expect(kinds).toContain('work');
		expect(kinds).toContain('recovery');
		expect(kinds).toContain('cooldown');
		const rep = w!.blocks.find((b) => b.repeat > 1);
		expect(rep?.repeat).toBeGreaterThan(1);
	});

	it('gives every session a workout with at least one step', () => {
		for (const s of plan.weeks.flatMap((w) => w.sessions)) {
			const blocks = s.prescription.workout?.blocks ?? [];
			expect(blocks.length).toBeGreaterThan(0);
			expect(blocks.flatMap((b) => b.steps).length).toBeGreaterThan(0);
		}
	});
});

describe('generatePlan (whole-fitness, no race)', () => {
	const p = generatePlan({
		profile: wholeFitness,
		baseline: { experience: 'beginner' },
		availableDays: [1, 3, 5],
		startDate: '2026-12-01',
	});

	it('uses the profile default length and works without a race date', () => {
		expect(p.weeks.length).toBe(wholeFitness.defaultWeeks);
		expect(p.meta.vdot).toBeUndefined();
	});

	it('includes strength work', () => {
		expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.modality === 'strength')).toBe(true);
	});
});

describe('handle intensity + race-pace', () => {
	// Six days, so the week can hold two quality sessions two easy days apart and
	// the goal-pace rehearsal has its own day. A four-day week holds one quality
	// session plus the long run (see the week-structure tests).
	const half = generatePlan({
		profile: GOAL_PROFILES.find((p) => p.slug === 'half-marathon')!,
		baseline: { recentTimes: { '10k': '45:00' }, experience: 'intermediate' },
		availableDays: [0, 1, 2, 4, 5, 6],
		startDate: '2026-12-01',
		targetDate: '2027-03-01',
	});

	it('labels every session easy / steady / hard', () => {
		for (const s of half.weeks.flatMap((w) => w.sessions)) {
			expect(['easy', 'steady', 'hard']).toContain(s.prescription.intensity);
		}
	});

	it('maps archetypes to the expected band', () => {
		const flat = half.weeks.flatMap((w) => w.sessions);
		const easy = flat.find((s) => s.type === 'easy');
		const interval = flat.find((s) => s.type === 'interval');
		expect(easy?.prescription.intensity).toBe('easy');
		expect(interval?.prescription.intensity).toBe('hard');
	});

	it('schedules goal-pace work in the build/peak phases', () => {
		const racePace = half.weeks.flatMap((w) => w.sessions).filter((s) => s.type === 'race-pace');
		expect(racePace.length).toBeGreaterThan(0);
		// goal pace band is a plausible half-marathon pace (faster than easy, slower than interval)
		const band = racePace[0]!.prescription.targetPaceSecPerKm!;
		expect(band[0]).toBeGreaterThan(200);
		expect(band[1]).toBeLessThan(420);
	});
});

describe('generatePlan (preferences)', () => {
	const base = {
		profile: marathon,
		availableDays: [0, 2, 4, 6],
		// A Monday start, so week one is whole; the mobility tests below count its
		// sessions. A mid-week start leaves week one partial by design.
		startDate: '2026-11-30',
		targetDate: '2027-05-01',
	};

	it('uses bodyweight moves for a bodyweight circuit', () => {
		const p = generatePlan({
			...base,
			baseline: { experience: 'intermediate', equipment: 'bodyweight' },
		});
		const strength = p.weeks.flatMap((w) => w.sessions).find((s) => s.modality === 'strength')!;
		expect(strength.type).toBe('full-body-strength');
		const names = strength.prescription.blocks!.map((b) => b.machine);
		// Every move is bodyweight, so the circuit reads honestly as one tier.
		expect(names.every((n) => moveCategory(findMove(n)!) === 'bodyweight')).toBe(true);
		expect(names).not.toContain('Leg press');
	});

	it('uses machine moves for a machines circuit', () => {
		const p = generatePlan({
			...base,
			baseline: { experience: 'intermediate', equipment: 'machines' },
		});
		const strength = p.weeks.flatMap((w) => w.sessions).find((s) => s.modality === 'strength')!;
		expect(strength.type).toBe('machine-circuit');
		expect(strength.title).toBe('Machine circuit');
		// The composition title follows the moves: a machine circuit holds only
		// machine moves, though which machine rotates with the seed.
		expect(
			strength.prescription.blocks!.every((b) => moveCategory(findMove(b.machine)!) === 'machines'),
		).toBe(true);
	});

	it('uses the chosen equipment for a strength session', () => {
		const p = generatePlan({
			...base,
			baseline: { experience: 'intermediate', equipment: 'kettlebell' },
		});
		const strength = p.weeks.flatMap((w) => w.sessions).find((s) => s.modality === 'strength')!;
		expect(strength.type).toBe('full-body-strength');
		const names = strength.prescription.blocks!.map((b) => b.machine);
		expect(names.some((n) => findMove(n)?.equipment === 'kettlebell')).toBe(true);
	});

	it('labels a strength session from the moves it contains, not the mode', () => {
		// A machines-mode circuit whose kit has no machines fills with bodyweight, so
		// the composition title must read bodyweight, not a machine circuit over a
		// bodyweight move. The kit is the top-level PlanInput.equipment, as the API
		// passes it. Seven available days fit two strength sessions, so the first day
		// carries the lean.
		const bodyweightOnly = generatePlan({
			...base,
			availableDays: [0, 1, 2, 3, 4, 5, 6],
			equipment: ['bands'],
			baseline: { experience: 'intermediate', equipment: 'machines' },
		});
		const bw = bodyweightOnly.weeks
			.flatMap((w) => w.sessions)
			.find((s) => s.modality === 'strength')!;
		expect(bw.title).toBe('Bodyweight circuit');
		expect(bw.type).toBe('full-body-strength');
		expect(bw.prescription.summary).toContain('moves');

		// A genuine all-machine circuit keeps the machine-circuit archetype and reads
		// as a machine circuit whatever lean the day carries.
		const machineOnly = generatePlan({
			...base,
			availableDays: [0, 1, 2, 3, 4, 5, 6],
			baseline: { experience: 'intermediate', equipment: 'machines' },
		});
		const mc = machineOnly.weeks
			.flatMap((w) => w.sessions)
			.find((s) => s.modality === 'strength')!;
		expect(mc.title).toBe('Machine circuit');
		expect(mc.type).toBe('machine-circuit');
		expect(mc.prescription.summary).toContain('machines');
	});

	it('starts an older runner at a lower recommended volume', () => {
		const young = generatePlan({ ...base, baseline: { experience: 'intermediate', age: 28 } });
		const old = generatePlan({ ...base, baseline: { experience: 'intermediate', age: 68 } });
		expect(old.meta.baseWeeklyKm).toBeLessThan(young.meta.baseWeeklyKm);
	});

	it('builds a lower peak for an older runner at the same starting volume', () => {
		const peak = (p: ReturnType<typeof generatePlan>) =>
			Math.max(...p.weeks.map((w) => w.targetVolumeKm));
		const young = generatePlan({
			...base,
			baseline: { experience: 'intermediate', weeklyKm: 40, age: 28 },
		});
		const old = generatePlan({
			...base,
			baseline: { experience: 'intermediate', weeklyKm: 40, age: 68 },
		});
		expect(peak(old)).toBeLessThan(peak(young));
	});

	it('sets strength volume by level', () => {
		const setCount = (experience: 'beginner' | 'advanced') => {
			const p = generatePlan({ ...base, baseline: { experience, equipment: 'machines' } });
			const strength = p.weeks.flatMap((w) => w.sessions).find((s) => s.modality === 'strength')!;
			return strength.prescription.blocks![0]!.sets.length;
		};
		expect(setCount('beginner')).toBe(2);
		expect(setCount('advanced')).toBe(4);
	});

	it('sizes the circuit by session length', () => {
		const short = generatePlan({
			...base,
			baseline: { experience: 'intermediate', sessionMinutes: 30 },
		});
		const long = generatePlan({
			...base,
			baseline: { experience: 'intermediate', sessionMinutes: 60 },
		});
		const shortN = short.weeks[0]!.sessions.find((s) => s.modality === 'strength')!.prescription
			.blocks!.length;
		const longN = long.weeks[0]!.sessions.find((s) => s.modality === 'strength')!.prescription
			.blocks!.length;
		expect(longN).toBeGreaterThan(shortN);
	});

	it('honors a requested strength session count', () => {
		const p = generatePlan({ ...base, baseline: { experience: 'intermediate', strengthDays: 1 } });
		expect(p.weeks[0]!.sessions.filter((s) => s.modality === 'strength').length).toBe(1);
	});

	it('leans both strength days of a two-day week on legs, keeping the lower-body spine', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 1, 2, 3, 4, 5, 6],
			baseline: { experience: 'intermediate', strengthDays: 2 },
		});
		const strength = p.weeks[0]!.sessions.filter((s) => s.modality === 'strength');
		expect(strength.length).toBe(2);
		for (const s of strength) {
			// Both days lean legs and hips, shown as a pill of the parts the lean
			// adds, and keep the spine: a squat or leg-press pattern, a hip hinge,
			// knee flexion and calf work. The title is the composition now.
			expect(s.title).toBe('Machine circuit');
			expect(s.prescription.focus).toMatch(/quads|hamstrings|glutes|calves/);
			expect(s.prescription.why).toMatch(/legs and hips/i);
			expect(coversSpine(s)).toBe(true);
		}
		// The two days still draw different circuits, so the week is not the same
		// session twice: the accessory moves and their order differ by the seed.
		const circuits = strength.map((s) =>
			(s.prescription.blocks ?? []).map((b) => b.machine).join('|'),
		);
		expect(new Set(circuits).size).toBe(2);
		// The spine is the same four patterns in every session, so the days differ
		// by more than the lean: at least two moves change between them.
		const a = (strength[0]!.prescription.blocks ?? []).map((b) => b.machine);
		const b = (strength[1]!.prescription.blocks ?? []).map((b) => b.machine);
		const changed = a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length;
		expect(changed).toBeGreaterThanOrEqual(2);
	});

	it('leans two of three strength days on legs and one on upper body and core', () => {
		// No Monday, so the week keeps no recovery day and three run-free days fit
		// three strength sessions (an intermediate Monday-start week fits two).
		const p = generatePlan({
			...base,
			availableDays: [1, 2, 3, 4, 5, 6],
			baseline: { experience: 'intermediate', strengthDays: 3 },
		});
		const strength = p.weeks[0]!.sessions.filter((s) => s.modality === 'strength');
		expect(strength.map((s) => s.title)).toEqual([
			'Machine circuit',
			'Machine circuit',
			'Machine circuit',
		]);
		for (const s of strength) {
			expect(coversSpine(s)).toBe(true);
			// Plain body-part words only: no upper push or upper pull jargon.
			expect(s.prescription.why ?? '').toMatch(/legs and hips|upper body and core/i);
			expect(s.prescription.why ?? '').not.toMatch(/upper push|upper pull|push day|pull day/);
		}
		// The upper-lean day still keeps the legs in the lead: the spine is the
		// first four moves, with the core and push accessories after it, whatever
		// order the shuffle gives them.
		const upper = strength[2]!;
		const patterns = (upper.prescription.blocks ?? []).map((b) => findMove(b.machine)?.pattern);
		expect(patterns.slice(0, 4)).toEqual(SPINE);
		// The accessories come from the upper-lean set, shuffled by the seed.
		expect(
			patterns.slice(4).every((p) => ['core', 'push', 'squat', 'pull'].includes(p as string)),
		).toBe(true);
		// The upper lean shows an upper or core part in the pill, never a legs part.
		expect(upper.prescription.focus).toMatch(/core|chest|back|shoulders|arms/);
	});

	it('keeps the taper strength session and the running days when the long run needs a partner', () => {
		// Four days off Monday: the week holds a long run, a quality run and a
		// strength habit of two. The long run needs a second run to hold its half of
		// the week, so the base week turns the habit's last day into an easy run.
		// The taper must keep its one short session and the same running days rather
		// than dropping the session for another easy run.
		const p = generatePlan({
			...base,
			availableDays: [1, 2, 4, 6],
			baseline: { experience: 'intermediate', strengthDays: 2 },
		});
		const runDays = (w: PlannedWeek) =>
			w.sessions
				.filter((s) => s.modality === 'running' && s.type !== 'race')
				.map((s) => s.day)
				.join(',');
		const strengthCount = (w: PlannedWeek) =>
			w.sessions.filter((s) => s.modality === 'strength').length;
		const first = runDays(p.weeks[0]!);
		expect(strengthCount(p.weeks[0]!)).toBe(1);
		// The race week is left out: its days after the race are race recovery,
		// so its running days may differ from a training week by design
		// (research/wave-11/race-recovery.md).
		for (const w of p.weeks.filter(
			(x) => x.phase !== 'recovery' && !x.sessions.some((s) => s.type === 'race'),
		)) {
			expect(runDays(w)).toBe(first);
		}
		const taperWeeks = p.weeks.filter((x) => x.phase === 'taper');
		expect(strengthCount(taperWeeks[0]!)).toBe(1);
	});

	it('states only the coverage a strength session actually carries', () => {
		// The why must not claim accessory or whole-body work a short session has no
		// room for, so the coverage line is checked against the built circuit.
		for (const sessionMinutes of [30, 45, 60]) {
			const p = generatePlan({
				...base,
				availableDays: [1, 2, 3, 4, 5, 6],
				baseline: { experience: 'intermediate', strengthDays: 3, sessionMinutes },
			});
			for (const s of p.weeks[0]!.sessions.filter((x) => x.modality === 'strength')) {
				const why = s.prescription.why ?? '';
				const patterns = new Set(
					(s.prescription.blocks ?? []).map((b) => findMove(b.machine)?.pattern),
				);
				const accessory = (['push', 'pull', 'core'] as MovePattern[]).some((pt) =>
					patterns.has(pt),
				);
				expect(why).not.toMatch(/every area gets worked/);
				if (accessory) {
					expect(why).toMatch(/accessory dose/);
					expect(why).not.toMatch(/no upper-body or core move/i);
				} else {
					expect(why).toMatch(/no upper-body or core move/i);
					expect(why).not.toMatch(/accessory dose/);
				}
			}
		}
	});

	it('cuts an upper-body accessory before a lower-body pattern when the session is short', () => {
		// A heavy sport week trims the circuit to four moves; the spine sits first
		// in every sequence, so the trim takes the accessories and keeps the leg
		// patterns. The neutral title keeps the day honest about having no lean.
		const p = generatePlan({
			...base,
			crossLoad: { sessions: 3, minutes: 0, highEffort: 0 },
			baseline: { experience: 'intermediate' },
		});
		const strength = p.weeks[0]!.sessions.filter((s) => s.modality === 'strength');
		expect(strength.length).toBeGreaterThan(0);
		for (const s of strength) {
			const patterns = (s.prescription.blocks ?? []).map((b) => findMove(b.machine)?.pattern);
			expect(patterns).toEqual(SPINE);
			// The composition title stays honest about the trimmed machine circuit.
			expect(s.title).toBe('Machine circuit');
			// No lean on a trimmed session, so no lean pill.
			expect(s.prescription.focus).toBeUndefined();
		}
	});

	it('arcs strength across the phases: full in base, maintenance through peak, one short session early in the taper, none in the final days', () => {
		// No Monday, so the week keeps no recovery day and three run-free days fit
		// three strength sessions, which makes the whole arc visible. The two-day
		// plan shows the set cut.
		const p = generatePlan({
			...base,
			availableDays: [1, 2, 3, 4, 5, 6],
			baseline: { experience: 'intermediate', strengthDays: 3 },
		});
		const two = generatePlan({
			...base,
			availableDays: [1, 2, 3, 4, 5, 6],
			baseline: { experience: 'intermediate', strengthDays: 2 },
		});
		const strengthCount = (w: PlannedWeek) =>
			w.sessions.filter((s) => s.modality === 'strength' && s.prescription.intensity !== 'easy')
				.length;
		const setsIn = (w: PlannedWeek) =>
			w.sessions.find((s) => s.modality === 'strength' && s.prescription.intensity !== 'easy')!
				.prescription.blocks![0]!.sets.length;
		// Base carries the full requested count and the full set dose.
		const baseWeeks = p.weeks.filter((w) => w.phase === 'base');
		expect(baseWeeks.length).toBeGreaterThan(0);
		for (const w of baseWeeks) expect(strengthCount(w)).toBe(3);
		// Build and peak hold a maintenance dose: at most two sessions, a set cut,
		// with the load kept.
		const midWeeks = p.weeks.filter((w) => w.phase === 'build' || w.phase === 'peak');
		expect(midWeeks.length).toBeGreaterThan(0);
		for (const w of midWeeks) expect(strengthCount(w)).toBe(2);
		// The first taper week carries one short session; the final days carry none.
		const taperWeeks = p.weeks.filter((w) => w.phase === 'taper');
		expect(taperWeeks.length).toBeGreaterThanOrEqual(2);
		expect(strengthCount(taperWeeks[0]!)).toBe(1);
		for (const w of taperWeeks.slice(1)) expect(strengthCount(w)).toBe(0);
		// Intensity kept, volume cut: the maintenance and taper sessions run fewer
		// sets than base.
		const twoBase = two.weeks.find((w) => w.phase === 'base')!;
		const twoMid = two.weeks.find((w) => w.phase === 'build')!;
		const twoTaper = two.weeks.find((w) => w.phase === 'taper')!;
		expect(setsIn(twoMid)).toBeLessThan(setsIn(twoBase));
		expect(setsIn(twoTaper)).toBeLessThan(setsIn(twoBase));
	});

	it('puts a rest card after each strength set, none in the warm-up or cool-down', () => {
		const strength = plan.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
		const blocks = strength.prescription.workout!.blocks;
		const warmup = blocks.find((b) => b.label === 'Warm-up')!;
		const cooldown = blocks.find((b) => b.label === 'Cool-down')!;
		const circuit = blocks.find((b) => b.label === 'Circuit')!;
		expect(warmup.steps.every((s) => s.kind !== 'rest')).toBe(true);
		expect(cooldown.steps.every((s) => s.kind !== 'rest')).toBe(true);
		const steps = circuit.steps;
		expect(steps.some((s) => s.kind === 'rest')).toBe(true);
		// Every set is followed by a rest card, except the final set of the final
		// move, which runs straight into the cool-down.
		const lastWork = steps.map((s) => s.kind === 'work').lastIndexOf(true);
		steps.forEach((s, i) => {
			if (s.kind !== 'work') return;
			if (i === lastWork) expect(steps[i + 1]).toBeUndefined();
			else expect(steps[i + 1]!.kind).toBe('rest');
		});
	});

	it('shifts the strength rest band with the phase', () => {
		const restSecs = (phase: string) => {
			const week = plan.weeks.find((w) => w.phase === phase)!;
			const strength = week.sessions.find((s) => s.modality === 'strength')!;
			const secs = strength.prescription.workout!.blocks
				.flatMap((b) => b.steps)
				.filter((s) => s.kind === 'rest')
				.map((s) => s.durationSec ?? 0);
			expect(secs.length).toBeGreaterThan(0);
			return secs;
		};
		const baseRests = restSecs('base');
		const buildRests = restSecs('build');
		const peakRests = restSecs('peak');
		for (const sec of baseRests) {
			expect(sec).toBeGreaterThanOrEqual(45);
			expect(sec).toBeLessThanOrEqual(60);
		}
		for (const sec of buildRests) {
			expect(sec).toBeGreaterThanOrEqual(75);
			expect(sec).toBeLessThanOrEqual(90);
		}
		for (const sec of peakRests) {
			expect(sec).toBeGreaterThanOrEqual(90);
			expect(sec).toBeLessThanOrEqual(120);
		}
		// The bands sit apart for the same runner: a base week never rests longer
		// than a peak week.
		expect(Math.min(...peakRests)).toBeGreaterThan(Math.max(...baseRests));
		expect(Math.min(...buildRests)).toBeGreaterThan(Math.max(...baseRests));
	});

	it('rests a stronger runner a little longer inside the band', () => {
		const rests = (experience: 'beginner' | 'advanced') => {
			const p = generatePlan({
				...base,
				baseline: { experience, equipment: 'machines' },
			});
			const strength = p.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
			return strength.prescription.workout!.blocks
				.flatMap((b) => b.steps)
				.filter((s) => s.kind === 'rest')
				.map((s) => s.durationSec ?? 0);
		};
		const beginner = rests('beginner');
		const advanced = rests('advanced');
		expect(beginner.length).toBeGreaterThan(0);
		expect(Math.max(...beginner)).toBeLessThanOrEqual(Math.max(...advanced));
		expect(Math.max(...advanced)).toBeGreaterThan(Math.max(...beginner));
	});

	it('estimates a strength session from work plus rest', () => {
		const estimate = (experience: 'beginner' | 'advanced') => {
			const p = generatePlan({
				...base,
				baseline: { experience, equipment: 'machines' },
			});
			const strength = p.weeks[0]!.sessions.find((s) => s.modality === 'strength')!;
			const w = strength.prescription.workout!;
			const steps = w.blocks.flatMap((b) => b.steps);
			const restSec = steps.filter((s) => s.kind === 'rest').reduce((t, s) => t + (s.durationSec ?? 0), 0);
			const workSteps = steps.filter((s) => s.kind === 'work');
			// About four seconds a rep plus setup per set, so the estimate covers
			// everything the session asks for.
			const workSec = workSteps.reduce((t, s) => t + Math.round((s.reps ?? 0) * 4 + 10), 0);
			return { estimate: w.estimatedDurationMin ?? 0, restSec, workSec, reserved: strength.durationMin };
		};
		const beginner = estimate('beginner');
		const advanced = estimate('advanced');
		expect(beginner.estimate).toBeGreaterThanOrEqual(Math.round((beginner.restSec + beginner.workSec) / 60));
		expect(advanced.estimate).toBeGreaterThanOrEqual(Math.round((advanced.restSec + advanced.workSec) / 60));
		// More sets and longer rests take longer: the session is never shrunk to
		// fit a time budget.
		expect(advanced.estimate).toBeGreaterThan(beginner.estimate);
		// The time the plan reserves is the real length, so the schedule and the
		// length shown both count the rest.
		expect(beginner.reserved).toBe(beginner.estimate);
		expect(advanced.reserved).toBe(advanced.estimate);
	});

	it('prefers hill reps on hilly terrain', () => {
		const p = generatePlan({ ...base, baseline: { experience: 'intermediate', terrain: 'hilly' } });
		expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.type === 'hills')).toBe(true);
	});

	it('puts the sport on its day and keeps the running off that day', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4, 6],
			baseline: {
				experience: 'intermediate',
				crossTrainingSchedule: [{ activity: 'soccer', days: [6] }],
			},
		});
		const w1 = p.weeks[0]!.sessions;
		const sport = w1.find((s) => s.type === 'cross-train');
		expect(sport?.day).toBe(6);
		expect(sport?.title).toBe('Soccer');
		expect(w1.some((s) => s.day === 6 && s.modality === 'running')).toBe(false);
	});

	it('keeps the long run sane on a short week', () => {
		const p = generatePlan({
			profile: wholeFitness,
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			baseline: { experience: 'beginner', weeklyKm: 19.3 },
		});
		const long = p.weeks[0]!.sessions.find((s) => s.type === 'long')!;
		// The long run stays near a third of the week, not most of it.
		expect(long.prescription.targetDistanceKm!).toBeLessThan(9);
	});

	it('never puts a run and strength on the same day', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4, 6],
			baseline: { experience: 'intermediate', strengthDays: 2 },
		});
		for (const w of p.weeks) {
			const byDay = new Map<number, string[]>();
			for (const s of w.sessions) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s.modality]);
			for (const mods of byDay.values()) {
				expect(mods.includes('running') && mods.includes('strength')).toBe(false);
			}
		}
	});

	it('eases in with no hard session in the first week', () => {
		const p = generatePlan({ ...base, baseline: { experience: 'beginner' } });
		const hard = p.weeks[0]!.sessions.filter((s) =>
			['tempo', 'interval', 'hills', 'race-pace', 'threshold'].includes(s.type),
		);
		expect(hard.length).toBe(0);
	});

	it('swaps an easy run for cross-training when the profile and user allow it', () => {
		const p = generatePlan({
			profile: wholeFitness,
			availableDays: [1, 3, 5],
			startDate: '2026-12-01',
			baseline: { experience: 'beginner', crossTraining: ['bike'] },
		});
		expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.type === 'cross-train')).toBe(true);
	});

	it('names the added mobility and cross-training sessions, not just their type', () => {
		const p = generatePlan({
			profile: wholeFitness,
			availableDays: [1, 3, 5],
			startDate: '2026-12-01',
			baseline: {
				experience: 'beginner',
				crossTraining: ['bike'],
				flexibility: { current: 2, goal: 4 },
			},
		});
		const mobility = p.weeks.flatMap((w) => w.sessions).filter((s) => s.type === 'mobility');
		expect(mobility.length).toBeGreaterThan(0);
		// The bike points the anchor at the hips, so the badge names the area while
		// the session title stays the plain "Mobility".
		for (const s of mobility) {
			expect(s.title).toBe('Mobility');
			expect(s.prescription.focus).toBe('Hips and glutes');
		}
		const cross = p.weeks[0]!.sessions.find((s) => s.type === 'cross-train');
		expect(cross?.title).toBe('Bike');
	});

	it('pairs the mobility session with a day that already has a session', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 3, goal: 4 } },
		});
		const w1 = p.weeks[0]!;
		const mobility = w1.sessions.filter((s) => s.type === 'mobility');
		expect(mobility.length).toBe(1);
		const day = mobility[0]!.day;
		expect(w1.sessions.some((s) => s.day === day && s.type !== 'mobility')).toBe(true);
	});

	it('adds no mobility session when stretching is off', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 3, goal: 3 } },
		});
		expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.type === 'mobility')).toBe(false);
	});

	it('gives more mobility sessions when the flexibility goal is higher', () => {
		const growing = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 2, goal: 5 } },
		});
		const holding = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 3, goal: 4 } },
		});
		// The gap sets how often the runner stretches. More sessions do not make a
		// longer single session (the set ramp is per phase, not per session), so a
		// bigger gap earns more sessions rather than a longer one.
		const count = (p: typeof growing) =>
			p.weeks[0]!.sessions.filter((s) => s.type === 'mobility').length;
		expect(count(growing)).toBeGreaterThan(count(holding));
	});

	it('schedules mobility every day for the biggest flexibility gap', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 1, goal: 5 } },
		});
		const mobility = p.weeks[0]!.sessions.filter((s) => s.type === 'mobility');
		expect(mobility).toHaveLength(7);
		expect(new Set(mobility.map((s) => s.day)).size).toBe(7);
		// Six sessions anchor on the general routine and one swaps to a common
		// runner area, since the runner named no area to take the second slot. The
		// title is "Mobility" for all of them; the area lives in the focus badge.
		const general = mobility.filter((s) => s.prescription.focus === undefined);
		const swapped = mobility.filter((s) => s.prescription.focus === 'Hips and glutes');
		expect(general).toHaveLength(6);
		expect(swapped).toHaveLength(1);
	});

	it('keeps a small flexibility gap light', () => {
		const p = generatePlan({
			...base,
			availableDays: [0, 2, 4],
			baseline: { experience: 'intermediate', flexibility: { current: 4, goal: 5 } },
		});
		const mobility = p.weeks[0]!.sessions.filter((s) => s.type === 'mobility');
		expect(mobility).toHaveLength(1);
		expect(mobility[0]!.title).toBe('Mobility');
		expect(mobility[0]!.prescription.focus).toBeUndefined();
		// Two dynamic drills, then the two anchor holds and the roaming stretch,
		// each hold one row carrying the phase's set count.
		expect(
			mobility[0]!.prescription.workout!.blocks.flatMap((b) => b.steps),
		).toHaveLength(5);
	});

	it('aims the stretches at what the runner told us', () => {
		const mobilityFor = (baseline: Parameters<typeof generatePlan>[0]['baseline']) => {
			const p = generatePlan({ ...base, availableDays: [0, 2, 4], baseline });
			return p.weeks[0]!.sessions.filter((s) => s.type === 'mobility');
		};
		const holds = (sessions: ReturnType<typeof mobilityFor>) =>
			sessions.flatMap((s) =>
				s.prescription.workout!.blocks.flatMap((b) => b.steps.map((st) => st.label)),
			);
		const flex = { current: 1, goal: 5 };
		const plain = mobilityFor({ experience: 'intermediate', flexibility: flex });
		const knee = mobilityFor({ experience: 'intermediate', flexibility: flex, niggles: 'sore knee' });
		const hilly = mobilityFor({ experience: 'intermediate', flexibility: flex, terrain: 'hilly' });
		// The voted area anchors most of the week; one session swaps to the
		// runner-up area, which for a single vote is the next common runner area.
		// The title is "Mobility" throughout; the area is carried as the focus
		// badge, with the general routine carrying none.
		const anchored = (sessions: ReturnType<typeof mobilityFor>, area: string) =>
			sessions.filter((s) => (s.prescription.focus ?? 'Mobility and stretching') === area).length;
		expect(anchored(plain, 'Mobility and stretching')).toBe(6);
		expect(anchored(plain, 'Hips and glutes')).toBe(1);
		expect(anchored(knee, 'Hips and glutes')).toBe(6);
		expect(anchored(knee, 'Hamstrings and calves')).toBe(1);
		expect(anchored(hilly, 'Hamstrings and calves')).toBe(6);
		expect(anchored(hilly, 'Hips and glutes')).toBe(1);
		// The anchor holds themselves differ between the areas.
		expect(holds(knee)).not.toEqual(holds(plain));
		expect(holds(hilly)).not.toEqual(holds(plain));
		expect(holds(hilly)).not.toEqual(holds(knee));
	});
});

describe('generatePlan (model shaping)', () => {
	const base = {
		profile: marathon,
		availableDays: [0, 2, 4, 6],
		startDate: '2026-12-01',
		targetDate: '2027-05-01',
		baseline: { experience: 'intermediate' as const },
	};

	it('applies a model-chosen quality kind when the profile allows it', () => {
		// The first week eases in with no hard session, so shape week two.
		const p = generatePlan({ ...base, weekShapes: [undefined, { qualityKind: 'hills' }] });
		expect(p.weeks[1]!.sessions.some((s) => s.type === 'hills')).toBe(true);
	});

	it('ignores a quality kind the profile does not allow', () => {
		const p = generatePlan({
			profile: wholeFitness,
			availableDays: [1, 3, 5],
			startDate: '2026-12-01',
			baseline: { experience: 'beginner' },
			weekShapes: [{ qualityKind: 'interval' }],
		});
		expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.type === 'interval')).toBe(false);
	});

	it('keeps the engine plan when a week has no shape', () => {
		const withShape = generatePlan({ ...base, weekShapes: [undefined, { qualityKind: 'tempo' }] });
		const without = generatePlan(base);
		expect(withShape.weeks.length).toBe(without.weeks.length);
	});

	it('eases or holds a week when the model asks, without changing the shape', () => {
		const plain = generatePlan(base);
		const eased = generatePlan({ ...base, weekShapes: [undefined, { volumeIntent: 'ease' }] });
		const held = generatePlan({ ...base, weekShapes: [undefined, { volumeIntent: 'hold' }] });
		expect(eased.weeks[1]!.targetVolumeKm).toBeLessThan(plain.weeks[1]!.targetVolumeKm);
		expect(held.weeks[1]!.targetVolumeKm).toBeLessThanOrEqual(plain.weeks[1]!.targetVolumeKm);
		// The long run is still the longest training run in an eased week. The race
		// is the goal itself, not a training run, so it is left out.
		for (const w of eased.weeks) {
			const long = w.sessions.find((s) => s.type === 'long');
			if (!long) continue;
			for (const r of w.sessions.filter((s) => s.modality === 'running' && s.type !== 'race')) {
				expect(r.prescription.targetDistanceKm ?? 0).toBeLessThanOrEqual(
					long.prescription.targetDistanceKm! + 0.06,
				);
			}
		}
	});

	it('ignores a volume intent in the taper and in a recovery week', () => {
		const plain = generatePlan(base);
		const lastTaper = plain.weeks.map((w) => w.phase).lastIndexOf('taper');
		const last = plain.weeks.length - 1;
		const shapes: ({ volumeIntent: 'ease' } | undefined)[] = plain.weeks.map(() => undefined);
		shapes[lastTaper] = { volumeIntent: 'ease' };
		shapes[last] = { volumeIntent: 'ease' };
		const eased = generatePlan({ ...base, weekShapes: shapes });
		expect(eased.weeks[lastTaper]!.targetVolumeKm).toBe(plain.weeks[lastTaper]!.targetVolumeKm);
		expect(eased.weeks[lastTaper]!.phase).toBe('taper');
		// A recovery week is already easy, so the model cannot ease it further.
		expect(eased.weeks[last]!.targetVolumeKm).toBe(plain.weeks[last]!.targetVolumeKm);
		expect(eased.weeks[last]!.phase).toBe('recovery');
	});

	it('takes paces from an effective VDOT when no race time is given', () => {
		const withVdot = generatePlan({
			...base,
			baseline: { experience: 'intermediate', effectiveVdot: 50 },
		});
		const without = generatePlan({ ...base, baseline: { experience: 'intermediate' } });
		expect(withVdot.meta.vdot).toBe(50);
		expect(without.meta.vdot).toBeUndefined();
	});

	it('prefers a quality kind the runner rated well over one they rated poorly', () => {
		const week2Kind = (baseline: {
			experience: 'intermediate';
			likedTypes?: string[];
			dislikedTypes?: string[];
		}) => {
			const plan = generatePlan({ ...base, baseline });
			// The week's quality run, whichever day it lands on. Day order is no
			// longer a weekday order, so pick it out by type, not by being first.
			return plan.weeks[1]!.sessions.find(
				(s) => s.modality === 'running' && s.type !== 'easy' && s.type !== 'long',
			)?.type;
		};
		// By default the base week is a tempo session.
		expect(week2Kind({ experience: 'intermediate' })).toBe('tempo');
		// Rated tempo poorly and hills well, the week leans toward hills instead.
		expect(
			week2Kind({ experience: 'intermediate', dislikedTypes: ['tempo'], likedTypes: ['hills'] }),
		).toBe('hills');
	});
});

describe('generatePlan (strength and mobility shaping)', () => {
	// A flexibility gap of two, so the engine lays out two mobility sessions a
	// week and the model can lean that either way.
	const base = {
		profile: marathon,
		availableDays: [0, 2, 4, 6],
		startDate: '2026-12-01',
		targetDate: '2027-05-01',
		baseline: {
			experience: 'intermediate' as const,
			flexibility: { current: 1, goal: 3 },
		},
	};

	const strengthSets = (w: PlannedWeek) =>
		w.sessions.find((s) => s.modality === 'strength')!.prescription.blocks![0]!.sets.length;
	const mobilityCount = (w: PlannedWeek) =>
		w.sessions.filter((s) => s.modality === 'mobility').length;
	const runningNumbers = (w: PlannedWeek) =>
		w.sessions
			.filter((s) => s.modality === 'running')
			.map((s) => `${s.day}:${s.type}:${s.prescription.targetDistanceKm}`)
			.sort();

	it('leans the strength sets by the model intent, within a sane band', () => {
		const plain = generatePlan(base);
		const built = generatePlan({ ...base, weekShapes: [{ strengthIntent: 'build' }] });
		const eased = generatePlan({ ...base, weekShapes: [{ strengthIntent: 'ease' }] });
		expect(strengthSets(plain.weeks[0]!)).toBe(3);
		expect(strengthSets(built.weeks[0]!)).toBe(4);
		expect(strengthSets(eased.weeks[0]!)).toBe(2);
	});

	it('leans the mobility frequency by the model intent, inside the week', () => {
		const plain = generatePlan(base);
		const built = generatePlan({ ...base, weekShapes: [{ mobilityIntent: 'build' }] });
		const eased = generatePlan({ ...base, weekShapes: [{ mobilityIntent: 'ease' }] });
		expect(mobilityCount(plain.weeks[0]!)).toBe(2);
		expect(mobilityCount(built.weeks[0]!)).toBe(3);
		expect(mobilityCount(eased.weeks[0]!)).toBe(1);
	});

	it('never changes a running session when strength or mobility is shaped', () => {
		const plain = generatePlan(base);
		const shaped = generatePlan({
			...base,
			weekShapes: [{ strengthIntent: 'build', mobilityIntent: 'build' }],
		});
		expect(runningNumbers(shaped.weeks[0]!)).toEqual(runningNumbers(plain.weeks[0]!));
		expect(shaped.weeks[0]!.targetVolumeKm).toBe(plain.weeks[0]!.targetVolumeKm);
	});

	it('ignores a strength or mobility intent outside the closed set', () => {
		const plain = generatePlan(base);
		const shaped = generatePlan({
			...base,
			weekShapes: [{ strengthIntent: 'more' as never, mobilityIntent: 'x' as never }],
		});
		expect(strengthSets(shaped.weeks[0]!)).toBe(strengthSets(plain.weeks[0]!));
		expect(mobilityCount(shaped.weeks[0]!)).toBe(mobilityCount(plain.weeks[0]!));
	});
});

describe('progression (volume builds, sessions differentiate)', () => {
	const levels = ['beginner', 'intermediate', 'advanced'] as const;
	const slugs = ['marathon', 'half-marathon', '10k', '5k', 'whole-fitness'];
	const forLevel = (slug: string, experience: (typeof levels)[number]) =>
		generatePlan({
			profile: GOAL_PROFILES.find((g) => g.slug === slug)!,
			baseline: { experience },
			availableDays: [0, 2, 4, 6],
			// A Monday start, so week one is whole and its shape can be compared with
			// the weeks after it. A mid-week start leaves week one partial by design.
			startDate: '2026-11-30',
		});

	// The regression this protects: an easy run used to be capped at the long
	// run's length, so on a light week the two came out identical (a beginner 5K
	// showed an easy run and a long run both at the same 3.2 mi).
	it('always keeps an easy run strictly shorter than the long run', () => {
		for (const slug of slugs) {
			for (const experience of levels) {
				const p = forLevel(slug, experience);
				for (const w of p.weeks) {
					const long = w.sessions.find((s) => s.type === 'long');
					const easy = w.sessions.find((s) => s.type === 'easy');
					if (long && easy) {
						expect(easy.prescription.targetDistanceKm!).toBeLessThan(
							long.prescription.targetDistanceKm!,
						);
					}
				}
			}
		}
	});

	it('never lets another run be longer than the long run', () => {
		for (const slug of slugs) {
			const p = forLevel(slug, 'intermediate');
			for (const w of p.weeks) {
				const runs = w.sessions.filter((s) => s.modality === 'running');
				const long = runs.find((s) => s.type === 'long');
				if (!long) continue;
				for (const r of runs) {
					expect(r.prescription.targetDistanceKm ?? 0).toBeLessThanOrEqual(
						long.prescription.targetDistanceKm! + 0.05,
					);
				}
			}
		}
	});

	it('progresses the long run across the plan', () => {
		const p = forLevel('marathon', 'intermediate');
		const longs = p.weeks.map(
			(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
		);
		// The peak long run is clearly longer than the first week's.
		expect(Math.max(...longs)).toBeGreaterThan(longs[0]! * 1.15);
	});

	it('builds the long run without a step over the ~10 percent ceiling', () => {
		for (const slug of slugs) {
			const p = forLevel(slug, 'intermediate');
			const longs = p.weeks.map(
				(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
			);
			for (let i = 1; i < longs.length; i++) {
				// A recovery week carries no long run. Otherwise a drop is a deload or
				// the taper, and a jump up never beats the ceiling.
				if (longs[i] === 0 || longs[i - 1] === 0) continue;
				expect(longs[i]!).toBeLessThanOrEqual(longs[i - 1]! * 1.1 + 0.35);
			}
		}
	});

	it('keeps the same run days in the ease-in week as the week after', () => {
		const p = forLevel('marathon', 'intermediate');
		const runDays = (wk: (typeof p.weeks)[number]) =>
			wk.sessions.filter((s) => s.modality === 'running').length;
		expect(runDays(p.weeks[0]!)).toBe(runDays(p.weeks[1]!));
	});

	it('keeps the same running days every week, so the week does not jump shape', () => {
		const p = forLevel('marathon', 'intermediate');
		const shape = (wk: (typeof p.weeks)[number]) =>
			wk.sessions
				.filter((s) => s.modality === 'running')
				.map((s) => s.day)
				.join(',');
		const first = shape(p.weeks[0]!);
		for (const w of p.weeks) expect(shape(w)).toBe(first);
	});

	it('never lets a taper week be heavier than the peak', () => {
		for (const slug of slugs) {
			const p = forLevel(slug, 'intermediate');
			const peak = Math.max(...p.weeks.map((w) => w.targetVolumeKm));
			for (const w of p.weeks.filter((x) => x.phase === 'taper')) {
				expect(w.targetVolumeKm).toBeLessThanOrEqual(peak);
			}
		}
	});

	it('keeps the ease-in week out of the heaviest weeks', () => {
		const p = forLevel('marathon', 'intermediate');
		const build = p.weeks
			.filter((w) => !['taper', 'recovery'].includes(w.phase))
			.map((w) => w.targetVolumeKm);
		const peak = Math.max(...build);
		const week1 = p.weeks[0]!.targetVolumeKm;
		// Week one eases in, so it is never the heaviest week and sits well below
		// the peak. A later stepback week is allowed to be lighter still.
		expect(week1).toBeLessThan(peak);
		expect(week1).toBeLessThanOrEqual(peak * 0.85);
	});

	it('starts an advanced runner higher than a beginner, same plan', () => {
		const beginner = forLevel('marathon', 'beginner').weeks[0]!.targetVolumeKm;
		const advanced = forLevel('marathon', 'advanced').weeks[0]!.targetVolumeKm;
		expect(advanced).toBeGreaterThan(beginner);
	});

	const withBuild = (buildPreference: 'ease-in' | 'steady' | 'ambitious') =>
		generatePlan({
			profile: GOAL_PROFILES.find((g) => g.slug === 'marathon')!,
			baseline: { experience: 'intermediate', buildPreference },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-05-01',
		});

	it('opens lower and climbs further the bolder the build preference', () => {
		const ease = withBuild('ease-in');
		const steady = withBuild('steady');
		const bold = withBuild('ambitious');
		const peak = (p: typeof ease) => Math.max(...p.weeks.map((w) => w.targetVolumeKm));
		expect(ease.weeks[0]!.targetVolumeKm).toBeLessThan(bold.weeks[0]!.targetVolumeKm);
		expect(peak(ease)).toBeLessThan(peak(steady));
		expect(peak(steady)).toBeLessThan(peak(bold));
	});
});

describe('favorites', () => {
	const base = {
		profile: marathon,
		availableDays: [0, 2, 4, 6],
		startDate: '2026-12-01',
		targetDate: '2027-05-01',
	};
	const strengthMoves = (input: Parameters<typeof generatePlan>[0]) =>
		generatePlan(input)
			.weeks.flatMap((w) => w.sessions)
			.find((s) => s.modality === 'strength')!
			.prescription.blocks!.map((b) => b.machine);

	it('chooses a favorite machine when it fits the circuit', () => {
		// A 60-minute session holds every accessory pattern, so the favorite's pull
		// slot is present for the seeded pick to honor.
		const plain = strengthMoves({
			...base,
			baseline: { experience: 'intermediate', equipment: 'machines', sessionMinutes: 60 },
		});
		expect(plain).not.toContain('Bicep curl');
		const favored = strengthMoves({
			...base,
			baseline: { experience: 'intermediate', equipment: 'machines', sessionMinutes: 60 },
			favoriteMachines: ['Bicep curl'],
		});
		expect(favored).toContain('Bicep curl');
	});

	it('still builds when a favorite machine is not available', () => {
		const p = generatePlan({
			...base,
			baseline: { experience: 'intermediate', equipment: 'machines' },
			machines: ['Leg press'],
			favoriteMachines: ['Leg press', 'Not a real machine'],
		});
		const strength = p.weeks.flatMap((w) => w.sessions).find((s) => s.modality === 'strength')!;
		expect(p.weeks.length).toBeGreaterThan(0);
		expect(strength.prescription.blocks!.length).toBeGreaterThan(0);
		// The one favorite the runner has is used; the unknown name is ignored.
		expect(strength.prescription.blocks!.map((b) => b.machine)).toContain('Leg press');
	});

	it('ignores a favorite machine the runner does not have', () => {
		const moves = strengthMoves({
			...base,
			baseline: { experience: 'intermediate', equipment: 'bodyweight' },
			favoriteMachines: ['Leg press'],
		});
		expect(moves).not.toContain('Leg press');
		expect(moves.length).toBeGreaterThan(0);
	});

	it('names a favorite mobility workout over its own pick', () => {
		const firstMobility = (input: Parameters<typeof generatePlan>[0]) =>
			generatePlan(input)
				.weeks.flatMap((w) => w.sessions)
				.find((s) => s.type === 'mobility')!;
		const flexible = {
			...base,
			baseline: { experience: 'intermediate' as const, flexibility: { current: 2, goal: 4 } },
		};
		// The gap alone earns the composed routine around the general anchor, one
		// set per hold in the opening base week (17b).
		const composed = firstMobility(flexible);
		expect(composed.title).toBe('Mobility');
		expect(composed.durationMin).toBe(3);
		// A favorite mobility workout takes the first session of the week, so its
		// own length replaces the composed one even though the title matches.
		const favorite = firstMobility({ ...flexible, favoriteWorkouts: ['mobility-build-general'] });
		expect(favorite.title).toBe('Mobility');
		expect(favorite.durationMin).toBe(20);
	});

	it('keeps its own routine when the favorite does not fit the slot', () => {
		const title = generatePlan({
			...base,
			baseline: { experience: 'intermediate', flexibility: { current: 2, goal: 4 } },
			favoriteWorkouts: ['easy-run-30'],
		})
			.weeks.flatMap((w) => w.sessions)
			.find((s) => s.type === 'mobility')!.title;
		expect(title).toBe('Mobility');
	});

	it('builds a favorite strength workout when the runner has one', () => {
		const moves = strengthMoves({
			...base,
			baseline: { experience: 'intermediate', equipment: 'bodyweight' },
			favoriteWorkouts: ['runners-strength-40'],
		});
		expect(moves).toContain('Split squat');
		expect(moves).not.toContain('Leg press');
	});

	it('uses a favorite run workout for a session of the same type', () => {
		const longTitle = (input: Parameters<typeof generatePlan>[0]) =>
			generatePlan(input)
				.weeks.flatMap((w) => w.sessions)
				.find((s) => s.type === 'long')!.title;
		const fav = WORKOUT_LIBRARY.find((w) => w.id === 'long-run-90')!;
		expect(
			longTitle({
				...base,
				baseline: { experience: 'intermediate' },
				favoriteWorkouts: ['long-run-90'],
			}),
		).toBe(fav.title);
	});

	it('keeps its own run shape when the favorite does not match the type', () => {
		const longTitle = (input: Parameters<typeof generatePlan>[0]) =>
			generatePlan(input)
				.weeks.flatMap((w) => w.sessions)
				.find((s) => s.type === 'long')!.title;
		// An easy favorite does not match a long run, so the plan keeps its own.
		expect(
			longTitle({
				...base,
				baseline: { experience: 'intermediate' },
				favoriteWorkouts: ['easy-run-30'],
			}),
		).not.toBe(WORKOUT_LIBRARY.find((w) => w.id === 'easy-run-30')!.title);
	});
});

describe('week anchoring when the plan starts on a non-Monday', () => {
	// 2026-12-01 is a Tuesday. The runner trains Tuesday, Thursday and Saturday,
	// and asks the plan to start today.
	const tuesdayStart = '2026-12-01';
	const plan = generatePlan({
		profile: marathon,
		baseline: { experience: 'intermediate' },
		availableDays: [1, 3, 5],
		startDate: tuesdayStart,
		targetDate: '2027-05-01',
	});

	it('starts week one on the chosen start day and rolls in sevens', () => {
		expect(plan.weeks[0]!.startDate).toBe(tuesdayStart);
		plan.weeks.forEach((w, i) => {
			expect(w.startDate).toBe(addDays(tuesdayStart, i * 7));
			expect(w.endDate).toBe(addDays(w.startDate, 6));
		});
	});

	it('lands every session on the real weekday its day names', () => {
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				expect([1, 3, 5]).toContain(weekdayOf(addDays(w.startDate, s.day)));
			}
		}
	});

	it('keeps week one free of sessions before the chosen start date', () => {
		const w1 = plan.weeks[0]!;
		for (const s of w1.sessions) {
			expect(addDays(w1.startDate, s.day) >= tuesdayStart).toBe(true);
		}
	});

	it('puts the runner Tuesday training day on the actual Tuesday', () => {
		const w1 = plan.weeks[0]!;
		const tuesday = w1.sessions.find((s) => weekdayOf(addDays(w1.startDate, s.day)) === 1)!;
		expect(tuesday).toBeTruthy();
		expect(addDays(w1.startDate, tuesday.day)).toBe(tuesdayStart);
	});

	it('puts a session on the same date in the day view and the calendar', () => {
		const w1 = plan.weeks[0]!;
		// The calendar maps a session to weekStart + day. The day view selects a
		// date by its offset from the week start, which is the same number whatever
		// day the week begins on. This pins that agreement.
		const offsetFromWeekStart = (iso: string) =>
			((Math.round((isoToDate(iso).getTime() - isoToDate(w1.startDate).getTime()) / 86400000) % 7) +
				7) %
			7;
		for (const s of w1.sessions) {
			const calendarDate = addDays(w1.startDate, s.day);
			expect(offsetFromWeekStart(calendarDate)).toBe(s.day);
		}
	});

	it('keeps the race in the week that contains it, seven days from the start day', () => {
		const raceWeek = plan.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		const race = raceWeek.sessions.find((s) => s.type === 'race')!;
		// The race week rolls from the start day like every other, and the race
		// still lands on the target date.
		expect(raceWeek.startDate).toBe(addDays(tuesdayStart, (raceWeek.weekNumber - 1) * 7));
		expect(raceWeek.endDate).toBe(addDays(raceWeek.startDate, 6));
		expect(addDays(raceWeek.startDate, race.day)).toBe('2027-05-01');
	});

	it('leaves a Monday start unchanged', () => {
		const monday = generatePlan({
			profile: marathon,
			baseline: { experience: 'intermediate' },
			availableDays: [1, 3, 5],
			startDate: '2026-11-30',
			targetDate: '2027-05-01',
		});
		expect(monday.weeks[0]!.startDate).toBe('2026-11-30');
		// Week one is whole, so its Tuesday session is still there.
		expect(monday.weeks[0]!.sessions.some((s) => s.day === 1)).toBe(true);
	});
});

describe('first week starts at the start date and eases in', () => {
	// Every weekday as a start, so a session can never land on a day before the
	// runner begins, whatever day the plan opens on.
	it('never dates a session before the plan start, in any week', () => {
		const starts = [
			'2026-11-30',
			'2026-12-01',
			'2026-12-02',
			'2026-12-03',
			'2026-12-04',
			'2026-12-05',
			'2026-12-06',
		];
		for (const startDate of starts) {
			const p = generatePlan({
				profile: marathon,
				baseline: { experience: 'intermediate' },
				availableDays: [0, 2, 4, 6],
				startDate,
				targetDate: '2027-05-01',
			});
			for (const w of p.weeks) {
				for (const s of w.sessions) {
					const date = addDays(w.startDate, s.day);
					expect(
						date >= startDate,
						`week ${w.weekNumber} ${s.type} on ${date} is before the start ${startDate}`,
					).toBe(true);
				}
			}
		}
	});

	it('holds the long run out of an ease-in first week and lands it in week two', () => {
		const build = (buildPreference: 'ease-in' | 'steady') =>
			generatePlan({
				profile: marathon,
				baseline: { experience: 'intermediate', buildPreference },
				availableDays: [0, 2, 4, 6],
				startDate: '2026-11-30',
				targetDate: '2027-05-01',
			});
		// Ease-in: no long run in week one, the first long run in week two.
		const ease = build('ease-in');
		expect(ease.weeks[0]!.sessions.some((s) => s.type === 'long')).toBe(false);
		expect(ease.weeks[1]!.sessions.some((s) => s.type === 'long')).toBe(true);
		// Without ease-in the first week keeps its long run, as before.
		const steady = build('steady');
		expect(steady.weeks[0]!.sessions.some((s) => s.type === 'long')).toBe(true);
	});

	it('never shares an ease-in first-week day between strength and the easy-run fallback', () => {
		// availableDays [0, 4] with two strength days: ease-in week one has no long
		// run, and the released long-run day takes the easy run, so strength must
		// not also land on it.
		const p = generatePlan({
			profile: marathon,
			baseline: { experience: 'beginner', weeklyKm: 30, strengthDays: 2, buildPreference: 'ease-in' },
			availableDays: [0, 4],
			startDate: '2026-11-30',
			targetDate: '2027-05-01',
		});
		const w1 = p.weeks[0]!;
		for (const day of [0, 4]) {
			const modalities = w1.sessions.filter((s) => s.day === day).map((s) => s.modality);
			expect(
				modalities.includes('strength') && modalities.includes('running'),
				`day ${day} carries ${modalities.join(', ')}`,
			).toBe(false);
		}
	});
});

describe('ramp shape (step pattern with stepbacks)', () => {
	// A half-marathon beginner easing in. The ramp should build for about three
	// weeks and then take a lighter one, in base as well as build, rather than
	// climbing in a straight line.
	const plan = generatePlan({
		profile: GOAL_PROFILES.find((p) => p.slug === 'half-marathon')!,
		baseline: { experience: 'beginner', weeklyKm: 30, buildPreference: 'ease-in' },
		availableDays: [0, 2, 4, 6],
		startDate: '2026-11-30',
		targetDate: '2027-04-25',
	});

	it('takes a stepback week inside the base phase', () => {
		const base = plan.weeks.filter((w) => w.phase === 'base');
		expect(base.length).toBeGreaterThanOrEqual(4);
		const droppedToLighter = base.some(
			(w, i) => i > 0 && w.targetVolumeKm < base[i - 1]!.targetVolumeKm,
		);
		expect(droppedToLighter).toBe(true);
	});

	it('still holds the roughly ten percent weekly ceiling on the long run', () => {
		for (let i = 1; i < plan.weeks.length; i++) {
			const prev = plan.weeks[i - 1]!;
			const cur = plan.weeks[i]!;
			if (prev.phase === 'taper' || cur.phase === 'recovery') continue;
			const prevLong = prev.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm;
			const curLong = cur.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm;
			if (prevLong != null && curLong != null) {
				expect(curLong).toBeLessThanOrEqual(prevLong * 1.1 + 0.35);
			}
		}
	});
});

describe('race taper per distance', () => {
	const weeksFor = (slug: string) =>
		generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === slug)!,
			baseline: { recentTimes: { '5k': '22:00' }, experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-04-01',
		}).weeks;

	it.each(['5k', '10k', 'half-marathon', 'marathon'])(
		'tapers %s into the race and keeps a sharp session',
		(slug) => {
			const weeks = weeksFor(slug);
			const taper = weeks.filter((w) => w.phase === 'taper');
			// The evidence floor: a race goal gets at least a two-week taper.
			expect(taper.length).toBeGreaterThanOrEqual(2);
			// Volume falls off the peak by the race.
			const peak = Math.max(
				...weeks.filter((w) => w.phase !== 'taper').map((w) => w.targetVolumeKm),
			);
			expect(taper[taper.length - 1]!.targetVolumeKm).toBeLessThan(peak);
			// Intensity is held: the taper still runs a quality session.
			const quality = taper
				.flatMap((w) => w.sessions)
				.some((s) =>
					['tempo', 'interval', 'hills', 'race-pace', 'threshold', 'strides', 'fartlek'].includes(
						s.type,
					),
				);
			expect(quality).toBe(true);
		},
	);
});

describe('race date coverage and the race session', () => {
	const iso = (s: string) => new Date(`${s}T00:00:00Z`);
	const addDays = (s: string, n: number) => {
		const d = iso(s);
		d.setUTCDate(d.getUTCDate() + n);
		return d.toISOString().slice(0, 10);
	};

	it('extends the final week to cover the race date', () => {
		// A Tuesday start with a Thursday race: rounding whole weeks used to leave
		// the last week ending four days short of the race.
		const p = generatePlan({
			profile: marathon,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-04-01',
		});
		const last = p.weeks[p.weeks.length - 1]!;
		expect(last.endDate >= '2027-04-01').toBe(true);
		// Every week is a seven-day span that rolls from the start day.
		for (const w of p.weeks) expect(w.endDate).toBe(addDays(w.startDate, 6));
	});

	it('places one race session on the race date', () => {
		const p = generatePlan({
			profile: marathon,
			baseline: { recentTimes: { '5k': '22:00' }, experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-04-01',
		});
		const races = p.weeks.flatMap((w) => w.sessions).filter((s) => s.type === 'race');
		expect(races).toHaveLength(1);
		const week = p.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		expect(addDays(week.startDate, races[0]!.day)).toBe('2027-04-01');
		// The race is the goal distance and carries a full workout.
		expect(races[0]!.prescription.targetDistanceKm).toBeCloseTo(42.2, 1);
		expect(
			races[0]!.prescription.workout!.blocks.flatMap((b) => b.steps).length,
		).toBeGreaterThan(0);
	});

	it('never counts the race in the week training volume', () => {
		const p = generatePlan({
			profile: marathon,
			baseline: { recentTimes: { '5k': '22:00' }, experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-04-01',
		});
		const week = p.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		const training = week.sessions
			.filter((s) => s.modality === 'running' && s.type !== 'race')
			.reduce((sum, s) => sum + (s.prescription.targetDistanceKm ?? 0), 0);
		expect(week.targetVolumeKm).toBeCloseTo(Math.round(training * 10) / 10, 1);
	});

	it('does not leave an empty first week on a late-week start', () => {
		// A Sunday start: week one runs from the Sunday, so the runner's early-week
		// days land at the end of that first week rather than before it.
		const p = generatePlan({
			profile: marathon,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4],
			startDate: '2026-12-06',
			targetDate: '2027-05-01',
		});
		expect(p.weeks[0]!.sessions.length).toBeGreaterThan(0);
		for (const s of p.weeks[0]!.sessions) {
			expect(addDays(p.weeks[0]!.startDate, s.day) >= '2026-12-06').toBe(true);
		}
		// The grid still reaches the race date.
		expect(p.weeks[p.weeks.length - 1]!.endDate >= '2027-05-01').toBe(true);
	});

	it('warns instead of silently stretching a race under four weeks out', () => {
		const p = generatePlan({
			profile: marathon,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4],
			startDate: '2026-12-01',
			targetDate: '2026-12-10',
		});
		expect(p.meta.totalWeeks).toBe(4 + marathon.recoveryWeeks);
		// The race is under four weeks away, and no marathon long run can be built
		// in that time, so the plan says both rather than stretching in silence.
		expect(p.meta.warnings?.some((w) => w.includes('under four weeks'))).toBe(true);
		expect(p.meta.warnings?.some((w) => w.includes('close the gap'))).toBe(true);
		// The easy weeks after the race depend on the goal, so the warning must not
		// claim a total. The old text said the plan runs for four, which the real
		// weeks do not match.
		expect(p.meta.warnings?.every((w) => !w.includes('runs for four'))).toBe(true);
	});
});

describe('taper volume', () => {
	it('still tapers when the rule does not step volume down', () => {
		// A taper rule with a zero or positive step is not a taper. The engine
		// falls back to a default reduction rather than holding at the peak.
		const marathonProfile = GOAL_PROFILES.find((g) => g.slug === 'marathon')!;
		const withZeroStep = {
			...marathonProfile,
			progressionRules: marathonProfile.progressionRules.map((r) =>
				r.phase === 'taper' ? { ...r, volumeStep: 0 } : r,
			),
		};
		const p = generatePlan({
			profile: withZeroStep,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-01',
			targetDate: '2027-04-01',
		});
		const taper = p.weeks.filter((w) => w.phase === 'taper');
		expect(taper.length).toBeGreaterThanOrEqual(2);
		const peak = Math.max(
			...p.weeks.filter((w) => w.phase !== 'taper').map((w) => w.targetVolumeKm),
		);
		for (let i = 0; i < taper.length; i++) {
			expect(taper[i]!.targetVolumeKm).toBeLessThan(peak);
			if (i > 0) {
				expect(taper[i]!.targetVolumeKm).toBeLessThanOrEqual(taper[i - 1]!.targetVolumeKm);
			}
		}
	});
});

describe('a profile with no progression rules', () => {
	// The regression this protects: an empty rules array used to return every
	// week as base, so the plan had no taper and the race landed in a base week.
	const noRules = { ...marathon, progressionRules: [] };
	const p = generatePlan({
		profile: noRules,
		baseline: { experience: 'intermediate' },
		availableDays: [0, 2, 4, 6],
		startDate: '2026-11-30',
		targetDate: '2027-04-01',
	});

	it('still builds base, build, peak and taper', () => {
		const phases = new Set(p.weeks.map((w) => w.phase));
		expect(phases.has('base')).toBe(true);
		expect(phases.has('build')).toBe(true);
		expect(phases.has('peak')).toBe(true);
		expect(phases.has('taper')).toBe(true);
	});

	it('lands the race in a taper week, not a base one', () => {
		const raceWeek = p.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		expect(raceWeek.phase).toBe('taper');
	});

	it('tapers the volume down from the peak', () => {
		const peak = Math.max(
			...p.weeks
				.filter((w) => w.phase !== 'taper' && w.phase !== 'recovery')
				.map((w) => w.targetVolumeKm),
		);
		const taper = p.weeks.filter((w) => w.phase === 'taper');
		expect(taper.length).toBeGreaterThanOrEqual(1);
		expect(taper[taper.length - 1]!.targetVolumeKm).toBeLessThan(peak);
	});
});

describe('race-relative long run and post-race recovery', () => {
	const half = GOAL_PROFILES.find((g) => g.slug === 'half-marathon')!;
	// The half profile's long-run goal: the fraction of the race distance, inside
	// the profile's own cap. Read from the profile so a profile change (the half
	// long run now builds to the race distance) does not silently break these.
	const halfPeak = Math.min(
		(half.longRun?.peakFractionOfRace ?? 0) * 21.0975,
		half.longRun?.maxKm ?? 0,
	);

	it('builds the long run to the goal when a catch-up fits the runway', () => {
		// The regression this protects: a beginner at 12.9 km a week (8 miles) used
		// to get a 19-week half plan whose longest run never passed 6.3 km (3.9 mi),
		// and warned it fell short of the goal. The catch-up ramp now carries the
		// long run to the goal's own peak in the weeks available, so the plan no
		// longer ships a long run well under what a half marathon wants.
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'beginner', weeklyKm: 12.9, buildPreference: 'ease-in' },
			availableDays: [2, 4, 6],
			startDate: '2026-11-23',
			targetDate: '2027-04-04',
		});
		const longs = p.weeks.map(
			(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
		);
		const peak = Math.max(...longs);
		// The goal peak: the fraction of the half marathon distance, inside the cap.
		expect(peak).toBeCloseTo(halfPeak, 0);
		// Reaching the goal means no "close the gap" warning.
		expect((p.meta.warnings ?? []).some((w) => w.includes('close the gap'))).toBe(false);
		// The plan used the catch-up ramp, not the gentle one.
		expect(p.meta.catchUp).toBe(true);
		// The peak lands in the peak phase, not halfway through the plan.
		expect(p.weeks[longs.indexOf(peak)]!.phase).toBe('peak');
	});

	it('reaches the goal peak for a very low start within the runway', () => {
		// The reported case: a half-marathon beginner at 6.4 km a week, easing in on
		// a Friday, whose long run used to peak at 7.7 km (about 41 percent of the
		// goal) and warn. The catch-up carries it to the goal peak inside the
		// runway, and no week rises past the catch-up ceiling.
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'beginner', weeklyKm: 6.4, buildPreference: 'ease-in' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-11-27',
			targetDate: '2027-04-04',
		});
		expect(p.meta.catchUp).toBe(true);
		const longs = p.weeks.map(
			(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
		);
		expect(Math.max(...longs)).toBeGreaterThanOrEqual(halfPeak - 0.5);
		expect((p.meta.warnings ?? []).some((w) => w.includes('close the gap'))).toBe(false);
		const vols = p.weeks.filter((w) => w.phase !== 'recovery').map((w) => w.targetVolumeKm);
		for (let i = 2; i < vols.length; i++) {
			const prev = vols[i - 1]!;
			const prev2 = vols[i - 2]!;
			const ref = prev < prev2 ? prev2 : prev;
			const ceiling = prev < prev2 ? Math.pow(1.2, 2) : 1.2;
			expect(vols[i]!).toBeLessThanOrEqual(ref * ceiling + 0.35);
		}
	});

	it('keeps a steady ramp for a runner already at the goal volume', () => {
		// 30 km a week is already a half-marathon training volume, so the gentle
		// ramp reaches the goal peak on its own: no catch-up, no push.
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'beginner', weeklyKm: 30, buildPreference: 'ease-in' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-11-27',
			targetDate: '2027-04-04',
		});
		expect(p.meta.catchUp).toBeUndefined();
		const longs = p.weeks.map(
			(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
		);
		expect(Math.max(...longs)).toBeCloseTo(halfPeak, 0);
		// Kept gentle: every full build week holds the normal ceiling, a stepback
		// week measured over two. Week one is the short ease-in week, exempt.
		const vols = p.weeks
			.filter((w) => w.phase === 'base' || w.phase === 'build' || w.phase === 'peak')
			.map((w) => w.targetVolumeKm);
		for (let i = 2; i < vols.length; i++) {
			const prev = vols[i - 1]!;
			const prev2 = vols[i - 2]!;
			const ref = prev < prev2 ? prev2 : prev;
			const ceiling = prev < prev2 ? 1.3 : 1.1;
			expect(vols[i]!).toBeLessThanOrEqual(ref * ceiling + 0.5);
		}
	});

	it("adds the goal's easy weeks after race day", () => {
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-11-30',
			targetDate: '2027-04-04',
		});
		const raceWeek = p.weeks.findIndex((w) => w.sessions.some((s) => s.type === 'race'));
		const after = p.weeks.slice(raceWeek + 1);
		expect(after).toHaveLength(half.recoveryWeeks);
		const peakVol = Math.max(...p.weeks.slice(0, raceWeek + 1).map((w) => w.targetVolumeKm));
		for (const w of after) {
			expect(w.phase).toBe('recovery');
			// Easy running, mobility, and the window's recovery strength: no long
			// run and no hard strength (research/wave-11/race-recovery.md).
			expect(
				w.sessions.every(
					(s) =>
						s.type === 'easy' ||
						s.type === 'mobility' ||
						(s.modality === 'strength' && s.prescription.intensity === 'easy'),
				),
			).toBe(true);
			expect(w.targetVolumeKm).toBeLessThan(peakVol);
		}
	});

	it('keeps the recovery week easy, with the run-free window the only days off', () => {
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'intermediate' },
			availableDays: [0, 4],
			startDate: '2026-11-30',
			targetDate: '2027-04-01',
		});
		const noRunDays = half.raceRecovery!.noRunDays;
		const raceWeekIdx = p.weeks.findIndex((w) => w.sessions.some((s) => s.type === 'race'));
		const race = p.weeks[raceWeekIdx]!.sessions.find((s) => s.type === 'race')!;
		const raceAbs = raceWeekIdx * 7 + race.day;
		const recovery = p.weeks.slice(raceWeekIdx + 1);
		expect(recovery.length).toBe(half.recoveryWeeks);
		for (const w of recovery) {
			const wi = w.weekNumber - 1;
			// No long run, and every available day outside the run-free window
			// still carries an easy run rather than going idle.
			expect(w.sessions.some((s) => s.type === 'long')).toBe(false);
			for (const d of [0, 4]) {
				const daysAfter = wi * 7 + d - raceAbs;
				const carries = w.sessions.some((s) => s.modality === 'running' && s.day === d);
				if (daysAfter > noRunDays) {
					expect(carries, `day ${d} of week ${w.weekNumber}`).toBe(true);
				} else {
					expect(carries, `day ${d} of week ${w.weekNumber}`).toBe(false);
				}
			}
		}
	});

	it('warns when the base cannot reach the goal in the weeks available', () => {
		const p = generatePlan({
			profile: half,
			baseline: { experience: 'beginner', weeklyKm: 8 },
			availableDays: [2, 4, 6],
			startDate: '2026-11-23',
			targetDate: '2026-12-21',
		});
		expect(p.meta.warnings?.some((w) => w.includes('close the gap'))).toBe(true);
	});

	it('never lets the long run pass the goal peak, even on a huge week', () => {
		// The goal's own ceiling, not the week's size, decides the longest run.
		for (const profile of GOAL_PROFILES) {
			const p = generatePlan({
				profile,
				baseline: { experience: 'advanced', weeklyKm: 120 },
				availableDays: [0, 1, 2, 3, 4, 5, 6],
				startDate: '2026-11-30',
			});
			const longs = p.weeks.map(
				(w) => w.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
			);
			expect(Math.max(...longs)).toBeLessThanOrEqual(profile.longRun.maxKm);
		}
	});
});

describe('post-race recovery scales with race distance', () => {
	const HARD = ['tempo', 'interval', 'hills', 'race-pace', 'threshold'];
	const SLUGS = ['marathon', 'half-marathon', '10k', '5k'];
	/** The lower-body patterns a strength circuit holds when it is leg work. */
	const LOWER_PATTERNS = new Set(['squat', 'hinge', 'knee-flexion', 'knee-extension', 'calf']);
	const hasLowerBody = (s: PlannedSession) =>
		(s.prescription.blocks ?? []).some((b) =>
			LOWER_PATTERNS.has(findMove(b.machine)?.pattern ?? ''),
		);
	const racePlan = (slug: string, targetDate: string, availableDays: number[] = [0, 1, 2, 3, 4, 5]) =>
		generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === slug)!,
			baseline: { experience: 'intermediate' },
			availableDays,
			startDate: '2026-11-30',
			targetDate,
		});
	const raceWeekOf = (plan: ReturnType<typeof generatePlan>) => {
		const week = plan.weeks.find((w) => w.sessions.some((s) => s.type === 'race'))!;
		const race = week.sessions.find((s) => s.type === 'race')!;
		return { week, race, raceDate: addDays(week.startDate, race.day) };
	};
	/** Every session in the plan with its real ISO date. */
	const dated = (plan: ReturnType<typeof generatePlan>) =>
		plan.weeks.flatMap((w) => w.sessions.map((s) => ({ s, date: addDays(w.startDate, s.day) })));
	/** Whole days from the race date to a session's date. */
	const daysAfter = (raceDate: string, date: string) =>
		Math.round((isoToDate(date).getTime() - isoToDate(raceDate).getTime()) / 86_400_000);
	const windowOf = (slug: string) => GOAL_PROFILES.find((p) => p.slug === slug)!.raceRecovery!;

	it.each(SLUGS)('keeps the %s window run-free, then returns with an easy run', (slug) => {
		// A Monday race, so the window opens in the race week's own tail.
		const { noRunDays } = windowOf(slug);
		const plan = racePlan(slug, '2027-04-12');
		const { raceDate } = raceWeekOf(plan);
		const all = dated(plan);
		for (let k = 1; k <= noRunDays; k++) {
			const runs = all.filter(
				(x) => x.date === addDays(raceDate, k) && x.s.modality === 'running' && x.s.type !== 'race',
			);
			expect(runs, `${slug}: a run ${k} day(s) after the race`).toEqual([]);
		}
		// The first run back is easy, never a quality session.
		const back = all.filter(
			(x) => x.date === addDays(raceDate, noRunDays + 1) && x.s.modality === 'running',
		);
		expect(back.length, `${slug}: a run the day the window closes`).toBeGreaterThan(0);
		for (const x of back) expect(x.s.type, `${slug}: first run back`).toBe('easy');
	});

	it.each(SLUGS)(
		'carries the %s window into the week after a race on the last day',
		(slug) => {
			// A Sunday race leaves no tail in its own week, so the run-free days
			// open the next week instead.
			const { noRunDays } = windowOf(slug);
			const plan = racePlan(slug, '2027-04-11', [0, 1, 2, 3, 4, 5, 6]);
			const { raceDate } = raceWeekOf(plan);
			const all = dated(plan);
			const runsToDate = all.filter(
				(x) => x.s.modality === 'running' && x.s.type !== 'race' && x.date > raceDate,
			);
			for (const x of runsToDate) {
				expect(
					daysAfter(raceDate, x.date),
					`${slug}: a run ${daysAfter(raceDate, x.date)} day(s) after the race`,
				).toBeGreaterThan(noRunDays);
			}
		},
	);

	it.each(SLUGS)('keeps quality and the long run out of the %s tail', (slug) => {
		const plan = racePlan(slug, '2027-04-12');
		const { raceDate } = raceWeekOf(plan);
		const after = dated(plan).filter((x) => x.date > raceDate);
		expect(after.some((x) => HARD.includes(x.s.type))).toBe(false);
		expect(after.some((x) => x.s.type === 'long')).toBe(false);
	});

	it.each(SLUGS)(
		'puts recovery strength in the %s window, upper-body only in its no-lower-body days',
		(slug) => {
			const { noRunDays, noLowerBodyStrengthDays } = windowOf(slug);
			const plan = racePlan(slug, '2027-04-12');
			const { raceDate } = raceWeekOf(plan);
			const all = dated(plan);
			const inWindow = all.filter((x) => {
				const k = daysAfter(raceDate, x.date);
				return k > 0 && k <= noRunDays;
			});
			const strength = inWindow.filter((x) => x.s.modality === 'strength');
			expect(strength.length, `${slug}: recovery strength in the window`).toBeGreaterThan(0);
			for (const x of strength) {
				expect(x.s.prescription.intensity, `${slug}: window strength is recovery`).toBe('easy');
				const k = daysAfter(raceDate, x.date);
				if (k <= noLowerBodyStrengthDays) {
					expect(
						hasLowerBody(x.s),
						`${slug}: lower-body strength ${k} day(s) after the race`,
					).toBe(false);
				}
			}
			// No hard strength is left anywhere in the tail.
			for (const x of all.filter((x) => x.s.modality === 'strength' && x.date > raceDate)) {
				expect(x.s.prescription.intensity, `${slug}: hard strength after the race`).toBe('easy');
			}
		},
	);

	it('scales the run-free window with race distance', () => {
		// The owner's spec: two days plus a strength or stretch day for the short
		// races, a full week for the half, about two weeks for the marathon.
		expect(windowOf('5k')).toEqual({ noRunDays: 3, noLowerBodyStrengthDays: 2 });
		expect(windowOf('10k')).toEqual({ noRunDays: 3, noLowerBodyStrengthDays: 2 });
		expect(windowOf('half-marathon')).toEqual({ noRunDays: 7, noLowerBodyStrengthDays: 4 });
		expect(windowOf('marathon')).toEqual({ noRunDays: 14, noLowerBodyStrengthDays: 4 });
	});
});

describe("plan engine uses the runner's schedule", () => {
	const windows = [
		{ day: 2, start: '06:00', end: '07:30' },
		{ day: 4, start: '18:00', end: '19:00' },
	];
	const minutes = (hhmm: string) => {
		const [h, m] = hhmm.split(':').map(Number);
		return (h ?? 0) * 60 + (m ?? 0);
	};
	const input = {
		profile: wholeFitness,
		baseline: { experience: 'beginner' as const, weeklyKm: 25 },
		availableDays: [0, 2, 4],
		// A Monday start, so a session's day offset is the weekday it lands on.
		startDate: '2026-11-30',
	};

	it('gives no session a time, and changes nothing, without a schedule', () => {
		const plain = generatePlan(input);
		const explicit = generatePlan({ ...input, schedule: undefined });
		expect(JSON.stringify(plain)).toBe(JSON.stringify(explicit));
		for (const s of plain.weeks.flatMap((w) => w.sessions)) {
			expect(s.prescription.timeStart).toBeUndefined();
		}
	});

	it('sets a start time inside a window that can hold the session', () => {
		const plan = generatePlan({ ...input, schedule: windows });
		const placed = plan.weeks
			.flatMap((w) => w.sessions)
			.filter((s) => s.prescription.timeStart);
		expect(placed.length).toBeGreaterThan(0);
		for (const w of plan.weeks) {
			for (const s of w.sessions) {
				const time = s.prescription.timeStart;
				if (!time) continue;
				// The session stands on a day that has a window, and fits inside it.
				const weekday = weekdayOf(addDays(w.startDate, s.day));
				const onDay = windows.filter((x) => x.day === weekday);
				expect(onDay.length).toBeGreaterThan(0);
				const start = minutes(time);
				expect(
					onDay.some((x) => start >= minutes(x.start) && start + s.durationMin <= minutes(x.end)),
				).toBe(true);
			}
		}
	});

	it('warns plainly when the windows cannot fit the week, and keeps the session', () => {
		const plan = generatePlan({
			...input,
			// Windows too short to hold any real run (the shortest is 15 minutes),
			// so the sessions stay planned without a set time.
			schedule: [
				{ day: 2, start: '06:00', end: '06:20' },
				{ day: 4, start: '18:00', end: '18:20' },
			],
		});
		const warnings = plan.meta.warnings ?? [];
		const note = warnings.find((w) => w.includes('cannot fit it in'));
		expect(note).toBeTruthy();
		expect(note).toContain('Friday');
		// One note per session, not one for every week of the plan.
		expect(warnings.filter((w) => w.includes('long run')).length).toBe(1);
		// The long run is still planned, just without a set time.
		const long = plan.weeks[0]!.sessions.find((s) => s.type === 'long')!;
		expect(long).toBeTruthy();
		expect(long.prescription.timeStart).toBeUndefined();
	});
});

describe('week structure (research/wave-6)', () => {
	const HARD = ['tempo', 'interval', 'hills', 'race-pace', 'threshold', 'strides', 'fartlek'];
	const plan = (
		slug: string,
		baseline: Parameters<typeof generatePlan>[0]['baseline'],
		days: number[],
	) =>
		generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === slug)!,
			baseline,
			availableDays: days,
			startDate: '2026-11-30',
			targetDate: '2027-05-02',
		});
	/** A calendar day with no run, no strength and no sport is a true rest day. */
	const restDays = (w: PlannedWeek) =>
		[0, 1, 2, 3, 4, 5, 6].filter(
			(d) => !w.sessions.some((s) => s.day === d && s.modality !== 'mobility'),
		);

	it('never schedules a zero-rest week, even when every day is offered', () => {
		for (const slug of ['marathon', 'half-marathon', '5k']) {
			const p = plan(slug, { experience: 'intermediate' }, [0, 1, 2, 3, 4, 5, 6]);
			for (const w of p.weeks) expect(restDays(w).length).toBeGreaterThanOrEqual(1);
		}
	});

	it('gives a beginner at least two rest days a week', () => {
		const p = plan('half-marathon', { experience: 'beginner' }, [0, 1, 2, 3, 4, 5, 6]);
		for (const w of p.weeks) expect(restDays(w).length).toBeGreaterThanOrEqual(2);
	});

	it('keeps a beginner to at most one hard session a week', () => {
		const p = plan('5k', { experience: 'beginner' }, [0, 1, 2, 3, 4, 5, 6]);
		for (const w of p.weeks) {
			expect(w.sessions.filter((s) => HARD.includes(s.type)).length).toBeLessThanOrEqual(1);
		}
	});

	it('separates two hard sessions by at least two easy days, off the long run', () => {
		const p = plan('marathon', { experience: 'intermediate' }, [0, 1, 2, 4, 5, 6]);
		let sawTwo = false;
		for (const w of p.weeks.filter((x) => x.phase !== 'recovery')) {
			const hard = w.sessions
				.filter((s) => HARD.includes(s.type))
				.map((s) => s.day)
				.sort((a, b) => a - b);
			const long = w.sessions.find((s) => s.type === 'long');
			for (let i = 1; i < hard.length; i++) {
				// Two whole days between hard sessions, so at least two easy days
				// unless another session takes one of them.
				expect(hard[i]! - hard[i - 1]!).toBeGreaterThanOrEqual(3);
				sawTwo = true;
			}
			if (long) expect(hard).not.toContain(long.day);
		}
		expect(sawTwo).toBe(true);
	});

	it('keeps the day after the long run off the hard work', () => {
		const p = plan('marathon', { experience: 'intermediate' }, [0, 2, 4, 5, 6]);
		for (const w of p.weeks.filter((x) => x.phase !== 'recovery')) {
			const long = w.sessions.find((s) => s.type === 'long');
			if (!long) continue;
			// The day after the long run, whether it sits on Sunday (Monday) or
			// Saturday (Sunday).
			const after = (long.day + 1) % 7;
			for (const s of w.sessions.filter((x) => x.day === after)) {
				expect(HARD.includes(s.type)).toBe(false);
			}
		}
	});

	it('rotates the long run across the offered days, never off them, a week apart', () => {
		// All seven days offered: the anchor walks one calendar day at a time
		// across the week, so the long run does not land on the same weekday every
		// week, and it never lands on a day the runner did not offer.
		const p = plan('marathon', { experience: 'intermediate' }, [0, 1, 2, 3, 4, 5, 6]);
		const longDays = p.weeks.map((w) => w.sessions.find((s) => s.type === 'long')?.day);
		const present = longDays.filter((d): d is number => d !== undefined);
		expect(present.length).toBeGreaterThan(6);
		for (const d of present) {
			expect(d).toBeGreaterThanOrEqual(0);
			expect(d).toBeLessThanOrEqual(6);
		}
		// Several weekdays appear, so the anchor is not pinned to one day.
		expect(new Set(present).size).toBeGreaterThanOrEqual(3);
		// Consecutive long runs stay roughly a week apart: six, seven or eight days.
		for (let i = 1; i < longDays.length; i++) {
			const prev = longDays[i - 1];
			const cur = longDays[i];
			if (prev === undefined || cur === undefined) continue;
			const gap = 7 + cur - prev;
			expect(gap).toBeGreaterThanOrEqual(6);
			expect(gap).toBeLessThanOrEqual(8);
		}
	});

	it('holds the long run when the runner offers no adjacent days', () => {
		// Mon/Wed/Fri/Sun: no two offered days are calendar-adjacent, so any move
		// would open a five or nine day gap. The anchor holds on the canonical day.
		const p = plan('marathon', { experience: 'intermediate' }, [0, 2, 4, 6]);
		const longDays = p.weeks
			.filter((w) => w.phase !== 'recovery')
			.map((w) => w.sessions.find((s) => s.type === 'long')?.day)
			.filter((d): d is number => d !== undefined);
		expect(longDays.length).toBeGreaterThan(4);
		for (const d of longDays) expect(d).toBe(6);
	});

	it('rotates the quality, easy and strength days too, so no session type is pinned', () => {
		// All seven days offered: as the long run walks, the quality, easy and
		// strength days follow it, so no session type sits on one weekday all plan.
		const p = plan('marathon', { experience: 'intermediate' }, [0, 1, 2, 3, 4, 5, 6]);
		const daysFor = (pred: (s: { type: string; modality: string }) => boolean) =>
			p.weeks
				.filter((w) => w.phase === 'build' || w.phase === 'peak')
				.flatMap((w) => w.sessions.filter(pred).map((s) => s.day));
		const quality = daysFor((s) => HARD.includes(s.type));
		const easy = daysFor((s) => s.modality === 'running' && s.type === 'easy');
		const strength = daysFor((s) => s.modality === 'strength');
		expect(quality.length).toBeGreaterThan(4);
		expect(easy.length).toBeGreaterThan(4);
		expect(strength.length).toBeGreaterThan(4);
		expect(new Set(quality).size).toBeGreaterThanOrEqual(2);
		expect(new Set(easy).size).toBeGreaterThanOrEqual(2);
		expect(new Set(strength).size).toBeGreaterThanOrEqual(2);
	});

	it('keeps the long run off a quality day when it rotates', () => {
		const p = plan('marathon', { experience: 'intermediate' }, [0, 1, 2, 3, 4, 5, 6]);
		for (const w of p.weeks.filter((x) => x.phase !== 'recovery')) {
			const long = w.sessions.find((s) => s.type === 'long');
			if (!long) continue;
			const hardDays = w.sessions.filter((s) => HARD.includes(s.type)).map((s) => s.day);
			expect(hardDays).not.toContain(long.day);
			expect(restDays(w).length).toBeGreaterThanOrEqual(1);
		}
	});

	it('adds a midweek medium-long run only at higher volume', () => {
		const hasMediumLong = (p: ReturnType<typeof generatePlan>) =>
			p.weeks.flatMap((w) => w.sessions).some((s) => s.title === 'Medium-long run');
		const low = plan('marathon', { experience: 'intermediate', weeklyKm: 20 }, [0, 1, 2, 4, 5, 6]);
		const high = plan(
			'marathon',
			{ experience: 'intermediate', weeklyKm: 55, strengthDays: 1 },
			[0, 1, 2, 4, 5, 6],
		);
		expect(hasMediumLong(low)).toBe(false);
		expect(hasMediumLong(high)).toBe(true);
		// The medium-long run stays under the long run on its own day pairing.
		for (const w of high.weeks) {
			const ml = w.sessions.find((s) => s.title === 'Medium-long run');
			const long = w.sessions.find((s) => s.type === 'long');
			if (ml && long) {
				expect(ml.prescription.targetDistanceKm!).toBeLessThan(
					long.prescription.targetDistanceKm!,
				);
			}
		}
	});

	it('never plans a token jog: every easy run is a real length', () => {
		for (const slug of ['marathon', 'half-marathon', '5k', 'whole-fitness']) {
			for (const experience of ['beginner', 'intermediate'] as const) {
				const p = plan(slug, { experience }, [0, 2, 4, 6]);
				for (const w of p.weeks) {
					// At normal volume an easy run is a real fifteen minute run. A
					// low-volume week is only a few km, so its floor is the week's own
					// shortest real run (about eight minutes), and the two short easy
					// runs a beginner opens with are real, not token jogs.
					const floorKm = minRealRunKm(w.targetVolumeKm);
					for (const s of w.sessions) {
						if (s.type !== 'easy') continue;
						const km = s.prescription.targetDistanceKm ?? 0;
						expect(
							s.durationMin >= 15 || km >= floorKm - 0.05,
							`${slug}/${experience} week ${w.weekNumber} easy run is ${s.durationMin} min (${km} km)`,
						).toBe(true);
					}
				}
			}
		}
	});

	it('gives the long run a bigger share of a light week than a heavy one', () => {
		const peakShare = (weeklyKm: number) => {
			const p = plan('marathon', { experience: 'intermediate', weeklyKm }, [0, 1, 2, 4, 5, 6]);
			const build = p.weeks.filter((w) => w.phase !== 'taper' && w.phase !== 'recovery');
			const heaviest = build.reduce((a, b) => (b.targetVolumeKm > a.targetVolumeKm ? b : a));
			const long = heaviest.sessions.find((s) => s.type === 'long');
			return long ? long.prescription.targetDistanceKm! / heaviest.targetVolumeKm : 0;
		};
		expect(peakShare(25)).toBeGreaterThan(peakShare(55));
	});
});

describe('plan invariants on the weeks the runner sees (backtest regressions)', () => {
	const build = (
		slug: string,
		baseline: Parameters<typeof generatePlan>[0]['baseline'],
		days: number[],
		targetDate?: string,
	) =>
		generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === slug)!,
			baseline,
			availableDays: days,
			startDate: '2026-11-30',
			targetDate,
		});

	// A low-volume 3-day plan used to size the long run from the week's curve,
	// which the sessions never summed to, so the long run was over half of the
	// lighter week the runner actually ran.
	it('keeps the long run under half of the realised week on a light short plan', () => {
		const p = build('marathon', { experience: 'beginner', weeklyKm: 18 }, [0, 2, 4]);
		let sawLong = false;
		for (const w of p.weeks) {
			const long = w.sessions.find((s) => s.type === 'long');
			if (!long) continue;
			sawLong = true;
			const km = long.prescription.targetDistanceKm ?? 0;
			expect(km).toBeLessThanOrEqual(w.targetVolumeKm * 0.5 + 0.05);
		}
		expect(sawLong).toBe(true);
	});

	// Six cheap days spread a light week so thin that an easy run fell to a
	// two-minute jog. The fix gives up a day instead of filling every one.
	it('never schedules a token run on a light week spread over six days', () => {
		const p = build('10k', { experience: 'intermediate', weeklyKm: 18 }, [0, 1, 2, 3, 4, 5]);
		for (const w of p.weeks) {
			for (const s of w.sessions.filter((x) => x.modality === 'running' && x.type !== 'race')) {
				expect(s.durationMin).toBeGreaterThanOrEqual(15);
			}
		}
	});

	// The recovery weeks used to derive from the curve's peak, which ran far
	// above what the peak week actually prescribed, so a recovery week could be
	// heavier than any real week.
	it('keeps the post-race recovery weeks under the peak the plan reached', () => {
		const p = build('marathon', { experience: 'beginner', weeklyKm: 85 }, [0, 2, 4], '2027-04-12');
		const peak = Math.max(
			...p.weeks
				.filter((w) => w.phase === 'base' || w.phase === 'build' || w.phase === 'peak')
				.map((w) => w.targetVolumeKm),
		);
		const recovery = p.weeks.filter((w) => w.phase === 'recovery');
		expect(recovery.length).toBeGreaterThan(0);
		for (const w of recovery) {
			expect(w.targetVolumeKm).toBeLessThanOrEqual(peak);
		}
	});
});

describe('a mid-week start opens with a shorter first week (progression)', () => {
	const fiveK = GOAL_PROFILES.find((p) => p.slug === '5k')!;
	const build = (startDate: string) =>
		generatePlan({
			profile: fiveK,
			baseline: { experience: 'beginner', weeklyKm: 12 },
			availableDays: [0, 2, 4, 6],
			startDate,
			targetDate: '2027-02-13',
		});
	// 2026-11-30 is a Monday (a whole first week); 2026-12-03 is a Thursday (four
	// days left in the calendar week).
	const monday = build('2026-11-30');
	const thursday = build('2026-12-03');

	it('pro-rates the first week to the days left in the starting week', () => {
		// A Thursday start leaves four of the seven days, so the first week is
		// clearly lighter than the same plan starting on Monday.
		expect(thursday.weeks[0]!.targetVolumeKm).toBeLessThan(
			monday.weeks[0]!.targetVolumeKm * 0.75,
		);
	});

	it('resumes the normal ramp from the second week', () => {
		// Week one was light because it was short, not because the runner is behind:
		// the next whole week is the ramp the plan always had. Both the volume bridge
		// and the long-run arc are anchored on the runner's own volume, so a mid-week
		// start does not drag the plan down.
		expect(thursday.weeks[1]!.targetVolumeKm).toBeCloseTo(
			monday.weeks[1]!.targetVolumeKm,
			0,
		);
		expect(thursday.weeks[1]!.targetVolumeKm).toBeGreaterThan(
			thursday.weeks[0]!.targetVolumeKm,
		);
	});

	it('keeps the short first week to real runs, never a token jog', () => {
		const runs = thursday.weeks[0]!.sessions.filter((s) => s.modality === 'running');
		expect(runs.length).toBeGreaterThanOrEqual(1);
		// The pro-rated first week is a low-volume week, so its runs are held to the
		// week's own real-run floor rather than a flat fifteen minutes.
		const floorKm = minRealRunKm(thursday.weeks[0]!.targetVolumeKm);
		for (const s of runs) {
			const km = s.prescription.targetDistanceKm ?? 0;
			expect(
				s.durationMin >= 15 || km >= floorKm - 0.05,
				`first-week run is ${s.durationMin} min (${km} km)`,
			).toBe(true);
		}
		// A four-day week fits two runs at a real length, and no more.
		expect(runs.length).toBeLessThanOrEqual(3);
	});
});

describe('the week floor follows the goal and the runner (minimums)', () => {
	const shortBeginner = generatePlan({
		profile: GOAL_PROFILES.find((p) => p.slug === '5k')!,
		baseline: { experience: 'beginner', weeklyKm: 2 },
		availableDays: [1, 3, 5],
		startDate: '2026-12-03',
		targetDate: '2027-02-13',
	});

	it('lets a beginner on a short goal open with a genuinely short week', () => {
		// Under the old flat 5 km floor: a beginner with a tiny base is not forced
		// into a week heavier than they have been running.
		expect(shortBeginner.weeks[0]!.targetVolumeKm).toBeLessThan(5);
	});

	it('still gives the short week at least one real run', () => {
		const runs = shortBeginner.weeks[0]!.sessions.filter((s) => s.modality === 'running');
		expect(runs.length).toBeGreaterThanOrEqual(1);
		// A tiny opening week is low volume, so its run is held to the week's own
		// real-run floor, not a flat fifteen minutes.
		const floorKm = minRealRunKm(shortBeginner.weeks[0]!.targetVolumeKm);
		for (const s of runs) {
			const km = s.prescription.targetDistanceKm ?? 0;
			expect(
				s.durationMin >= 15 || km >= floorKm - 0.05,
				`short-week run is ${s.durationMin} min (${km} km)`,
			).toBe(true);
		}
	});

	it('keeps a real week floor for an experienced marathoner', () => {
		const p = generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === 'marathon')!,
			baseline: { experience: 'advanced' },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-12-03',
			targetDate: '2027-05-01',
		});
		// The experienced marathon floor, well above a beginner's short-goal week.
		// The race week and the post-race recovery weeks are exempt: their days are
		// recovery, not training, and the run-free window can leave a week with no
		// running at all (research/wave-11/race-recovery.md).
		for (const w of p.weeks) {
			if (w.phase === 'recovery') continue;
			if (w.sessions.some((s) => s.type === 'race')) continue;
			expect(w.targetVolumeKm).toBeGreaterThanOrEqual(9);
		}
	});
});

describe('the progression varies with the week, not one repeated length', () => {
	it('spreads a high-volume week around a medium-long run', () => {
		const p = generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === 'marathon')!,
			baseline: { experience: 'intermediate', weeklyKm: 55, strengthDays: 1 },
			availableDays: [0, 1, 2, 4, 5, 6],
			startDate: '2026-11-30',
			targetDate: '2027-05-01',
		});
		const mediumLong = p.weeks
			.flatMap((w) => w.sessions)
			.filter((s) => s.title === 'Medium-long run');
		expect(mediumLong.length).toBeGreaterThan(0);
		// It stays a real aerobic run, not a second long run.
		for (const ml of mediumLong) {
			expect(ml.prescription.targetDistanceKm!).toBeGreaterThanOrEqual(8);
		}
	});

	it('does not pin every easy run of a light plan to one length', () => {
		const p = generatePlan({
			profile: GOAL_PROFILES.find((p) => p.slug === '5k')!,
			baseline: { experience: 'beginner', weeklyKm: 12 },
			availableDays: [0, 2, 4, 6],
			startDate: '2026-11-30',
			targetDate: '2027-02-13',
		});
		const easy = p.weeks
			.flatMap((w) => w.sessions)
			.filter((s) => s.type === 'easy')
			.map((s) => s.prescription.targetDistanceKm!);
		// The owner's complaint was one easy length repeating week after week; a
		// light plan that builds should take several distinct easy lengths. The
		// beginner base is now the shorter, duration-derived starting week, so the
		// earliest runs sit on the shortest-real-run floor (3.5 km) for a few weeks
		// and the plan still takes at least three distinct easy lengths as it
		// builds. A regression to one repeated length still fails this.
		expect(new Set(easy.map((x) => Math.round(x * 10) / 10)).size).toBeGreaterThanOrEqual(3);
	});
});

describe('a beginner opens at the running-only starting volume (research/wave-10)', () => {
	const plan = generatePlan({
		profile: GOAL_PROFILES.find((p) => p.slug === '5k')!,
		baseline: { experience: 'beginner', buildPreference: 'ease-in' },
		availableDays: [0, 2, 4, 6],
		startDate: '2026-11-30',
	});

	it('opens the beginner 5k ease-in week with two short easy runs', () => {
		const easy = plan.weeks[0]!.sessions
			.filter((s) => s.modality === 'running' && s.type === 'easy')
			.map((s) => s.prescription.targetDistanceKm!);
		// The ease-in week splits the 4 km suggestion into two short easy runs, the
		// one to two km shape the owner pictured (about nine minutes each at a
		// beginner easy pace). This follows Couch to 5K's running-only week one
		// (about 3.7 km) and sits well under the old 3.5 km runs. See
		// research/wave-10/novice-starting-volume.md.
		expect(easy.length).toBe(2);
		for (const km of easy) {
			expect(km).toBeGreaterThanOrEqual(1.2);
			expect(km).toBeLessThanOrEqual(2.5);
		}
	});

	it('keeps the whole first week a modest starting week', () => {
		// Three km, the beginner 5k floor, under the old 10.5 km anchor.
		expect(plan.weeks[0]!.targetVolumeKm).toBeLessThanOrEqual(4);
	});
});
