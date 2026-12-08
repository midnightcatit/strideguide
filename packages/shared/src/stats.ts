/**
 * All-time totals and per-discipline counts, derived from the runner's own
 * ledger. Pure over the entries, no runtime imports. An entry is one completed
 * thing: a logged session, an imported activity, or any other logged work. The
 * ledger is the only source, so nothing here needs a new table.
 */

/**
 * The disciplines the app can count, in the order the surfaces show them. The
 * keys are the stored modalities, plus cross-train, which the activity side
 * carries directly. Yoga and pilates are not stored in this app, so they are not
 * invented here; mobility is the stretching work, recovery the easy work.
 */
export const DISCIPLINES = [
	{ key: 'running', label: 'Runs' },
	{ key: 'strength', label: 'Strength' },
	{ key: 'mobility', label: 'Mobility' },
	{ key: 'recovery', label: 'Recovery' },
	{ key: 'walking', label: 'Walking' },
	{ key: 'cross-train', label: 'Cross-train' },
] as const;

export type Discipline = (typeof DISCIPLINES)[number]['key'];

/** One completed thing read off the ledger. */
export interface LedgerEntry {
	id: string;
	/** The civil day it happened (yyyy-mm-dd), or null when it cannot be dated. */
	date: string | null;
	/** The distance in kilometres, or 0 when none. */
	distanceKm: number;
	/** The total time in seconds, or 0 when none. */
	durationSec: number;
	/** Which discipline the work belongs to. */
	discipline: Discipline;
}

export interface DisciplineCount {
	key: Discipline;
	label: string;
	count: number;
}

export interface AllTimeStats {
	/** How many activities are in the ledger. */
	activities: number;
	/** Total distance in kilometres, rounded to a tenth. */
	totalDistanceKm: number;
	/** Total time in seconds. */
	totalTimeSec: number;
	/** The longest single distance in kilometres, rounded to a tenth, or 0. */
	longestRunKm: number;
	/** The count of completed work per discipline, in DISCIPLINES order. */
	byDiscipline: DisciplineCount[];
}

function round1(n: number): number {
	return Math.round(n * 10) / 10;
}

/**
 * All-time totals over the ledger: how many activities, the total distance and
 * time, the longest single distance, and the completed count per discipline.
 * Everything is the ledger's own sum; a missing distance or time contributes
 * zero, so an empty ledger reads as zeros rather than NaN.
 */
export function computeStats(entries: LedgerEntry[]): AllTimeStats {
	let totalDistanceKm = 0;
	let totalTimeSec = 0;
	let longestRunKm = 0;
	const counts = new Map<Discipline, number>(DISCIPLINES.map((d) => [d.key, 0]));

	for (const e of entries) {
		const km = Number.isFinite(e.distanceKm) && e.distanceKm > 0 ? e.distanceKm : 0;
		const sec = Number.isFinite(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0;
		totalDistanceKm += km;
		totalTimeSec += sec;
		if (km > longestRunKm) longestRunKm = km;
		counts.set(e.discipline, (counts.get(e.discipline) ?? 0) + 1);
	}

	return {
		activities: entries.length,
		totalDistanceKm: round1(totalDistanceKm),
		totalTimeSec: Math.round(totalTimeSec),
		longestRunKm: round1(longestRunKm),
		byDiscipline: DISCIPLINES.map((d) => ({
			key: d.key,
			label: d.label,
			count: counts.get(d.key) ?? 0,
		})),
	};
}
