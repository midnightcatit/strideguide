import { describe, expect, it } from 'vitest';
import type { ClientLog } from './plan';
import { logDayIso } from './progressLedger';

function log(over: Partial<ClientLog> = {}): ClientLog {
	return {
		id: 'log-1',
		sessionId: null,
		runStats: null,
		strengthSets: null,
		rpe: null,
		feedback: null,
		notes: null,
		...over,
	};
}

describe('logDayIso', () => {
	it('dates the log by the day the work happened, not the day it was saved', () => {
		const saved = log({ startedAt: '2026-11-01T12:00:00', createdAt: '2026-12-09T09:00:00' });
		expect(logDayIso(saved)).toBe('2026-11-01');
	});

	it('falls back to createdAt when the log carries no startedAt', () => {
		const manual = log({ startedAt: null, createdAt: '2026-12-09T09:00:00' });
		expect(logDayIso(manual)).toBe('2026-12-09');
	});
});
