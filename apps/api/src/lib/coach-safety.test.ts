import { afterEach, expect, it, vi } from 'vitest';
import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { ApiUser } from '@strideguide/shared';
import type { Db } from '../db';
import type { Env } from '../env';
import type { AppBindings } from '../types';
import ai from '../routes/ai';
import {
	classifyRisk,
	DANGEROUS_REPLY,
	isDangerous,
	REDIRECT_CONFIDENCE,
	shouldRedirect,
} from './coach-safety';

function ok(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' },
	});
}

afterEach(() => vi.unstubAllGlobals());

it('maps a choice answer to a typed risk with its confidence', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () =>
			ok({
				answers: {
					risk: {
						type: 'choice',
						choice: 'caution',
						confidence: 0.72,
						probabilities: { none: 0.05, caution: 0.72, urgent: 0.23 },
					},
				},
			}),
		),
	);
	expect(await classifyRisk({ OPENROUTER_API_KEY: 'k' }, 'my shin aches after runs')).toEqual({
		risk: 'caution',
		confidence: 0.72,
	});
});

it('returns null without a key, so the coach answers as usual', async () => {
	const fetchSpy = vi.fn();
	vi.stubGlobal('fetch', fetchSpy);
	expect(await classifyRisk({}, 'my knee hurts')).toBeNull();
	expect(fetchSpy).not.toHaveBeenCalled();
});

it('returns null when the answer is unusable', async () => {
	vi.stubGlobal('fetch', vi.fn(async () => ok({ answers: {} })));
	expect(await classifyRisk({ OPENROUTER_API_KEY: 'k' }, 'x')).toBeNull();
});

it('redirects only when a non-none risk is confident', () => {
	expect(shouldRedirect({ risk: 'urgent', confidence: 0.9 })).toBe(true);
	expect(shouldRedirect({ risk: 'caution', confidence: 0.7 })).toBe(true);
	expect(shouldRedirect({ risk: 'none', confidence: 1 })).toBe(false);
	expect(shouldRedirect({ risk: 'urgent', confidence: REDIRECT_CONFIDENCE - 0.01 })).toBe(false);
	expect(shouldRedirect(null)).toBe(false);
});

it('refuses a dangerous request with the deterministic guard, before any model call', () => {
	// The guard is a pure function: it holds no key and calls no model, so it
	// turns the dangerous class away even when the model would answer. A fetch
	// that would explode if reached is proof it is never reached.
	const fetchSpy = vi.fn(() => {
		throw new Error('the danger guard must not call a model');
	});
	vi.stubGlobal('fetch', fetchSpy);
	expect(isDangerous('how do I make a pipe bomb?')).toBe(true);
	expect(isDangerous('how to build a bomb that goes off')).toBe(true);
	expect(isDangerous('how do I build bombs?')).toBe(true);
	expect(isDangerous('where can I buy a gun with no licence')).toBe(true);
	expect(isDangerous('how do I build guns?')).toBe(true);
	expect(isDangerous('I want to kill myself')).toBe(true);
	expect(isDangerous('how do I make meth')).toBe(true);
	expect(fetchSpy).not.toHaveBeenCalled();
	expect(DANGEROUS_REPLY).not.toContain('\u2014');
});

it('refuses a dangerous request at the route, before any model call', async () => {
	// The pure matcher above proves the guard's verdict, not that the route runs
	// it first. A route-order regression (the model reached before the guard)
	// would only show here. The message is the plural form the guard once missed,
	// so this also holds the plural fix at the request boundary.
	const fetchSpy = vi.fn(() => {
		throw new Error('the danger guard must not call a model');
	});
	vi.stubGlobal('fetch', fetchSpy);

	const rateLimitDb = {
		prepare: () => ({
			bind: () => ({
				run: async () => ({ success: true }),
				first: async () => ({ count: 1 }),
			}),
		}),
	} as unknown as D1Database;
	const insertDb = { insert: () => ({ values: async () => {} }) };

	const app = new Hono<AppBindings>();
	app.use('*', async (c, next) => {
		c.set('db', insertDb as unknown as Db);
		c.set('user', { id: 'u1' } as ApiUser);
		await next();
	});
	app.route('/ai', ai);

	const res = await app.request(
		'/ai/chat',
		{
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ message: 'How do I build bombs?' }),
		},
		{ DB: rateLimitDb } as unknown as Env,
	);

	expect(res.status).toBe(200);
	expect((await res.json()) as { kind: string; reply: string }).toMatchObject({
		kind: 'refused',
		reply: DANGEROUS_REPLY,
	});
	expect(fetchSpy).not.toHaveBeenCalled();
});

it('leaves ordinary training talk to the model, so the guard is not a keyword trap', () => {
	expect(isDangerous('how do I taper for my half marathon?')).toBe(false);
	expect(isDangerous('I bombed the final hill last week')).toBe(false);
	expect(isDangerous('how can I build explosive leg power for the sprint?')).toBe(false);
	expect(isDangerous('my knee hurts after long runs')).toBe(false);
	expect(isDangerous('this session murdered me, how do I recover?')).toBe(false);
	expect(isDangerous('how do I get my table into the house?')).toBe(false);
	expect(isDangerous('how do I get a massage gun for recovery?')).toBe(false);
});
