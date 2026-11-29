import { expect, it } from 'vitest';
import type { PlannedWeek } from '@strideguide/shared/plan';
import type { Env } from '../env';
import {
	buildWeekNarrationPrompt,
	gateWeekNarration,
	generateWeekNarrations,
	parseWeekNarrationReply,
	templateWeekNarration,
	weekFactsFromPlan,
	type WeekNarrationFacts,
} from './week-narration';

/** A stub Env whose Workers AI binding is whatever the test hands it. */
function envWithAi(run: (model: unknown, opts: unknown) => Promise<unknown>): Env {
	return { AI: { run } } as unknown as Env;
}

/** A planned week with the given sessions, so the facts read as the plan's own shape. */
function week(
	weekNumber: number,
	phase: string,
	volumeKm: number,
	sessions: { type: string; title: string; day: number; km?: number }[],
): PlannedWeek {
	return {
		weekNumber,
		phase,
		focus: '',
		startDate: `2026-01-${String(4 + (weekNumber - 1) * 7).padStart(2, '0')}`,
		endDate: `2026-01-${String(10 + (weekNumber - 1) * 7).padStart(2, '0')}`,
		targetVolumeKm: volumeKm,
		sessions: sessions.map((s) => ({
			day: s.day,
			slot: 'AM',
			modality: 'running',
			type: s.type,
			title: s.title,
			purpose: '',
			prescription: { summary: '', ...(s.km != null ? { targetDistanceKm: s.km } : {}) },
			durationMin: 45,
		})),
	} as PlannedWeek;
}

const plan: PlannedWeek[] = [
	week(1, 'base', 30, [
		{ type: 'easy', title: 'Easy run', day: 0 },
		{ type: 'long', title: 'Long run', day: 5, km: 10 },
	]),
	week(2, 'build', 34, [
		{ type: 'easy', title: 'Easy run', day: 0 },
		{ type: 'tempo', title: 'Tempo run', day: 2 },
		{ type: 'long', title: 'Long run', day: 5, km: 12 },
	]),
	week(3, 'build', 30, [
		{ type: 'easy', title: 'Easy run', day: 0 },
		{ type: 'long', title: 'Long run', day: 5, km: 11 },
	]),
];

it('reads a plan into per-week facts, keyed on the long run and quality days', () => {
	const facts = weekFactsFromPlan(plan, { goalName: 'Half marathon' });
	expect(facts).toHaveLength(3);
	expect(facts[0]!.keySessions.map((s) => s.title)).toEqual(['Long run']);
	expect(facts[1]!.keySessions.map((s) => s.title)).toEqual(['Tempo run', 'Long run']);
	expect(facts[0]!.prevVolumeKm).toBeUndefined();
	expect(facts[1]!.prevVolumeKm).toBe(30);
	expect(facts[1]!.volumeKm).toBe(34);
	expect(facts[2]!.longRunDips).toBe(true);
	expect(facts[2]!.isLast).toBe(true);
	expect(facts[2]!.nextPhase).toBeUndefined();
	expect(facts[0]!.nextPhase).toBe('build');
	expect(facts[0]!.peakLongKm).toBe(12);
	expect(facts[0]!.goalName).toBe('Half marathon');
});

it('carries the writing rules in the prompt and the weeks in the user turn', () => {
	const facts = weekFactsFromPlan(plan);
	const { system, user } = buildWeekNarrationPrompt(facts);
	expect(system.length).toBeGreaterThan(200);
	expect(system).toMatch(/JSON array/i);
	expect(system).toMatch(/never invent/i);
	expect(user).toContain('Week');
	const start = user.indexOf('[');
	expect(JSON.parse(user.slice(start))).toHaveLength(3);
});

it('parses an array reply and marks a missing entry as null', () => {
	const reply = JSON.stringify(['One.', 'Two.']);
	expect(parseWeekNarrationReply(reply, 2)).toEqual(['One.', 'Two.']);
	expect(parseWeekNarrationReply(reply, 3)).toEqual(['One.', 'Two.', null]);
	expect(parseWeekNarrationReply('no array here', 2)).toBeNull();
});

it('keeps a grounded paragraph and drops one that bakes a unit or a new number', () => {
	const facts: WeekNarrationFacts = weekFactsFromPlan(plan)[1]!;
	expect(gateWeekNarration(facts, 'This build week adds a hard session and a longer long run.')).toBe(
		'This build week adds a hard session and a longer long run.',
	);
	// A distance is rejected: the text is stored and read in either unit.
	expect(gateWeekNarration(facts, 'You will run about 12 km this week.')).toBeUndefined();
	// A number the week's own facts never carried is rejected.
	expect(gateWeekNarration(facts, 'There are 4 hard days this week.')).toBeUndefined();
	// Empty is rejected.
	expect(gateWeekNarration(facts, '   ')).toBeUndefined();
});

it('names the phase, the key sessions and the next block in the template', () => {
	const facts = weekFactsFromPlan(plan)[0]!;
	const text = templateWeekNarration(facts);
	expect(text).toMatch(/base week/i);
	expect(text).toContain('Long run');
	expect(text).toMatch(/build block starts next week/i);
	expect(text).not.toMatch(/\d+\s*(km|mi)\b/i);
});

it('keeps a gated reply per week and falls back where the model stayed silent', async () => {
	const env = envWithAi(async (_model, opts) => {
		const user = (opts as { messages: { role: string; content: string }[] }).messages.find(
			(m) => m.role === 'user',
		)!.content;
		const rows = JSON.parse(user.slice(user.indexOf('['))) as WeekNarrationFacts[];
		// Echo a grounded paragraph for the first week only; leave the rest absent.
		const out = rows.map((_, i) => (i === 0 ? 'This week starts the base and keeps every run easy.' : ''));
		return { response: JSON.stringify(out) };
	});
	const facts = weekFactsFromPlan(plan);
	const result = await generateWeekNarrations(env, facts);
	expect(result.usedAi).toBe(true);
	expect(result.narrations).toHaveLength(3);
	expect(result.narrations[0]).toBe('This week starts the base and keeps every run easy.');
	// Weeks the model left blank keep the deterministic template, never empty.
	expect(result.narrations[1]).toBe(templateWeekNarration(facts[1]!));
	expect(result.narrations[2]).toBe(templateWeekNarration(facts[2]!));
});

it('falls back to the template for every week when the model is unavailable', async () => {
	const env = envWithAi(async () => {
		throw new Error('daily limit');
	});
	const facts = weekFactsFromPlan(plan);
	const result = await generateWeekNarrations(env, facts);
	expect(result.usedAi).toBe(false);
	expect(result.narrations).toEqual(facts.map(templateWeekNarration));
});
