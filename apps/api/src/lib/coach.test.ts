import { afterEach, expect, it, vi } from 'vitest';
import {
	buildCoachContext,
	buildCoachMessages,
	classifyScope,
	SCOPE_CONFIDENCE,
	SCOPE_REPLY,
	shouldDecline,
	type CoachInput,
} from './coach';

function ok(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' },
	});
}

afterEach(() => vi.unstubAllGlobals());

it('maps a scope choice answer to a typed result with its confidence', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () =>
			ok({
				answers: {
					scope: {
						type: 'choice',
						choice: 'off_topic',
						confidence: 0.8,
						probabilities: { in_scope: 0.2, off_topic: 0.8 },
					},
				},
			}),
		),
	);
	expect(await classifyScope({ OPENROUTER_API_KEY: 'k' }, 'write me a poem')).toEqual({
		scope: 'off_topic',
		confidence: 0.8,
	});
});

it('returns null without a key, so the coach answers as usual', async () => {
	const fetchSpy = vi.fn();
	vi.stubGlobal('fetch', fetchSpy);
	expect(await classifyScope({}, 'how do I taper')).toBeNull();
	expect(fetchSpy).not.toHaveBeenCalled();
});

it('declines only when an off-topic read is confident', () => {
	expect(shouldDecline({ scope: 'off_topic', confidence: 0.9 })).toBe(true);
	expect(shouldDecline({ scope: 'in_scope', confidence: 1 })).toBe(false);
	expect(shouldDecline({ scope: 'off_topic', confidence: SCOPE_CONFIDENCE - 0.01 })).toBe(false);
	expect(shouldDecline(null)).toBe(false);
});

it('states the boundary in a plain decline with no em dash', () => {
	expect(SCOPE_REPLY).not.toContain('\u2014');
	expect(SCOPE_REPLY).toContain('your training');
	expect(SCOPE_REPLY).toContain('your plan and sessions');
	expect(SCOPE_REPLY).toContain('how you are responding to training');
	expect(SCOPE_REPLY).toContain('this app');
});

it('turns a clear everyday question away through the scope read', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () =>
			ok({
				answers: {
					scope: {
						type: 'choice',
						choice: 'off_topic',
						confidence: 0.55,
						probabilities: { in_scope: 0.45, off_topic: 0.55 },
					},
				},
			}),
		),
	);
	const a = await classifyScope(
		{ OPENROUTER_API_KEY: 'k' },
		'how do I get my table into the house?',
	);
	expect(shouldDecline(a)).toBe(true);
});

it('still answers a genuine training question', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () =>
			ok({
				answers: {
					scope: {
						type: 'choice',
						choice: 'in_scope',
						confidence: 0.9,
						probabilities: { in_scope: 0.9, off_topic: 0.1 },
					},
				},
			}),
		),
	);
	const a = await classifyScope(
		{ OPENROUTER_API_KEY: 'k' },
		'how do I taper for my half marathon?',
	);
	expect(shouldDecline(a)).toBe(false);
});

it('declines a moderately confident off-topic read now that the threshold is lower', () => {
	// The threshold was lowered from 0.6, so a clear off-topic read the model is
	// only moderately sure of is still turned away.
	expect(SCOPE_CONFIDENCE).toBeLessThan(0.6);
	expect(shouldDecline({ scope: 'off_topic', confidence: 0.55 })).toBe(true);
});

const sampleInput: CoachInput = {
	goal: { profileSlug: 'half-marathon', targetDate: '2026-03-01' },
	today: '2026-01-07',
	weeks: [
		{
			weekNumber: 1,
			phase: 'base',
			startDate: '2026-01-05',
			endDate: '2026-01-11',
			sessions: [
				{ day: 0, modality: 'running', type: 'easy', distanceKm: 5, intensity: 'easy' },
				{ day: 2, modality: 'running', type: 'tempo', distanceKm: 8, intensity: 'hard' },
			],
		},
		{ weekNumber: 2, phase: 'base', startDate: '2026-01-12', endDate: '2026-01-18', sessions: [] },
		{ weekNumber: 3, phase: 'build', startDate: '2026-01-19', endDate: '2026-01-25', sessions: [] },
	],
	logs: [
		{ date: '2026-01-06', distanceKm: 5, paceSecPerKm: 330, rpe: 4 },
		{ date: '2026-01-03', distanceKm: 4, paceSecPerKm: 345, rpe: 5 },
		{ date: '2025-12-28', distanceKm: 3, paceSecPerKm: 350, rpe: 5 },
	],
	activities: [{ date: '2026-01-06', modality: 'running', type: 'run', distanceKm: 5, paceSecPerKm: 330 }],
	knowledge: [{ type: 'tempo', summary: 'Tempo work lifts the pace you can hold.' }],
};

it('grounds the facts in the plan, phases, current week, logs, activities and knowledge', () => {
	const { lines, sources } = buildCoachContext(sampleInput, 'metric');
	const text = lines.join('\n');
	expect(text).toContain('half-marathon');
	expect(text).toContain('race on 2026-03-01');
	expect(text).toContain('W1-2 base, W3 build');
	expect(text).toContain('Currently in week 1 of 3 (base)');
	// The current week's sessions are named on their real weekdays (Mon, Wed).
	expect(text).toContain('Mon easy 5 km easy');
	expect(text).toContain('Wed tempo 8 km hard');
	expect(text).toContain('Recent logged runs:');
	expect(text).toContain('Imported activities:');
	expect(text).toContain('Trends:');
	expect(text).toContain('Knowledge base (tempo): Tempo work lifts the pace you can hold.');
	expect(sources.map((s) => s.kind)).toEqual(['plan', 'logs', 'activities', 'trends', 'knowledge']);
	expect(sources[0]!.label).toContain('week 1');
});

it('quotes only figures the facts carried', () => {
	const { lines } = buildCoachContext(sampleInput, 'metric');
	const text = lines.join('\n');
	// The 9 km weekly total is the sum of the two recent logs, not an invented number.
	expect(text).toContain('9 km in the last 7 days');
	// No distance that was never supplied appears.
	expect(text).not.toMatch(/\b42 km\b/);
});

it('carries no facts and no sources when there is nothing to ground on', () => {
	const { lines, sources } = buildCoachContext(
		{ weeks: [], logs: [], activities: [], knowledge: [], today: '2026-01-07' },
		'metric',
	);
	expect(lines).toEqual([]);
	expect(sources).toEqual([]);
});

it('builds a grounded prompt with the writing rules, scope and the runner units', () => {
	const messages = buildCoachMessages(['Plan: 12 weeks.'], 'imperial');
	const system = messages[0]!.content;
	expect(system).toContain('No em dashes');
	expect(system).toContain('running and strength coach');
	expect(system).toContain('Answer only running and training questions');
	expect(system).toContain('Never invent a number');
	expect(system).toContain('miles, with pace per mile');
	const facts = messages.find((m) => m.content.startsWith('Facts about this runner:'));
	expect(facts?.content).toContain('Plan: 12 weeks.');
});
