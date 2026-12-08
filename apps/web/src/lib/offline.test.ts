import { describe, expect, it } from 'vitest';
import { PLAN_CACHE_VERSION, planCacheEnvelope, planCacheStamp, planCacheUsable } from './offline';

/** A minimal `/plans/current` payload, with the plan row's id and generatedAt. */
const payload = {
	goal: null,
	plan: { id: 'p1', generatedAt: '2026-12-08T00:00:00.000Z', params: {} },
	weeks: [],
	logs: [],
};

describe('plan cache stamping', () => {
	it('reads the plan id and generatedAt off the payload', () => {
		expect(planCacheStamp(payload)).toEqual({
			planId: 'p1',
			generatedAt: '2026-12-08T00:00:00.000Z',
		});
	});

	it('reads a Date generatedAt as its ISO string', () => {
		expect(planCacheStamp({ plan: { id: 'p1', generatedAt: new Date('2026-12-08T00:00:00Z') } })).toEqual({
			planId: 'p1',
			generatedAt: '2026-12-08T00:00:00.000Z',
		});
	});

	it('stamps nulls when there is no plan yet', () => {
		expect(planCacheStamp({ plan: null })).toEqual({ planId: null, generatedAt: null });
		expect(planCacheStamp(null)).toEqual({ planId: null, generatedAt: null });
	});
});

describe('plan cache validity', () => {
	const raw = JSON.stringify(planCacheEnvelope(payload));

	it('keeps a current-format envelope', () => {
		expect(planCacheUsable(raw)).toEqual(payload);
	});

	it('drops an unversioned cache and an older format', () => {
		// The old cache was the bare payload, with no version stamp.
		expect(planCacheUsable(JSON.stringify(payload))).toBeNull();
		expect(planCacheUsable(JSON.stringify({ v: PLAN_CACHE_VERSION - 1, plan: payload }))).toBeNull();
		expect(planCacheUsable(JSON.stringify({ v: PLAN_CACHE_VERSION }))).toBeNull();
		expect(planCacheUsable('not json')).toBeNull();
		expect(planCacheUsable(null)).toBeNull();
	});

	it('drops a cache that is not the plan the server last reported', () => {
		expect(
			planCacheUsable(raw, { planId: 'p1', generatedAt: '2026-12-08T00:00:00.000Z' }),
		).toEqual(payload);
		expect(planCacheUsable(raw, { planId: 'p2' })).toBeNull();
		expect(planCacheUsable(raw, { generatedAt: '2027-01-01T00:00:00.000Z' })).toBeNull();
	});

	it('keeps the cache when the caller knows no plan yet', () => {
		expect(planCacheUsable(raw, null)).toEqual(payload);
		expect(planCacheUsable(raw, { planId: null, generatedAt: null })).toEqual(payload);
	});
});
