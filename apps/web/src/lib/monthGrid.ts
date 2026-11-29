import { monthGridStartIso } from './plan';

/**
 * The month grid for the calendar's carousel. The runner's week start keeps the
 * first column, so the leading slots are the days before the first of the month
 * and the trailing slots fill the last row. Only the month's own days are
 * returned: the neighbouring month's dates are left out, so their slots carry no
 * box and no number. `month` is 0-based, to match `Date.UTC`.
 */
export interface MonthDayCell {
	iso: string;
	day: number;
}

export interface MonthGrid {
	/** Empty weekday slots before the first of the month. */
	leading: number;
	/** The month's own days, in order. */
	days: MonthDayCell[];
	/** Empty weekday slots after the last of the month, to fill the last row. */
	trailing: number;
}

const MS_PER_DAY = 86_400_000;

export function monthGrid(year: number, month: number, weekStart: 0 | 1): MonthGrid {
	const firstIso = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
	const gridStart = Date.parse(`${monthGridStartIso(year, month, weekStart)}T00:00:00Z`);
	const leading = Math.round((Date.parse(`${firstIso}T00:00:00Z`) - gridStart) / MS_PER_DAY);
	const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
	const days: MonthDayCell[] = [];
	for (let day = 1; day <= daysInMonth; day++) {
		days.push({ iso: new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10), day });
	}
	const trailing = (7 - ((leading + daysInMonth) % 7)) % 7;
	return { leading, days, trailing };
}

/** The month and year a step of `delta` months lands on, rolling over the year. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
	const d = new Date(Date.UTC(year, month + delta, 1));
	return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

/** The label for a month, e.g. "March 2027". */
export function monthLabel(year: number, month: number): string {
	return new Date(Date.UTC(year, month, 1)).toLocaleDateString(undefined, {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	});
}
