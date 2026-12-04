import { MODALITIES } from '@strideguide/shared';
import type { Modality } from '@strideguide/shared';
import { modalityMarkKind, type ModalityMarkKind } from './modalityMark';

/**
 * One static category mark per modality, served from apps/web/static/categories.
 * These are our own drawings, the same figures the modality badge uses, so the
 * picture and the badge always agree: a card titled "Mobility" shows the
 * stretching figure, not whichever move in the session happened to come first.
 * No third-party media is used, and none of these come from the exercise
 * library.
 */
export const CATEGORY_IMAGE_BY_KIND: Record<ModalityMarkKind, string> = {
	run: '/categories/run.svg',
	walk: '/categories/walk.svg',
	strength: '/categories/strength.svg',
	stretch: '/categories/stretch.svg',
	recovery: '/categories/recovery.svg',
	'cross-train': '/categories/cross-train.svg',
};

const KNOWN_MODALITIES: readonly string[] = MODALITIES;

/**
 * The static category mark for a session, from its modality and type, read
 * through the same source the modality badge uses, so the two never disagree
 * and the same session always draws the same picture. An absent or unrecognised
 * modality returns undefined, so the caller shows the placeholder rather than a
 * wrong picture.
 */
export function categoryImage(
	modality: string | null | undefined,
	type?: string | null,
): string | undefined {
	if (!modality || !KNOWN_MODALITIES.includes(modality)) return undefined;
	return CATEGORY_IMAGE_BY_KIND[modalityMarkKind(modality as Modality, type)];
}
