import { describe, expect, it } from 'vitest';
import { monthGrid, monthLabel, shiftMonth } from './monthGrid';

describe('monthGrid', () => {
	it('keeps the runner week start on the first column, Monday first', () => {
		// November 2026 opens on a Sunday, so a Monday start leads with six blanks
		// for the last week of October.
		const grid = monthGrid(2026, 10, 0);
		expect(grid.leading).toBe(6);
		expect(grid.days).toHaveLength(30);
		expect(grid.trailing).toBe(6);
		expect(grid.leading + grid.days.length + grid.trailing).toBe(42);
	});

	it('leads with no blanks when the month opens on the week start', () => {
		// November 2026 opens on a Sunday, the Sunday-start runner's first column.
		const sundayStart = monthGrid(2026, 10, 1);
		expect(sundayStart.leading).toBe(0);
		expect(sundayStart.trailing).toBe(5);

		// June 2026 opens on a Monday, the Monday-start runner's first column.
		const mondayStart = monthGrid(2026, 5, 0);
		expect(mondayStart.leading).toBe(0);
		expect(mondayStart.trailing).toBe(5);
	});

	it('fills exactly the whole weeks a short month needs', () => {
		// February 2026 runs four whole weeks on a Sunday start, so nothing is left
		// over on either side.
		const grid = monthGrid(2026, 1, 1);
		expect(grid.leading).toBe(0);
		expect(grid.days).toHaveLength(28);
		expect(grid.trailing).toBe(0);
	});

	it('returns only the month own days, in order, with no neighbouring dates', () => {
		const grid = monthGrid(2026, 10, 0);
		expect(grid.days[0]).toEqual({ iso: '2026-11-01', day: 1 });
		expect(grid.days[grid.days.length - 1]).toEqual({ iso: '2026-11-30', day: 30 });
		expect(grid.days.every((d) => d.iso.startsWith('2026-11-'))).toBe(true);
		expect(grid.days.map((d) => d.day)).toEqual(
			Array.from({ length: 30 }, (_, i) => i + 1),
		);
	});
});

describe('shiftMonth', () => {
	it('rolls forward and back across a year boundary', () => {
		expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
		expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, month: 11 });
		expect(shiftMonth(2026, 10, 14)).toEqual({ year: 2028, month: 0 });
	});
});

describe('monthLabel', () => {
	it('names the previous and next month of a given month', () => {
		const prev = shiftMonth(2027, 0, -1);
		const next = shiftMonth(2027, 0, 1);
		expect(monthLabel(prev.year, prev.month)).toBe('December 2026');
		expect(monthLabel(next.year, next.month)).toBe('February 2027');
	});
});
