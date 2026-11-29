/**
 * The stretch parts the runner picks in onboarding, and the baseline field the
 * submit path sends for them. Both are derived from the shared vocabulary, so
 * the options a runner sees can never drift from what the engine builds mobility
 * from. Kept pure so the option list and the payload shaping are cheap to test.
 */

import { BODY_PART_LABELS, STRETCH_PARTS, type StretchPart } from '@strideguide/shared/plan';

/**
 * The parts a runner can pick, in the engine's order, each with the plain word
 * its chip shows. One option per stretch part, so the order and the labels
 * match `STRETCH_PARTS` and `BODY_PART_LABELS` by construction.
 */
export const STRETCH_PART_OPTIONS: readonly { value: StretchPart; label: string }[] =
	STRETCH_PARTS.map((value) => ({ value, label: BODY_PART_LABELS[value] }));

/**
 * The baseline field for a stretch-part selection, or nothing when the runner
 * picked none. An empty selection leaves the field off entirely, so the engine
 * keeps its vote-driven focus and an existing plan is unchanged. The order is
 * normalised to the vocabulary, so the payload never depends on the tap order.
 */
export function stretchPartsField(selected: readonly StretchPart[]): {
	stretchParts?: StretchPart[];
} {
	const chosen = STRETCH_PARTS.filter((part) => selected.includes(part));
	return chosen.length ? { stretchParts: chosen } : {};
}
