/**
 * Geometry for the tiny hand-drawn mini widgets: the sparkline and the small bar
 * strip. They need no axes, tooltip or chart library, so they are laid out here
 * as plain SVG. Kept pure and free of any DOM or colour, so the shapes can be
 * reasoned about and tested on their own; the components only place them.
 */

export interface SparklineGeometry {
	/** The SVG line path, in a 0..width by 0..height box. */
	d: string;
	/** The last point, for a marker at the end of the trend. */
	last: { x: number; y: number };
}

/** A point rounded to two decimals, so the path stays short and stable. */
function round(n: number): number {
	return Math.round(n * 100) / 100;
}

/**
 * A line path through the readings, scaled into a box with a little padding so
 * the stroke is never clipped at the edges. Null with fewer than two readings,
 * so a lone day is never drawn as a flat line. A flat series draws a level line
 * through the middle instead of dividing by a zero range.
 */
export function sparklineGeometry(
	values: number[],
	width: number,
	height: number,
	pad = 2,
): SparklineGeometry | null {
	const nums = values.filter((v) => Number.isFinite(v));
	if (nums.length < 2) return null;

	const min = Math.min(...nums);
	const max = Math.max(...nums);
	const range = max - min;
	const innerW = Math.max(0, width - pad * 2);
	const innerH = Math.max(0, height - pad * 2);

	const points = nums.map((v, i) => {
		const x = pad + (i / (nums.length - 1)) * innerW;
		const y = range === 0 ? pad + innerH / 2 : pad + innerH * (1 - (v - min) / range);
		return { x: round(x), y: round(y) };
	});

	const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
	return { d, last: points[points.length - 1] };
}

/**
 * How far a value has come against its goal, as a fraction from 0 to 1. A value
 * at or past the goal reads 1, so the ring closes but never overflows; a goal
 * that is zero or not a usable positive number reads 0 rather than dividing by
 * nothing.
 */
export function progressFraction(value: number, goal: number): number {
	if (!Number.isFinite(value) || !Number.isFinite(goal) || goal <= 0) return 0;
	return Math.max(0, Math.min(1, value / goal));
}

export interface RingGeometry {
	/** The centre of the ring in the box, on both axes. */
	center: number;
	/** The radius of the arc's centre line. */
	radius: number;
	/** The full length of the arc's centre line. */
	circumference: number;
	/** The length of the filled arc, the fraction of the circumference reached. */
	dash: number;
	/** The length left unfilled, so the pair sums to the circumference. */
	gap: number;
	/** The stroke width, kept under half the radius so the arc never pinches. */
	stroke: number;
}

/**
 * The geometry for a progress ring drawn inside a square box. The arc is one
 * circle stroked from the top, so the caller sets stroke-dasharray to
 * `dash gap` and rotates the group a quarter turn. The stroke is capped so the
 * ring's inner edge stays positive on a small box.
 */
export function ringGeometry(fraction: number, size: number, strokeWidth: number): RingGeometry {
	const center = size / 2;
	const stroke = Math.min(strokeWidth, size / 4);
	const radius = Math.max(0, center - stroke / 2);
	const circumference = round(2 * Math.PI * radius);
	const clamped = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
	const dash = round(circumference * clamped);
	return {
		center: round(center),
		radius: round(radius),
		circumference,
		dash,
		gap: round(circumference - dash),
		stroke,
	};
}

export interface BarRect {
	x: number;
	y: number;
	w: number;
	h: number;
	r: number;
}

/**
 * The bars for a small strip, one per reading, grown from the bottom and scaled
 * to the tallest. Every bar keeps the same width with a small gap between. A
 * non-finite or negative reading draws no bar, and an all-zero series divides by
 * nothing, so the strip stays a valid, empty set instead of a broken shape. The
 * scale reads the series' own tallest reading, so a low-volume series still
 * fills the strip instead of flattening against a fixed floor. `minRatio` sets a
 * smallest fraction of the strip a non-zero reading may draw, so a light week
 * beside a heavy one stays visible; zero keeps the true height.
 */
export function barRects(
	values: number[],
	width: number,
	height: number,
	gap = 1,
	radius = 1,
	minRatio = 0,
): BarRect[] {
	if (values.length === 0) return [];
	const nums = values.filter((v) => Number.isFinite(v));
	const top = nums.length ? Math.max(...nums) : 0;
	const max = top > 0 ? top : 1;
	const minH = minRatio > 0 ? round(minRatio * height) : 0;
	const n = values.length;
	const w = Math.max(0, (width - gap * (n - 1)) / n);
	return values.map((raw, i) => {
		const v = Number.isFinite(raw) ? Math.max(0, raw) : 0;
		const h = v > 0 ? Math.max(round((v / max) * height), minH) : 0;
		return {
			x: round(i * (w + gap)),
			y: round(height - h),
			w: round(w),
			h,
			r: Math.min(radius, w / 2, h / 2),
		};
	});
}
