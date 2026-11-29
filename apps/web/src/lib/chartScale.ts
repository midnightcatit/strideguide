/**
 * A chart's value axis, chosen from the values it will draw. Pure and
 * unit-agnostic: it takes the numbers in view and returns a round maximum and
 * the evenly stepped labels that reach it, so a chart can state its own scale
 * instead of leaving the axis to the library's auto extent. The maximum is a
 * round number at or just above the largest value in view and it grows with the
 * data; the floor is the smallest maximum the axis may take, so a chart whose
 * values are all small still opens on a labelled scale instead of collapsing
 * onto a range too fine to read.
 */

export interface AxisScale {
	/** The top of the axis, a round number at or just above the largest value. */
	max: number;
	/** The label values from 0 to max, evenly stepped, ending exactly on max. */
	ticks: number[];
}

/** The round steps a scale may use, so a label stays a whole number of them. */
function niceStep(rough: number): number {
	const pow = Math.pow(10, Math.floor(Math.log10(rough)));
	const n = rough / pow;
	const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
	return nice * pow;
}

/** A number trimmed of the floating point dust a repeated addition leaves. */
function round(n: number): number {
	return Math.round(n * 1e6) / 1e6;
}

/**
 * The axis for the values in view: the round maximum and the label steps that
 * reach it. Non-finite and non-positive values are ignored, so a missing
 * reading never stretches the axis. An all-zero set with no floor returns a flat
 * scale at zero, which the caller reads as "no axis to set"; with a floor it
 * opens on the floor's own scale. `steps` is the rough number of gaps wanted,
 * rounded to a nice step, so the tick count stays near it without landing on
 * labels a distance formatter would repeat.
 */
export function axisScale(
	values: Iterable<number | null | undefined>,
	opts: { floor?: number; steps?: number } = {},
): AxisScale {
	const floor =
		typeof opts.floor === 'number' && Number.isFinite(opts.floor) && opts.floor > 0
			? opts.floor
			: 0;
	const steps =
		typeof opts.steps === 'number' && Number.isInteger(opts.steps) && opts.steps > 0
			? opts.steps
			: 4;

	let top = 0;
	for (const v of values) {
		if (typeof v === 'number' && Number.isFinite(v) && v > top) top = v;
	}

	const target = Math.max(top, floor);
	if (target <= 0) return { max: 0, ticks: [0] };

	const step = niceStep(target / steps);
	const max = round(Math.ceil(target / step) * step);
	const ticks: number[] = [];
	for (let t = 0; t <= max + step / 2; t += step) ticks.push(round(t));
	return { max, ticks };
}
