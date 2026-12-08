import type { Modality } from '$lib/plan';

/**
 * The shape a session draws for its modality: a running figure for a run, a
 * dumbbell for strength, a stretching figure for mobility, and one each for
 * walking, recovery and cross-training. The set is small and fixed, so the same
 * session reads the same shape on every surface.
 */
export type ModalityMarkKind = 'run' | 'walk' | 'strength' | 'stretch' | 'recovery' | 'cross-train';

/**
 * The Phosphor icon each mark draws, by the name of the component under
 * `phosphor-svelte/lib`. Kept here as plain data so the mapping is the single
 * source of truth and can be asserted without pulling Svelte into the tests.
 */
export const MODALITY_MARK_ICON: Record<ModalityMarkKind, string> = {
	run: 'PersonSimpleRun',
	walk: 'PersonSimpleWalk',
	strength: 'Barbell',
	stretch: 'PersonSimpleTaiChi',
	recovery: 'Heartbeat',
	'cross-train': 'PersonSimpleBike',
};

/**
 * The mark for a session, from its modality.
 *
 * Cross-training is stored under the recovery modality on the plan side, with
 * the `cross-train` archetype, so a session whose type is `cross-train` takes
 * the cross-train mark rather than the recovery one. An imported activity
 * carries `cross-train` as its modality directly, which lands the same way.
 */
export function modalityMarkKind(modality: Modality, type?: string | null): ModalityMarkKind {
	if (type === 'cross-train') return 'cross-train';
	switch (modality) {
		case 'running':
			return 'run';
		case 'walking':
			return 'walk';
		case 'strength':
			return 'strength';
		case 'mobility':
			return 'stretch';
		case 'cross-train':
			return 'cross-train';
		default:
			return 'recovery';
	}
}
