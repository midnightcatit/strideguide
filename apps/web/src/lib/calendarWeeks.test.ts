import { describe, expect, it } from 'vitest';
import { groupDaysByWeek, type WeekSpan } from './calendarWeeks';

const WEEKS: WeekSpan[] = [
	{ id: 'w1', weekNumber: 1, phase: 'base', startDate: '2026-01-05' },
	{ id: 'w2', weekNumber: 2, phase: 'build', startDate: '2026-01-12' },
	{ id: 'w3', weekNumber: 3, phase: 'build', startDate: '2026-01-19' },
];

const day = (date: string) => ({ date, sessions: [] });

// The list opens before the plan, so no week is partial unless a test says so.
const BEFORE = '2026-01-01';

describe('groupDaysByWeek', () => {
	it('groups days in the same plan week together', () => {
		const sections = groupDaysByWeek([day('2026-01-06'), day('2026-01-08')], WEEKS, BEFORE);
		expect(sections).toHaveLength(1);
		expect(sections[0].week.weekNumber).toBe(1);
		expect(sections[0].days.map((d) => d.date)).toEqual(['2026-01-06', '2026-01-08']);
	});

	it('lands a day on a week boundary in the right week', () => {
		// Sunday the 11th is week one's last day; Monday the 12th opens week two.
		const sections = groupDaysByWeek([day('2026-01-11'), day('2026-01-12')], WEEKS, BEFORE);
		expect(sections.map((s) => s.week.weekNumber)).toEqual([1, 2]);
		expect(sections[0].days[0].date).toBe('2026-01-11');
		expect(sections[1].days[0].date).toBe('2026-01-12');
	});

	it('marks a mid-week start as a partial first section', () => {
		// Today is Thursday the 8th, inside week one.
		const sections = groupDaysByWeek([day('2026-01-08'), day('2026-01-13')], WEEKS, '2026-01-08');
		expect(sections[0].week.weekNumber).toBe(1);
		expect(sections[0].partial).toBe(true);
		expect(sections[1].partial).toBe(false);
	});

	it('does not call a whole week partial when the list opens on its first day', () => {
		const sections = groupDaysByWeek([day('2026-01-12')], WEEKS, '2026-01-12');
		expect(sections[0].partial).toBe(false);
	});

	it('omits a plan week with no upcoming days', () => {
		const sections = groupDaysByWeek([day('2026-01-06'), day('2026-01-20')], WEEKS, BEFORE);
		expect(sections.map((s) => s.week.weekNumber)).toEqual([1, 3]);
	});
});
