import { addDaysIso } from './plan';

/**
 * Group the calendar list's upcoming days into the plan's own weeks, so the list
 * can show where one week ends and the next begins. A day belongs to the plan
 * week whose start date plus six days contains it, so the grouping follows the
 * plan's weeks (weekNumber, phase), not the calendar month or the runner's own
 * week start. The plan is untouched: a day still sits where its session placed
 * it.
 */

/** The part of a plan week the grouping reads. */
export interface WeekSpan {
	id: string;
	weekNumber: number;
	phase?: string | null;
	startDate: string | null;
}

export interface WeekSection<D> {
	week: WeekSpan;
	days: D[];
	/**
	 * True when the section starts partway through its week, because the list
	 * begins mid-week (today sits inside it). The header reads it as a partial
	 * week rather than a broken one.
	 */
	partial: boolean;
}

/**
 * Group days, each carrying an ISO `date`, into the plan weeks that contain
 * them. Days are read in the order given, and a week keeps the order it first
 * appears in, so an ascending list of days yields chronological sections. A
 * week with no days is left out, and a day that falls in no week is dropped,
 * since the list only ever holds days the plan placed.
 *
 * `from` is the list's own lower bound, the day it opens on (today). A week that
 * starts before it opens partway through, and its section is flagged `partial`.
 */
export function groupDaysByWeek<D extends { date: string }>(
	days: D[],
	weeks: WeekSpan[],
	from: string,
): WeekSection<D>[] {
	const spans = weeks
		.filter((w): w is WeekSpan & { startDate: string } => !!w.startDate)
		.map((w) => ({ week: w, start: w.startDate, end: addDaysIso(w.startDate, 6) }));

	const byId = new Map<string, WeekSection<D>>();
	for (const day of days) {
		const span = spans.find((s) => day.date >= s.start && day.date <= s.end);
		if (!span) continue;
		let section = byId.get(span.week.id);
		if (!section) {
			section = { week: span.week, days: [], partial: false };
			byId.set(span.week.id, section);
		}
		section.days.push(day);
	}

	// A week that started before the list opens is shown partway through: the
	// mid-week start. Only the week holding `from` can qualify, since every later
	// week starts on or after it, and an earlier week holds no days to show.
	const sections = [...byId.values()];
	for (const section of sections) {
		const start = section.week.startDate;
		section.partial = !!start && start < from;
	}
	return sections;
}
