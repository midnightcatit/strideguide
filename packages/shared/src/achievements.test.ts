import { describe, expect, it } from 'vitest';
import { computeAchievements, inProgressTier, type AchievementCategory } from './achievements';
import { DISCIPLINES, type LedgerEntry } from './stats';

function entry(partial: Partial<LedgerEntry>): LedgerEntry {
	return {
		id: partial.id ?? Math.random().toString(36).slice(2),
		date: partial.date ?? '2026-11-01',
		distanceKm: partial.distanceKm ?? 0,
		durationSec: partial.durationSec ?? 0,
		discipline: partial.discipline ?? 'running',
	};
}

function cat(categories: AchievementCategory[], key: string): AchievementCategory {
	const found = categories.find((c) => c.key === key);
	if (!found) throw new Error(`no category ${key}`);
	return found;
}

const empty = computeAchievements({
	entries: [],
	plansCompleted: 0,
	planCompleteDate: null,
	planProgress: 0,
});

describe('computeAchievements with an empty ledger', () => {
	it('has one category per discipline plus distance, longest run and plans', () => {
		expect(empty).toHaveLength(DISCIPLINES.length + 3);
	});

	it('marks every tier unearned with no date and no fraction', () => {
		for (const c of empty) {
			for (const a of c.achievements) {
				expect(a.earned).toBe(false);
				expect(a.unlockDate).toBeNull();
				expect(a.fraction).toBe(0);
			}
		}
	});

	it('names the first run and the shared count ladder', () => {
		const runs = cat(empty, 'discipline-running');
		expect(runs.achievements[0]!.label).toBe('First run');
		expect(runs.achievements[1]!.label).toBe('10 runs');
		expect(runs.achievements[5]!.label).toBe('1000 runs');
	});
});

describe('computeAchievements from a ledger', () => {
	const entries: LedgerEntry[] = [
		entry({ date: '2026-11-01', distanceKm: 6, discipline: 'running' }),
		entry({ date: '2026-11-05', distanceKm: 6, discipline: 'running' }),
		entry({ date: '2026-11-03', distanceKm: 0, discipline: 'strength' }),
	];
	const result = computeAchievements({
		entries,
		plansCompleted: 1,
		planCompleteDate: '2026-12-31',
		planProgress: 0.5,
	});

	it('earns the first tier and dates it at the earliest completion', () => {
		const runs = cat(result, 'discipline-running');
		expect(runs.achievements[0]!.earned).toBe(true);
		expect(runs.achievements[0]!.unlockDate).toBe('2026-11-01');
		expect(runs.achievements[1]!.earned).toBe(false);
		expect(runs.achievements[1]!.fraction).toBeCloseTo(0.2);
	});

	it('marks the first unearned tier as in progress', () => {
		const runs = cat(result, 'discipline-running');
		const next = inProgressTier(runs);
		expect(next?.label).toBe('10 runs');
	});

	it('earns a distance tier when the cumulative distance crosses it', () => {
		const distance = cat(result, 'distance');
		const ten = distance.achievements.find((a) => a.target === 10)!;
		expect(ten.earned).toBe(true);
		expect(ten.unlockDate).toBe('2026-11-05');
		const fifty = distance.achievements.find((a) => a.target === 50)!;
		expect(fifty.earned).toBe(false);
	});

	it('earns the longest-run ladder by a single activity', () => {
		const max = cat(result, 'max-distance');
		const five = max.achievements.find((a) => a.target === 5)!;
		expect(five.earned).toBe(true);
		expect(five.unlockDate).toBe('2026-11-01');
		const half = max.achievements.find((a) => a.target === 21.0975)!;
		expect(half.earned).toBe(false);
	});

	it('earns the first plan tier and folds current progress into the next', () => {
		const plans = cat(result, 'plans');
		expect(plans.achievements[0]!.earned).toBe(true);
		expect(plans.achievements[0]!.unlockDate).toBe('2026-12-31');
		// One plan done plus half of the current plan toward the second.
		expect(plans.achievements[1]!.fraction).toBeCloseTo(0.75);
		expect(plans.achievements[1]!.earned).toBe(false);
	});
});
