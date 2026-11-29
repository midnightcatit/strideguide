import { describe, expect, it } from 'vitest';
import { calendarWeek, planWeekOpenIso, startOfWeekIso, weekDates } from './calendarWeek';

describe('calendarWeek', () => {
	it('reads a date into the Monday-start week that holds it', () => {
		// Wednesday the 7th sits in the week Monday the 5th to Sunday the 11th.
		expect(calendarWeek('2026-01-07', 0)).toEqual({ start: '2026-01-05', end: '2026-01-11' });
		expect(startOfWeekIso('2026-01-07', 0)).toBe('2026-01-05');
	});

	it('reads a date into the Sunday-start week when the runner set that', () => {
		// The same Wednesday sits in the week Sunday the 4th to Saturday the 10th.
		expect(calendarWeek('2026-01-07', 1)).toEqual({ start: '2026-01-04', end: '2026-01-10' });
		expect(startOfWeekIso('2026-01-07', 1)).toBe('2026-01-04');
	});

	it('lands a boundary date on its own week start, and a Sunday on the Monday before it', () => {
		// A date on the week start returns itself as the start.
		expect(calendarWeek('2026-01-05', 0).start).toBe('2026-01-05');
		// Sunday the 11th is the last day of the Monday-start week, not the first
		// day of the next one.
		expect(calendarWeek('2026-01-11', 0)).toEqual({ start: '2026-01-05', end: '2026-01-11' });
		// Monday the 12th opens the next week.
		expect(calendarWeek('2026-01-12', 0).start).toBe('2026-01-12');
	});

	it('puts a Sunday-started plan in a Monday-start week that ends on its first day', () => {
		// A plan whose first day is Sunday the 4th, read by a runner whose week
		// starts on Monday. The calendar week runs Monday the 29th to that Sunday,
		// so the plan's first day is the last day of its week and only that Sunday
		// is inside the plan's part of it.
		const planStart = '2026-01-04'; // a Sunday
		const week = calendarWeek(planStart, 0);
		expect(week).toEqual({ start: '2025-12-29', end: '2026-01-04' });
		const dates = weekDates(week.start);
		expect(dates).toHaveLength(7);
		expect(dates[6]).toBe(planStart);
	});

	it('lists the seven dates of a week in order', () => {
		expect(weekDates('2026-01-05')).toEqual([
			'2026-01-05',
			'2026-01-06',
			'2026-01-07',
			'2026-01-08',
			'2026-01-09',
			'2026-01-10',
			'2026-01-11',
		]);
	});
});

describe('planWeekOpenIso', () => {
	it('opens a plan week on the runner week start, Monday by default', () => {
		// A plan week that starts on a Monday opens on that Monday.
		expect(planWeekOpenIso('2026-01-05', 0)).toBe('2026-01-05');
		// A plan week that starts mid-week opens on the Monday before it.
		expect(planWeekOpenIso('2026-01-08', 0)).toBe('2026-01-05');
		// A plan week that starts on a Sunday opens on the Monday before it.
		expect(planWeekOpenIso('2026-01-11', 0)).toBe('2026-01-05');
	});

	it('opens a plan week on the Sunday when the runner set that', () => {
		expect(planWeekOpenIso('2026-01-04', 1)).toBe('2026-01-04');
		expect(planWeekOpenIso('2026-01-10', 1)).toBe('2026-01-04');
	});

	it('returns null when the plan week has no start', () => {
		expect(planWeekOpenIso(null, 0)).toBeNull();
		expect(planWeekOpenIso(undefined, 1)).toBeNull();
	});
});
