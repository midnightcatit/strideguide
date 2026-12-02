/**
 * Starting-load and progression helpers for strength logging. The engine writes
 * a strength prescription with no weight (weightKg 0) because it holds no
 * bodyweight; these helpers turn a movement pattern and the runner's own
 * numbers into a plain starting point, and read the 2-for-2 rule that nudges the
 * load up once a move has been cleared at the top of its band twice.
 *
 * Everything here is pure: same inputs, same answer, no clock beyond the age it
 * is handed. The UI and the memory store call it; the engine never does.
 */

import { ALL_MOVES, findMove, moveAvailable } from './catalog';
import type { MachineExercise, MovePattern } from './machines';

/**
 * Bodyweight multiples that seed a starting load, by movement pattern. The low
 * end is the seed, a weight most runners can handle for about ten reps while
 * leaving two in reserve, and the high end is the top of the useful range.
 * Patterns that take an external load sit heavier (a squat or hip hinge moves
 * real weight, a lateral raise does not); a bodyweight or cardio pattern takes
 * none. These are starting points a runner edits, not prescriptions.
 */
export const START_WEIGHT_RATIO: Record<MovePattern, [number, number]> = {
	squat: [0.5, 1.0],
	hinge: [0.5, 1.0],
	'knee-extension': [0.25, 0.5],
	'knee-flexion': [0.25, 0.5],
	'posterior-chain': [0.15, 0.3],
	calf: [0.5, 1.0],
	push: [0.1, 0.3],
	pull: [0.15, 0.4],
	core: [0.1, 0.3],
	plyometric: [0, 0],
	cardio: [0, 0],
};

/** Age at which the starting load starts easing down. */
export const AGE_NUDGE_START = 45;
/** Share taken off per year past AGE_NUDGE_START. */
export const AGE_NUDGE_PER_YEAR = 0.015;
/** The lowest the age nudge will take the seed down to. */
export const AGE_NUDGE_FLOOR = 0.7;
/** The step a starting load is rounded to, in kg (about 5.5 lb). */
export const START_STEP_KG = 2.5;
/** The share added by the 2-for-2 rule when it fires. */
export const INCREASE_PERCENT = 0.05;

/** Round a load to a whole step, never below one step. */
export function roundToStep(kg: number, step: number): number {
	if (step <= 0) return kg;
	return Math.max(step, Math.round(kg / step) * step);
}

/**
 * A plain starting load for a pattern, in kg: the low end of the pattern's
 * bodyweight ratio, eased down with age and rounded to a whole step. Null when
 * the pattern takes no external load (a bodyweight or cardio move) or bodyweight
 * is not known, so the caller leaves the weight unseeded.
 */
export function recommendStartWeightKg(
	pattern: MovePattern,
	bodyweightKg: number | null | undefined,
	ageYears?: number | null,
): number | null {
	const ratio = START_WEIGHT_RATIO[pattern];
	if (!ratio || ratio[0] <= 0) return null;
	if (!bodyweightKg || bodyweightKg <= 0) return null;
	const ageFactor =
		ageYears && ageYears > AGE_NUDGE_START
			? Math.max(AGE_NUDGE_FLOOR, 1 - AGE_NUDGE_PER_YEAR * (ageYears - AGE_NUDGE_START))
			: 1;
	return roundToStep(bodyweightKg * ratio[0] * ageFactor, START_STEP_KG);
}

/** One session's logged work on a move, with the target it was measured against. */
export interface MoveSessionResult {
	/** The top set's reps for the move that session. */
	reps: number;
	/** The weight lifted, in kg. */
	weightKg: number;
	/** The session effort, when the runner set one. */
	rpe?: number | null;
	/** The top of the session's rep band: the target to clear. */
	bandTop: number;
	/** The session's target effort band, when it had one. */
	targetRpe?: [number, number] | null;
}

/**
 * Whether a session met the target for a move: the top set reached the top of
 * the rep band, at or above the low end of the target effort. When the session
 * had no target effort, clearing the reps is enough.
 */
export function metRepTarget(s: {
	reps: number;
	bandTop: number;
	rpe?: number | null;
	targetRpe?: [number, number] | null;
}): boolean {
	if (s.reps < s.bandTop) return false;
	const target = s.targetRpe?.[0];
	if (target == null) return true;
	return s.rpe != null && s.rpe >= target;
}

/**
 * The next load about five percent up, in kg, rounded to a whole kg and never
 * below one kg. Null when there is no weight to raise.
 */
export function suggestedNextWeightKg(lastWeightKg: number): number | null {
	if (lastWeightKg <= 0) return null;
	const inc = Math.max(1, Math.round(lastWeightKg * INCREASE_PERCENT));
	return Math.round(lastWeightKg + inc);
}

/**
 * The 2-for-2 rule: when the last two sessions for a move each met the target
 * reps at the target effort, the load is ready to move up about five percent.
 * Returns the suggested next weight in kg, or null when the rule does not fire.
 * `history` is newest first.
 */
export function twoForTwo(history: MoveSessionResult[]): number | null {
	const lastTwo = history.slice(0, 2);
	if (lastTwo.length < 2) return null;
	if (!lastTwo.every((h) => metRepTarget(h))) return null;
	return suggestedNextWeightKg(lastTwo[0]!.weightKg);
}

/**
 * Up to `limit` moves of the same pattern the runner's kit supports, for
 * swapping a move whose equipment is missing. The current move is left out. The
 * list is short on purpose: two or three plain alternatives, not the whole
 * catalog.
 */
export function alternateMoves(
	name: string,
	items?: string[],
	machines?: string[],
	limit = 3,
): MachineExercise[] {
	const move = findMove(name);
	if (!move) return [];
	return ALL_MOVES.filter(
		(m) =>
			m.pattern === move.pattern &&
			m.name !== move.name &&
			moveAvailable(m, items, machines),
	).slice(0, Math.max(0, limit));
}
