/**
 * The short, light lines the plan page cycles while the plan finalises: the
 * week paragraphs are being written, so rather than a bare spinner the page
 * shows one of these and moves to the next every few seconds.
 *
 * They are user-facing copy, so they follow the human-writing rules: plain and
 * genuinely light, no hype, no em dashes.
 */
const PUNS = [
	'Lacing up the words',
	'Pacing out the prose',
	'Getting the lines in stride',
	'Mile by mile',
	'Stretching the sentences',
	'Rounding the final bend',
] as const;

/** The full rotation, in order, so a caller can render them all if it wants. */
export const NARRATION_PUNS: readonly string[] = PUNS;

/**
 * The line to show at a given tick of the rotation. Wraps, so any non-negative
 * index is safe, and a negative index wraps the other way rather than returning
 * undefined.
 */
export function narrationPun(index: number): string {
	const n = PUNS.length;
	return PUNS[((Math.trunc(index) % n) + n) % n]!;
}
