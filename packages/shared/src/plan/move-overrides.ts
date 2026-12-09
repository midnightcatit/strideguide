/**
 * Per-session move overrides. When a prescribed strength move cannot be done, or
 * the runner would simply rather do another, the swap is a fact about that one
 * session. An override maps the prescribed move name (the slot) to the chosen
 * move name, keyed by the original, so it survives the move being shown under a
 * new name.
 *
 * Everything here is pure: the same step and map always resolve the same way,
 * and a step the runner did not touch is returned exactly as it came in. The UI
 * reads these; the engine never does.
 */

import { findMove } from './catalog';

/** A per-session map of prescribed move name to the chosen move name. */
export type MoveOverrides = Record<string, string>;

/** The smallest shape an override reads: a label, and a machine when it is a move. */
export interface NamedStep {
	label: string;
	machine?: string;
}

/** The prescribed move name for a step: its machine when it has one, else its label. */
export function stepMoveName(step: NamedStep): string {
	return step.machine ?? step.label;
}

/**
 * Whether a step names a move we can swap. A strength step carries its move in
 * `machine`; a library bodyweight step carries it only in its label, so the
 * label is looked up in the catalog. A run or a drill names neither, so it is
 * never a move and is left alone.
 */
function isMoveStep(step: NamedStep): boolean {
	return step.machine != null || findMove(step.label) != null;
}

/**
 * The move to show for a prescribed name, after this session's overrides. A name
 * the runner never swapped comes back unchanged.
 */
export function resolveMoveName(original: string, overrides?: MoveOverrides | null): string {
	return overrides?.[original] ?? original;
}

/**
 * A step with this session's override applied. A strength step carries its move
 * in `machine`, and a library bodyweight step in its label alone, so both are
 * resolved; a run or a drill is never a move, so it passes straight through.
 * The chosen move replaces the label and the machine, and the cue written for
 * the old move is dropped with it; every other field is kept.
 */
export function applyMoveOverride<T extends NamedStep>(step: T, overrides?: MoveOverrides | null): T {
	const key = step.machine ?? step.label;
	const chosen = overrides?.[key];
	if (!chosen || chosen === key) return step;
	if (!isMoveStep(step)) return step;
	return { ...step, label: chosen, machine: chosen, note: undefined } as T;
}

/**
 * A workout with this session's overrides applied to every step, so the preview,
 * the detail rows, the player and the log all read one set of chosen moves. The
 * workout is returned untouched when it carries no overrides, so the common case
 * allocates nothing.
 */
export function applyMoveOverrides<
	S extends NamedStep,
	W extends { blocks: Array<{ steps: S[] }> },
>(workout: W, overrides?: MoveOverrides | null): W {
	if (!overrides || !Object.keys(overrides).length) return workout;
	const blocks = workout.blocks.map((b) => {
		// A plyometric move needs the full recovery the rest model sets for jumps,
		// so a rest card that follows one in the same run of work is lifted to the
		// 90-second floor. A rest resets the run, and a rest is never lowered.
		let plyo = false;
		const steps = b.steps.map((s) => {
			const kind = (s as { kind?: string }).kind;
			const next = applyMoveOverride(s, overrides);
			if (kind === 'work') {
				const shown = next.machine ?? next.label;
				if (findMove(shown)?.pattern === 'plyometric') plyo = true;
			}
			if (kind === 'rest') {
				const raise = plyo && ((s as { durationSec?: number }).durationSec ?? 0) < 90;
				plyo = false;
				if (raise) return { ...next, durationSec: 90 } as S;
			}
			return next;
		});
		return { ...b, steps };
	});
	return { ...workout, blocks } as W;
}

/** The strength block list (`prescription.blocks`) with this session's overrides applied. */
export function applyMoveOverridesToSets<T extends { machine?: string }>(
	sets: T[],
	overrides?: MoveOverrides | null,
): T[] {
	if (!overrides || !Object.keys(overrides).length) return sets;
	return sets.map((s) => {
		if (s.machine == null) return s;
		const chosen = overrides[s.machine];
		return chosen && chosen !== s.machine ? ({ ...s, machine: chosen } as T) : s;
	});
}
