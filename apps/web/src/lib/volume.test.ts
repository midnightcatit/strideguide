import { describe, expect, it } from 'vitest';
import type { ClientLog, ClientSession, ClientWeek } from './plan';
import {
	loggedKmBySession,
	planWeekVolumes,
	volumeStanding,
	volumeTrend,
	volumeWindow,
	weekDoneKm,
	weekTargetKm,
	type WeekVolume,
} from './volume';

function session(id: string, over: Partial<ClientSession> = {}): ClientSession {
	return {
		id,
		day: 0,
		slot: null,
		modality: 'running',
		type: 'easy',
		title: null,
		purpose: null,
		prescription: null,
		durationMin: null,
		...over,
	};
}

function week(over: Partial<ClientWeek> & { id: string; weekNumber: number }): ClientWeek {
	return {
		phase: null,
		focus: null,
		summaryText: null,
		startDate: null,
		endDate: null,
		targetVolumeKm: null,
		sessions: [],
		...over,
	};
}

function log(
	sessionId: string | null,
	distanceKm?: number,
	createdAt: string | number | null = null,
): ClientLog {
	return {
		id: `log-${sessionId}-${String(createdAt)}`,
		sessionId,
		runStats: distanceKm === undefined ? null : { distanceKm },
		strengthSets: null,
		rpe: null,
		feedback: null,
		notes: null,
		createdAt,
	};
}

describe('loggedKmBySession', () => {
	it('keeps the newest distance for a session', () => {
		const km = loggedKmBySession([
			log('s1', 3, '2026-01-02T10:00:00Z'),
			log('s1', 5, '2026-01-03T10:00:00Z'),
		]);
		expect(km.get('s1')).toBe(5);
	});

	it('is order independent', () => {
		const km = loggedKmBySession([
			log('s1', 5, '2026-01-03T10:00:00Z'),
			log('s1', 3, '2026-01-02T10:00:00Z'),
		]);
		expect(km.get('s1')).toBe(5);
	});

	it('counts a session with no distance as zero', () => {
		const km = loggedKmBySession([log('s1', 3, 1), log('s1', undefined, 2)]);
		expect(km.get('s1')).toBe(0);
	});

	it('ignores logs with no session', () => {
		const km = loggedKmBySession([log(null, 9)]);
		expect(km.size).toBe(0);
	});
});

describe('weekTargetKm', () => {
	it('reads a positive target', () => {
		expect(weekTargetKm(week({ id: 'w', weekNumber: 1, targetVolumeKm: 30 }))).toBe(30);
	});

	it('treats a missing, zero or negative target as none', () => {
		expect(weekTargetKm(week({ id: 'w', weekNumber: 1 }))).toBe(0);
		expect(weekTargetKm(week({ id: 'w', weekNumber: 1, targetVolumeKm: 0 }))).toBe(0);
		expect(weekTargetKm(week({ id: 'w', weekNumber: 1, targetVolumeKm: -5 }))).toBe(0);
		expect(weekTargetKm(week({ id: 'w', weekNumber: 1, targetVolumeKm: Number.NaN }))).toBe(0);
	});
});

describe('weekDoneKm', () => {
	it('sums the running sessions only, rounded to a tenth', () => {
		const w = week({
			id: 'w',
			weekNumber: 1,
			sessions: [session('a'), session('b'), session('c', { modality: 'strength' })],
		});
		const km = new Map([
			['a', 5.14],
			['b', 3.26],
			['c', 99],
		]);
		expect(weekDoneKm(w, km)).toBe(8.4);
	});

	it('is zero when nothing is logged', () => {
		const w = week({ id: 'w', weekNumber: 1, sessions: [session('a')] });
		expect(weekDoneKm(w, new Map())).toBe(0);
	});
});

describe('planWeekVolumes', () => {
	const weeks = [
		week({
			id: 'w1',
			weekNumber: 1,
			phase: 'base',
			startDate: '2026-01-05',
			endDate: '2026-01-11',
			targetVolumeKm: 20,
			sessions: [session('a')],
		}),
		week({
			id: 'w2',
			weekNumber: 2,
			phase: 'build',
			startDate: '2026-01-12',
			endDate: '2026-01-18',
			targetVolumeKm: 25,
			sessions: [session('b')],
		}),
		week({
			id: 'w3',
			weekNumber: 3,
			phase: 'build',
			startDate: '2026-01-19',
			endDate: '2026-01-25',
			targetVolumeKm: 30,
			sessions: [session('c')],
		}),
	];

	it('marks the week holding today as current', () => {
		const volumes = planWeekVolumes(weeks, [], '2026-01-14');
		expect(volumes.map((v) => v.state)).toEqual(['past', 'current', 'upcoming']);
	});

	it('reads each week target, presence and logged distance', () => {
		const volumes = planWeekVolumes(weeks, [log('a', 12), log('b', 8)], '2026-01-14');
		expect(volumes[0]).toMatchObject({ targetKm: 20, hasTarget: true, doneKm: 12 });
		expect(volumes[1]).toMatchObject({ targetKm: 25, hasTarget: true, doneKm: 8 });
	});

	it('reports a week with no target as having none', () => {
		const volumes = planWeekVolumes(
			[week({ id: 'w', weekNumber: 1, startDate: '2026-01-05', endDate: '2026-01-11' })],
			[],
			'2026-01-06',
		);
		expect(volumes[0]).toMatchObject({ hasTarget: false, targetKm: 0 });
	});

	it('falls back to the start date plus six days when no end is stored', () => {
		const volumes = planWeekVolumes(
			[week({ id: 'w', weekNumber: 1, startDate: '2026-01-05' })],
			[],
			'2026-01-11',
		);
		expect(volumes[0].endDate).toBe('2026-01-11');
		expect(volumes[0].state).toBe('current');
	});
});

describe('volumeStanding', () => {
	it('says a week with no usable target has none', () => {
		expect(volumeStanding(12, 0)).toEqual({
			hasTarget: false,
			fraction: 0,
			percent: 0,
			remainingKm: 0,
		});
		expect(volumeStanding(12, Number.NaN).hasTarget).toBe(false);
		expect(volumeStanding(12, -3).hasTarget).toBe(false);
	});

	it('reads progress up to the target', () => {
		const standing = volumeStanding(12, 20);
		expect(standing.hasTarget).toBe(true);
		expect(standing.fraction).toBe(0.6);
		expect(standing.percent).toBe(60);
		expect(standing.remainingKm).toBe(8);
	});

	it('closes the bar at the target with nothing left', () => {
		const standing = volumeStanding(20, 20);
		expect(standing.fraction).toBe(1);
		expect(standing.percent).toBe(100);
		expect(standing.remainingKm).toBe(0);
	});

	it('caps the bar but reports the true share when over the target', () => {
		const standing = volumeStanding(25, 20);
		expect(standing.fraction).toBe(1);
		expect(standing.percent).toBe(125);
		expect(standing.remainingKm).toBe(0);
	});

	it('never goes negative', () => {
		const standing = volumeStanding(-4, 20);
		expect(standing.fraction).toBe(0);
		expect(standing.percent).toBe(0);
		expect(standing.remainingKm).toBe(20);
	});
});

describe('volumeTrend', () => {
	it('has no direction with fewer than two readings', () => {
		expect(volumeTrend([])).toEqual({ direction: 'none', deltaKm: 0 });
		expect(volumeTrend([5])).toEqual({ direction: 'none', deltaKm: 0 });
	});

	it('reads the newest against the one before it', () => {
		expect(volumeTrend([10, 13])).toEqual({ direction: 'up', deltaKm: 3 });
		expect(volumeTrend([13, 10])).toEqual({ direction: 'down', deltaKm: -3 });
		expect(volumeTrend([10, 10])).toEqual({ direction: 'level', deltaKm: 0 });
	});

	it('reads a change under a tenth of a kilometre as level', () => {
		expect(volumeTrend([10, 10.04]).direction).toBe('level');
	});

	it('ignores non-finite readings', () => {
		expect(volumeTrend([Number.NaN, 8, 12])).toEqual({ direction: 'up', deltaKm: 4 });
	});
});

describe('volumeWindow', () => {
	function vol(id: string, state: WeekVolume['state'], km = 0): WeekVolume {
		return {
			id,
			weekNumber: Number(id.replace(/\D/g, '')),
			phase: null,
			startDate: null,
			endDate: null,
			targetKm: 0,
			hasTarget: false,
			doneKm: km,
			state,
		};
	}

	it('takes the completed weeks before the current one and the weeks after', () => {
		const volumes = [vol('w1', 'past'), vol('w2', 'past'), vol('w3', 'current'), vol('w4', 'upcoming'), vol('w5', 'upcoming')];
		const window = volumeWindow(volumes, { recent: 6, upcoming: 3 });
		expect(window.current?.id).toBe('w3');
		expect(window.recent.map((v) => v.id)).toEqual(['w1', 'w2']);
		expect(window.upcoming.map((v) => v.id)).toEqual(['w4', 'w5']);
	});

	it('caps the recent window at the requested count', () => {
		const volumes = [vol('w1', 'past'), vol('w2', 'past'), vol('w3', 'past'), vol('w4', 'current')];
		const window = volumeWindow(volumes, { recent: 2, upcoming: 3 });
		expect(window.recent.map((v) => v.id)).toEqual(['w2', 'w3']);
	});

	it('reads a finished plan as no current week, ending at the last one', () => {
		const volumes = [vol('w1', 'past'), vol('w2', 'past'), vol('w3', 'past')];
		const window = volumeWindow(volumes, { recent: 2, upcoming: 3 });
		expect(window.current).toBeNull();
		expect(window.recent.map((v) => v.id)).toEqual(['w2', 'w3']);
		expect(window.upcoming).toEqual([]);
	});

	it('reads a plan that has not started as no current week, upcoming from the first', () => {
		const volumes = [vol('w1', 'upcoming'), vol('w2', 'upcoming'), vol('w3', 'upcoming')];
		const window = volumeWindow(volumes, { recent: 2, upcoming: 2 });
		expect(window.current).toBeNull();
		expect(window.recent).toEqual([]);
		expect(window.upcoming.map((v) => v.id)).toEqual(['w1', 'w2']);
	});
});
