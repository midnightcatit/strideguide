/**
 * The header avatar. A per-runner face drawn by DiceBear, seeded from a stable
 * string so one runner keeps the same picture between visits and across devices
 * without us storing an image. The colour sits behind the fallback, a solid
 * circle carrying the runner's first initial, the way Google draws a profile
 * photo it does not have. With no seed at all there is nothing to draw, and the
 * caller shows a neutral person icon instead.
 */

import { createAvatar } from '@dicebear/core';
import { lorelei } from '@dicebear/collection';

/**
 * Eight deep hues, the chart family. Each one clears 4.5:1 against white text,
 * so the initial stays legible and the set reads as deliberate rather than
 * random. Kept literal (not theme tokens) because the circle is its own painted
 * surface and must not flip with the light or dark theme.
 */
export const AVATAR_COLORS = [
	'#4f46e5',
	'#2563eb',
	'#0f766e',
	'#15803d',
	'#b45309',
	'#be185d',
	'#7c3aed',
	'#c2410c',
] as const;

/**
 * The upper-case first letter of the runner's first name, or null when there is
 * no name to draw one from. Grabs a whole code point, so an accented or emoji
 * lead character is not split in half.
 */
export function initialFor(name?: string | null): string | null {
	const trimmed = name?.trim();
	if (!trimmed) return null;
	const first = trimmed.split(/\s+/)[0] ?? '';
	const ch = Array.from(first)[0];
	return ch ? ch.toUpperCase() : null;
}

/**
 * A stable colour for a seed string (the name, or the user id when the name is
 * empty). Same seed, same colour, every time: a plain string hash folded onto
 * the palette, no randomness.
 */
export function avatarColorFor(seed: string): string {
	let hash = 0;
	for (let i = 0; i < seed.length; i++) {
		hash = (hash * 31 + seed.charCodeAt(i)) | 0;
	}
	return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]!;
}

/**
 * The DiceBear face for a seed, as an SVG string. Deterministic: the same seed
 * draws the same face every time, on every device, with no stored image. The
 * style is lorelei (MIT). The circle takes the palette colour the initial
 * fallback would have used, so a generated face and a fallback read as the same
 * person, and radius 50 rounds the corners the way a profile photo is cropped.
 */
export function avatarSvg(seed: string): string {
	return createAvatar(lorelei, {
		seed,
		backgroundColor: [avatarColorFor(seed).slice(1)],
		radius: 50,
	}).toString();
}

/**
 * The seed an avatar draws from. The runner's own stored choice wins, then the
 * stable account id, then the name, so a runner with no stored choice still
 * starts from their id. Null only when there is nothing at all to seed from, so
 * the caller falls back to the initial letter or, with no name, the icon.
 */
export function avatarSeedFor(
	stored: string | null | undefined,
	id: string | null | undefined,
	name: string | null | undefined,
): string | null {
	return (stored && stored.trim()) || (id && id.trim()) || (name && name.trim()) || null;
}
