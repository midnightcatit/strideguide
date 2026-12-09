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
 * The move to show for a prescribed name, after this session's overrides. A name
 * the runner never swapped comes back unchanged.
 */
export function resolveMoveName(original: string, overrides?: MoveOverrides | null): string {
	return overrides?.[original] ?? original;
}

/**
 * A step with this session's override applied. A strength step carries its move
 * in `machine`, so both `label` and `machine` follow the chosen move and the
 * demo, the advice and the log all agree; every other field is kept. A step with
 * no machine is never a strength move (a warm-up, a rest card, a run), so it
 * passes straight through.
 */
export function applyMoveOverride<T extends NamedStep>(step: T, overrides?: MoveOverrides | null): T {
	if (step.machine == null) return step;
	const chosen = overrides?.[step.machine];
	if (!chosen || chosen === step.machine) return step;
	return { ...step, label: chosen, machine: chosen } as T;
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
	const blocks = workout.blocks.map((b) => ({
		...b,
		steps: b.steps.map((s) => applyMoveOverride(s, overrides)),
	}));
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
