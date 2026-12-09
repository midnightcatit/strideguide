/**
 * Personal records by distance, derived from the runner's own activities. Pure
 * over the ledger, no runtime imports. A distance is earned when an activity's
 * distance reaches it (at or past, no tolerance below), and the shown time is
 * the fastest qualifying activity's total time, with that activity's day beside
 * it. The mile distances are the real 1 mile, 5 mile, 10 mile, half and full
 * marathon marks; the rest are round.
 */

const KM_PER_MILE = 1.609344;

/** The activity fields a record is read from. */
export interface RecordActivity {
	/** The activity's own id, when it has one. Not needed to compute a record. */
	id?: string;
	/** The activity's distance in kilometres. */
	distanceKm: number;
	/** The activity's total time in seconds, when it has one. */
	durationSec?: number | null;
	/** The civil day it happened (yyyy-mm-dd), when it has one. */
	date?: string | null;
}

/** One distance and the record on it. */
export interface DistanceRecord {
	/** A stable key, e.g. "5k" or "half". */
	key: string;
	/** The distance's name, e.g. "5K" or "Half Marathon". */
	label: string;
	/** The distance in kilometres a run must reach to earn this record. */
	distanceKm: number;
	/** Whether an activity has reached the distance. */
	earned: boolean;
	/** The fastest qualifying activity's total time in seconds, or null. */
	timeSec: number | null;
	/** The day the fastest qualifying activity happened (yyyy-mm-dd), or null. */
	date: string | null;
}

/**
 * The distances, hardest at the bottom, with the half and the marathon named and
 * the rest shown by their distance. The mile marks are the true mile multiples,
 * so a 13.1 mile run reads as the half marathon it is.
 */
export const RECORD_DISTANCES: { key: string; label: string; distanceKm: number }[] = [
	{ key: '1k', label: '1K', distanceKm: 1 },
	{ key: '1mi', label: '1 mile', distanceKm: KM_PER_MILE },
	{ key: '2mi', label: '2 miles', distanceKm: 2 * KM_PER_MILE },
	{ key: '5k', label: '5K', distanceKm: 5 },
	{ key: '5mi', label: '5 miles', distanceKm: 5 * KM_PER_MILE },
	{ key: '10k', label: '10K', distanceKm: 10 },
	{ key: '10mi', label: '10 miles', distanceKm: 10 * KM_PER_MILE },
	{ key: 'half', label: 'Half Marathon', distanceKm: 13.1 * KM_PER_MILE },
	{ key: 'marathon', label: 'Marathon', distanceKm: 26.2 * KM_PER_MILE },
	{ key: '50k', label: '50K', distanceKm: 50 },
	{ key: '100k', label: '100K', distanceKm: 100 },
];

/**
 * Every distance read against the runner's activities. A distance is earned
 * when some activity's distance is at or past it; the time is the fastest
 * qualifying activity's total time, and the date is that same activity's day.
 * A distance no run has reached stays unearned with no time and no date. An
 * earned distance whose qualifying runs carry no recorded time keeps a null
 * time and a null date, so the surface can say so rather than draw a made-up
 * figure or pair a time with the wrong day.
 */
export function personalRecords(activities: RecordActivity[]): DistanceRecord[] {
	const usable = activities.filter((a) => Number.isFinite(a.distanceKm) && a.distanceKm > 0);
	return RECORD_DISTANCES.map((d) => {
		let timeSec: number | null = null;
		let date: string | null = null;
		let earned = false;
		for (const a of usable) {
			if (a.distanceKm < d.distanceKm) continue;
			earned = true;
			const t = a.durationSec;
			if (
				typeof t === 'number' &&
				Number.isFinite(t) &&
				t > 0 &&
				(timeSec === null || t < timeSec)
			) {
				timeSec = t;
				date = a.date ?? null;
			}
		}
		return { ...d, earned, timeSec, date };
	});
}
