import { describe, expect, it } from 'vitest';
import { personalRecords, RECORD_DISTANCES, type RecordActivity } from './records';

function rec(records: ReturnType<typeof personalRecords>, key: string) {
	const found = records.find((r) => r.key === key);
	if (!found) throw new Error(`no record ${key}`);
	return found;
}

describe('personalRecords', () => {
	it('leaves every distance unearned and timeless with no activities', () => {
		const records = personalRecords([]);
		expect(records).toHaveLength(RECORD_DISTANCES.length);
		for (const r of records) {
			expect(r.earned).toBe(false);
			expect(r.timeSec).toBeNull();
			expect(r.date).toBeNull();
		}
	});

	it('earns a distance at or past it, never below', () => {
		const activities: RecordActivity[] = [{ distanceKm: 5.2, durationSec: 1500 }];
		expect(rec(personalRecords(activities), '5k').earned).toBe(true);
		expect(rec(personalRecords(activities), '10k').earned).toBe(false);
		// A 5 mile run is 8.047 km; 8 km does not reach it.
		expect(rec(personalRecords([{ distanceKm: 8, durationSec: 2400 }]), '5mi').earned).toBe(false);
		expect(rec(personalRecords([{ distanceKm: 8.05, durationSec: 2400 }]), '5mi').earned).toBe(
			true,
		);
	});

	it('shows the fastest qualifying activity time', () => {
		const records = personalRecords([
			{ distanceKm: 5.2, durationSec: 1500 },
			{ distanceKm: 6, durationSec: 1440 },
			{ distanceKm: 4.9, durationSec: 1300 },
		]);
		expect(rec(records, '5k').timeSec).toBe(1440);
	});

	it('names the half and the marathon, and the rest by distance', () => {
		expect(rec(personalRecords([]), 'half').label).toBe('Half Marathon');
		expect(rec(personalRecords([]), 'marathon').label).toBe('Marathon');
		expect(rec(personalRecords([]), '10k').label).toBe('10K');
	});

	it('earns a half from a 21.1 km run but not a marathon', () => {
		const records = personalRecords([{ distanceKm: 21.1, durationSec: 7200 }]);
		expect(rec(records, 'half').earned).toBe(true);
		expect(rec(records, 'half').timeSec).toBe(7200);
		expect(rec(records, 'marathon').earned).toBe(false);
	});

	it('earns a distance with no recorded time rather than dropping it', () => {
		const records = personalRecords([{ distanceKm: 5, durationSec: null }]);
		expect(rec(records, '5k').earned).toBe(true);
		expect(rec(records, '5k').timeSec).toBeNull();
	});

	it('carries the day of the fastest qualifying activity', () => {
		const records = personalRecords([
			{ distanceKm: 5.2, durationSec: 1500, date: '2026-01-01' },
			{ distanceKm: 6, durationSec: 1440, date: '2026-02-01' },
			{ distanceKm: 4.9, durationSec: 1300, date: '2025-12-01' },
		]);
		expect(rec(records, '5k').timeSec).toBe(1440);
		expect(rec(records, '5k').date).toBe('2026-02-01');
	});

	it('leaves the day null when the fastest run carries none', () => {
		const records = personalRecords([{ distanceKm: 5, durationSec: 1500 }]);
		expect(rec(records, '5k').date).toBeNull();
	});

	it('leaves the day null when an earned distance has no time', () => {
		const records = personalRecords([{ distanceKm: 5, durationSec: null, date: '2026-03-01' }]);
		expect(rec(records, '5k').earned).toBe(true);
		expect(rec(records, '5k').timeSec).toBeNull();
		expect(rec(records, '5k').date).toBeNull();
	});
});
