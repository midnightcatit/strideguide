import { describe, expect, it } from 'vitest';
import { computeStats, DISCIPLINES, type LedgerEntry } from './stats';

function entry(partial: Partial<LedgerEntry>): LedgerEntry {
	return {
		id: partial.id ?? Math.random().toString(36).slice(2),
		date: partial.date ?? '2026-11-01',
		distanceKm: partial.distanceKm ?? 0,
		durationSec: partial.durationSec ?? 0,
		discipline: partial.discipline ?? 'running',
	};
}

describe('computeStats', () => {
	it('reads an empty ledger as zeros, never NaN', () => {
		const s = computeStats([]);
		expect(s.activities).toBe(0);
		expect(s.totalDistanceKm).toBe(0);
		expect(s.totalTimeSec).toBe(0);
		expect(s.longestRunKm).toBe(0);
		expect(s.byDiscipline).toHaveLength(DISCIPLINES.length);
		expect(s.byDiscipline.every((d) => d.count === 0)).toBe(true);
	});

	it('sums distance and time and finds the longest run', () => {
		const s = computeStats([
			entry({ distanceKm: 5.2, durationSec: 1500, discipline: 'running' }),
			entry({ distanceKm: 10, durationSec: 3000, discipline: 'running' }),
			entry({ distanceKm: 0, durationSec: 1200, discipline: 'strength' }),
		]);
		expect(s.activities).toBe(3);
		expect(s.totalDistanceKm).toBe(15.2);
		expect(s.totalTimeSec).toBe(5700);
		expect(s.longestRunKm).toBe(10);
	});

	it('counts completed work per discipline, in the shared order', () => {
		const s = computeStats([
			entry({ discipline: 'running' }),
			entry({ discipline: 'running' }),
			entry({ discipline: 'strength' }),
			entry({ discipline: 'mobility' }),
		]);
		const counts = Object.fromEntries(s.byDiscipline.map((d) => [d.key, d.count]));
		expect(counts.running).toBe(2);
		expect(counts.strength).toBe(1);
		expect(counts.mobility).toBe(1);
		expect(counts.recovery).toBe(0);
		expect(s.byDiscipline.map((d) => d.key)).toEqual(DISCIPLINES.map((d) => d.key));
	});
});
