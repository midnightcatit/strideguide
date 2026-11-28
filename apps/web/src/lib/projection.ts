import type { Units } from '@strideguide/shared/units';
import { formatDistance } from '@strideguide/shared/units';
import type { PlanProjection } from './plan';

/**
 * The plan's trajectory as one plain sentence: where the weekly volume tops out,
 * how far the longest run goes, and the week it peaks in, in the runner's units.
 *
 * This is what the engine builds toward, stated as a projection rather than a
 * promise. When the goal's own ramp set the peak, a second sentence says so, so
 * a runner whose current mileage sits above the goal's ramp is not left thinking
 * the build starts from where they are now. A missing or incomplete projection
 * returns null, and the surface shows nothing rather than a broken number.
 */
export function projectionSentence(
	projection: PlanProjection | null | undefined,
	units: Units,
): string | null {
	if (!projection) return null;
	const { peakWeeklyKm, peakLongKm, peakWeek, cappedFrom } = projection;
	const numbers = [peakWeeklyKm, peakLongKm, peakWeek];
	if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)) return null;

	const weekly = formatDistance(peakWeeklyKm, units);
	const long = formatDistance(peakLongKm, units);
	const peak = Math.round(peakWeek);
	const main = `Based on your info, we'll reach up to ${weekly} a week, with a longest run of ${long}, peaking in week ${peak}.`;
	const capped =
		typeof cappedFrom === 'number' && Number.isFinite(cappedFrom)
			? ' We start the build from the ramp your goal needs, not your current mileage.'
			: '';
	return main + capped;
}
