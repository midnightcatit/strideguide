/**
 * The runner's calendar week: the seven days from their week start (Monday by
 * default, Sunday when they set that) to the day before the next week start.
 * This is the week the runner is living in, and it is the unit the Today
 * week-so-far card and the Progress week metrics group by.
 *
 * It is a different idea from the plan's own week, which begins on the plan's
 * start day and drives the plan structure, its phases and the calendar's
 * plan-week sections. The two agree only when a plan starts on the runner's own
 * week start day; a plan that began on a Sunday, read by a runner whose week
 * starts on Monday, sits in a calendar week that runs from that Monday to the
 * Sunday, so the plan's first day is the last day of its calendar week.
 */

/** 0 = Monday, 1 = Sunday. The runner's week start day in their settings. */
export type WeekStart = 0 | 1;

/** Add n days to an ISO date (yyyy-mm-dd), UTC-safe. */
function addDaysIso(iso: string, n: number): string {
	const d = new Date(`${iso}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}

/** 0 = Monday to 6 = Sunday for an ISO date (yyyy-mm-dd), UTC-safe. */
export function weekdayIndexFromIso(iso: string): number {
	return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * The column an ISO date sits in for the runner's week, 0 for the week's first
 * day. Monday by default and Sunday when the runner set that. It reads the date
 * only: a session's own date still comes from its plan week's start plus its day
 * offset, so the plan is untouched.
 */
export function weekColumn(iso: string, weekStart: WeekStart): number {
	const firstWeekday = weekStart === 1 ? 6 : 0;
	return (weekdayIndexFromIso(iso) - firstWeekday + 7) % 7;
}

/** The first day of the runner's week on or before an ISO date. */
export function startOfWeekIso(iso: string, weekStart: WeekStart): string {
	return addDaysIso(iso, -weekColumn(iso, weekStart));
}

/**
 * The Today date a plan week opens on: the plan week's own first day snapped to
 * the runner's week start. The Progress plan cards use it to open a week on the
 * Today page, so a card lands on the runner's calendar week start rather than on
 * the plan week's first day mid-week. Null when the plan week has no start.
 */
export function planWeekOpenIso(
	planWeekStart: string | null | undefined,
	weekStart: WeekStart,
): string | null {
	return planWeekStart ? startOfWeekIso(planWeekStart, weekStart) : null;
}

export interface CalendarWeek {
	/** The runner's week start day, inclusive. */
	start: string;
	/** The day before the next week start, inclusive. */
	end: string;
}

/**
 * The runner's calendar week containing an ISO date: its start day and the day
 * before the next week start. Whatever day a plan begins, the week runs from the
 * runner's own week start, so a plan that started on a Sunday read with a Monday
 * week start shows only that Sunday.
 */
export function calendarWeek(iso: string, weekStart: WeekStart): CalendarWeek {
	const start = startOfWeekIso(iso, weekStart);
	return { start, end: addDaysIso(start, 6) };
}

/** The seven ISO dates of a week, first day first. */
export function weekDates(start: string): string[] {
	return [0, 1, 2, 3, 4, 5, 6].map((i) => addDaysIso(start, i));
}
