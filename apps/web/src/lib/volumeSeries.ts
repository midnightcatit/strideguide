import { localIso } from '@strideguide/shared/dates';
import type { ClientLog } from './plan';
import { logMs } from './metrics';
import type { WeekStart } from './calendarWeek';

/**
 * The volume page's series: the distance logged over a chosen range, read from
 * the runner's own logs, plus the range's own totals. Pure over the logs, so the
 * page can switch ranges without a fetch and the numbers can be reasoned about.
 */

export type VolumeRange = 'W' | 'M' | 'Y' | 'All';

export const VOLUME_RANGES: { key: VolumeRange; label: string }[] = [
	{ key: 'W', label: 'W' },
	{ key: 'M', label: 'M' },
	{ key: 'Y', label: 'Y' },
	{ key: 'All', label: 'All' },
];

/** One point on the line: its x label (empty when the tick is skipped) and km. */
export interface VolumePoint {
	key: string;
	label: string;
	km: number;
}

export interface VolumeSeries {
	points: VolumePoint[];
	/** Total distance in kilometres, rounded to a tenth. */
	totalKm: number;
	/** Total time in seconds. */
	totalSec: number;
	/** How many runs (logs carrying a distance) fall in the range. */
	activities: number;
}

function toIso(d: Date): string {
	return d.toISOString().slice(0, 10);
}

function shiftIso(iso: string, n: number): string {
	const d = new Date(`${iso}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return toIso(d);
}

/** The weekday letter for a day, Monday first, for the line's x axis. */
const DAY_LETTERS_MON = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function dayLetter(iso: string): string {
	const idx = (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
	return DAY_LETTERS_MON[idx]!;
}

function monthLabel(monthKey: string): string {
	const d = new Date(`${monthKey}-01T00:00:00Z`);
	return d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
}

function monthKeyOf(iso: string): string {
	return iso.slice(0, 7);
}

/** Per-day distance and time, from the logs that carry a run distance. */
function perDay(logs: ClientLog[]): Map<string, { km: number; sec: number; runs: number }> {
	const out = new Map<string, { km: number; sec: number; runs: number }>();
	for (const l of logs) {
		const ms = logMs(l.createdAt);
		if (!ms) continue;
		const iso = localIso(new Date(ms));
		const km = l.runStats?.distanceKm ?? 0;
		const sec = l.runStats?.durationSec ?? 0;
		const hasKm = Number.isFinite(km) && km > 0;
		if (!hasKm && !(Number.isFinite(sec) && sec > 0)) continue;
		const cell = out.get(iso) ?? { km: 0, sec: 0, runs: 0 };
		if (hasKm) {
			cell.km += km;
			cell.runs += 1;
		}
		if (Number.isFinite(sec) && sec > 0) cell.sec += sec;
		out.set(iso, cell);
	}
	return out;
}

/** The tick stride that keeps the line's labels to about seven. */
function strideFor(n: number): number {
	return Math.max(1, Math.ceil(n / 7));
}

/**
 * The volume series for a range. W is the last seven days by day, M the last
 * thirty days by day, Y the last twelve months by month, and All every month
 * from the first log to this one. A range's totals are its own sum, so the
 * summary row and the line always agree. An empty ledger reads as zeros, never
 * NaN.
 */
export function volumeSeries(
	logs: ClientLog[],
	range: VolumeRange,
	todayIso: string,
	weekStart: WeekStart,
): VolumeSeries {
	const byDay = perDay(logs);
	const points: VolumePoint[] = [];
	let totalKm = 0;
	let totalSec = 0;
	let activities = 0;

	if (range === 'W' || range === 'M') {
		const days = range === 'W' ? 7 : 30;
		const start = shiftIso(todayIso, -(days - 1));
		const stride = strideFor(days);
		for (let i = 0; i < days; i++) {
			const iso = shiftIso(start, i);
			const cell = byDay.get(iso);
			const km = cell?.km ?? 0;
			totalKm += km;
			totalSec += cell?.sec ?? 0;
			activities += cell?.runs ?? 0;
			const tick = i % stride === 0 || i === days - 1;
			points.push({
				key: iso,
				label: tick ? (range === 'W' ? dayLetter(iso) : iso.slice(8)) : '',
				km: Math.round(km * 10) / 10,
			});
		}
	} else {
		// Monthly buckets. Y is the last twelve months; All runs from the earliest
		// month with a log up to this one.
		const byMonth = new Map<string, { km: number; sec: number; runs: number }>();
		for (const [iso, cell] of byDay) {
			const mk = monthKeyOf(iso);
			const acc = byMonth.get(mk) ?? { km: 0, sec: 0, runs: 0 };
			acc.km += cell.km;
			acc.sec += cell.sec;
			acc.runs += cell.runs;
			byMonth.set(mk, acc);
		}
		const thisMonth = monthKeyOf(todayIso);
		let startMonth: string;
		if (range === 'Y') {
			const d = new Date(`${thisMonth}-01T00:00:00Z`);
			d.setUTCMonth(d.getUTCMonth() - 11);
			startMonth = d.toISOString().slice(0, 7);
		} else {
			startMonth = byMonth.size ? [...byMonth.keys()].sort()[0]! : thisMonth;
		}
		const months: string[] = [];
		const cursor = new Date(`${startMonth}-01T00:00:00Z`);
		while (toIso(cursor).slice(0, 7) <= thisMonth) {
			months.push(toIso(cursor).slice(0, 7));
			cursor.setUTCMonth(cursor.getUTCMonth() + 1);
		}
		const stride = strideFor(months.length);
		months.forEach((mk, i) => {
			const cell = byMonth.get(mk);
			const km = cell?.km ?? 0;
			totalKm += km;
			totalSec += cell?.sec ?? 0;
			activities += cell?.runs ?? 0;
			const tick = i % stride === 0 || i === months.length - 1;
			points.push({
				key: mk,
				label: tick ? monthLabel(mk) : '',
				km: Math.round(km * 10) / 10,
			});
		});
	}

	return {
		points,
		totalKm: Math.round(totalKm * 10) / 10,
		totalSec: Math.round(totalSec),
		activities,
	};
}
