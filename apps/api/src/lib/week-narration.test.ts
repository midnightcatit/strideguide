import { expect, it } from 'vitest';
import type { PlannedWeek } from '@strideguide/shared/plan';
import type { Env } from '../env';
import type { Db } from '../db';
import { schema } from '../db';
import {
	buildWeekNarrationPrompt,
	gateWeekNarration,
	gateWeekNarrationDetail,
	generateWeekNarrations,
	narrateAndStoreWeeks,
	parseWeekNarrationReply,
	templateWeekNarration,
	weekFactsFromPlan,
	weekModelFacts,
	type WeekNarrationFacts,
} from './week-narration';

/** A stub Env whose Workers AI binding is whatever the test hands it. */
function envWithAi(run: (model: unknown, opts: unknown) => Promise<unknown>): Env {
	return { AI: { run } } as unknown as Env;
}

/** A planned week whose running volume is the sum of its sessions' distances. */
function week(
	weekNumber: number,
	phase: string,
	sessions: { type: string; title: string; day: number; km?: number }[],
	startDate = `2026-01-${String(4 + (weekNumber - 1) * 7).padStart(2, '0')}`,
): PlannedWeek {
	return {
		weekNumber,
		phase,
		focus: '',
		startDate,
		endDate: startDate,
		targetVolumeKm: sessions.reduce((sum, s) => sum + (s.km ?? 0), 0),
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

// Week volumes (sum of running sessions): 30, 34, 30. Peak long run 12.
const plan: PlannedWeek[] = [
	week(1, 'base', [
		{ type: 'easy', title: 'Easy run', day: 0, km: 20 },
		{ type: 'long', title: 'Long run', day: 5, km: 10 },
	]),
	week(2, 'build', [
		{ type: 'easy', title: 'Easy run', day: 0, km: 22 },
		{ type: 'tempo', title: 'Tempo run', day: 2 },
		{ type: 'long', title: 'Long run', day: 5, km: 12 },
	]),
	week(3, 'build', [
		{ type: 'easy', title: 'Easy run', day: 0, km: 19 },
		{ type: 'long', title: 'Long run', day: 5, km: 11 },
	]),
];

it('reads a plan into per-week facts, keyed on the long run and quality days', () => {
	const facts = weekFactsFromPlan(plan, { goalName: 'Half marathon' });
	expect(facts).toHaveLength(3);
	expect(facts[0]!.keySessions.map((s) => s.title)).toEqual(['Long run']);
	expect(facts[1]!.keySessions.map((s) => s.title)).toEqual(['Tempo run', 'Long run']);
	// Volume comes from the sessions, so a plan whose totals were never stored
	// still reports each week's load.
	expect(facts[0]!.volumeKm).toBe(30);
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

it('counts a race week as week zero and a race at the next week start as one', () => {
	// The race clause reads the whole weeks to the race. Rounding used to call a
	// race six days out a week away, when it sits inside the current week.
	const start = '2026-01-04';
	const day = (offset: number) => {
		const d = new Date(`${start}T00:00:00Z`);
		d.setUTCDate(d.getUTCDate() + offset);
		return d.toISOString().slice(0, 10);
	};
	const at = (offset: number) =>
		weekFactsFromPlan(
			[week(1, 'peak', [{ type: 'long', title: 'Long run', day: 5, km: 10 }], start)],
			{
				targetDate: day(offset),
			},
		)[0]!.weeksToRace;
	expect(at(-1)).toBe(-1);
	expect(at(0)).toBe(0);
	expect(at(6)).toBe(0);
	expect(at(7)).toBe(1);
});

it('builds facts from the complete plan, so a slice would read the wrong total', () => {
	const facts = weekFactsFromPlan(plan);
	// totalWeeks, the previous week's volume and the peak are read from the whole
	// sequence, not from the weeks a rebuild happened to touch.
	expect(facts[1]!.totalWeeks).toBe(3);
	expect(facts[1]!.prevVolumeKm).toBe(30);
	expect(facts[1]!.peakLongKm).toBe(12);
});

it('carries the writing rules in the prompt and the weeks in the user turn', () => {
	const facts = weekFactsFromPlan(plan);
	const { system, user } = buildWeekNarrationPrompt(facts);
	expect(system.length).toBeGreaterThan(200);
	expect(system).toMatch(/JSON array/i);
	expect(system).toMatch(/never invent/i);
	expect(system).toMatch(/practical focus/i);
	expect(user).toContain('Week');
	const start = user.indexOf('[');
	expect(JSON.parse(user.slice(start))).toHaveLength(3);
});

it('shows the model a unit-free view, so it has no distance to copy', () => {
	// The model is asked never to write a distance; handing it raw kilometres
	// invited it to do exactly that, and the gate then dropped the paragraph. The
	// model now sees the volume move and the long-run arc in words, with no
	// distance anywhere in the prompt it reads.
	const facts = weekFactsFromPlan(plan, { goalName: 'Half marathon' });
	const { user } = buildWeekNarrationPrompt(facts);
	const rows = JSON.parse(user.slice(user.indexOf('['))) as Record<string, unknown>[];
	expect(rows[1]).not.toHaveProperty('volumeKm');
	expect(rows[1]).not.toHaveProperty('prevVolumeKm');
	expect(rows[1]).not.toHaveProperty('longKm');
	expect(rows[1]).not.toHaveProperty('peakLongKm');
	expect(rows[1]).toHaveProperty('volumeMove');
	expect(user).not.toMatch(/\d+(\.\d+)?\s*(km|mi|kilometres?|kilometers?|miles?)\b/i);
	// The projection still carries the facts the model may use.
	const model = weekModelFacts(facts[1]!);
	expect(model.keySessions.map((s) => s.title)).toEqual(['Tempo run', 'Long run']);
	expect(model.weeksToRace).toBeUndefined();
});

it('names the rule that dropped a paragraph', () => {
	const facts = weekFactsFromPlan(plan)[1]!;
	expect(gateWeekNarrationDetail(facts, 'You will run about 12 km this week.')).toEqual({
		rejectedBy: 'distance',
	});
	expect(gateWeekNarrationDetail(facts, 'There are 4 hard days this week.')).toEqual({
		rejectedBy: 'number',
	});
	expect(gateWeekNarrationDetail(facts, '   ')).toEqual({ rejectedBy: 'empty' });
	expect(gateWeekNarrationDetail(facts, 'This build week adds a hard session.')).toEqual({
		text: 'This build week adds a hard session.',
	});
});

it('parses an array reply and marks a missing entry as null', () => {
	const reply = JSON.stringify(['One.', 'Two.']);
	expect(parseWeekNarrationReply(reply, 2)).toEqual(['One.', 'Two.']);
	expect(parseWeekNarrationReply(reply, 3)).toEqual(['One.', 'Two.', null]);
	expect(parseWeekNarrationReply('no array here', 2)).toBeNull();
});

it('keeps a grounded paragraph and drops one that bakes a unit or a new number', () => {
	const facts: WeekNarrationFacts = weekFactsFromPlan(plan)[1]!;
	expect(
		gateWeekNarration(facts, 'This build week adds a hard session and a longer long run.'),
	).toBe('This build week adds a hard session and a longer long run.');
	// A distance is rejected: the text is stored and read in either unit.
	expect(gateWeekNarration(facts, 'You will run about 12 km this week.')).toBeUndefined();
	// The same distance written in words is rejected too.
	expect(gateWeekNarration(facts, 'The long run covers twelve kilometres.')).toBeUndefined();
	// A number the week's own facts never carried is rejected, in digits or words.
	expect(gateWeekNarration(facts, 'There are 4 hard days this week.')).toBeUndefined();
	expect(gateWeekNarration(facts, 'You have thirteen hard sessions this week.')).toBeUndefined();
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
		const out = rows.map((_, i) =>
			i === 0 ? 'This week starts the base and keeps every run easy.' : '',
		);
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

it('retries a dropped call once before keeping the paragraphs', async () => {
	let calls = 0;
	const env = envWithAi(async (_model, opts) => {
		calls++;
		if (calls === 1) throw new Error('rate limited');
		const user = (opts as { messages: { role: string; content: string }[] }).messages.find(
			(m) => m.role === 'user',
		)!.content;
		const rows = JSON.parse(user.slice(user.indexOf('['))) as unknown[];
		return { response: JSON.stringify(rows.map(() => 'This base week keeps every run easy.')) };
	});
	const facts = weekFactsFromPlan(plan);
	const result = await generateWeekNarrations(env, facts);
	expect(calls).toBe(2);
	expect(result.usedAi).toBe(true);
	expect(result.narrations[0]).toBe('This base week keeps every run easy.');
});

it('reports why it fell back to the template, counted by rule', async () => {
	const env = envWithAi(async () => ({
		response: JSON.stringify(['You will run about 12 km this week.']),
	}));
	const facts = weekFactsFromPlan(plan);
	const result = await generateWeekNarrations(env, facts);
	expect(result.usedAi).toBe(true);
	expect(result.rejects).toEqual({ distance: 1 });
	expect(result.narrations[0]).toBe(templateWeekNarration(facts[0]!));
});

/* --------------------------- stale-pass guard ------------------------------ */

/**
 * The bound values of a drizzle condition, read off its SQL chunks. Enough to
 * evaluate the pass's conditional week write (`id = ? AND narration_revision = ?`)
 * in the fake db below.
 */
function sqlParams(node: unknown): unknown[] {
	const out: unknown[] = [];
	const walk = (n: unknown) => {
		if (n == null) return;
		if (Array.isArray(n)) {
			n.forEach(walk);
			return;
		}
		const c = n as { constructor?: { name?: string }; value?: unknown; queryChunks?: unknown };
		if (c.constructor?.name === 'Param') {
			out.push(c.value);
			return;
		}
		if (c.queryChunks) walk(c.queryChunks);
	};
	walk(node);
	return out;
}

/**
 * A fake db that models the two writes the pass makes: the conditional week
 * write (applied only while the week's revision is unchanged) and the plan's
 * params write. It lets a test move a week's revision mid-call to stand in for a
 * rebuild landing during the model call.
 */
function narrationDb(state: {
	revisions: Record<string, number>;
	params: Record<string, unknown>;
	writes: Record<string, string>;
}): Db {
	return {
		select: () => ({
			from: (table: unknown) => ({
				where: () => {
					const rows = async () => {
						if (table === schema.planWeeks) {
							return Object.entries(state.revisions).map(([id, narrationRevision]) => ({
								id,
								narrationRevision,
							}));
						}
						if (table === schema.plans) return [{ params: state.params }];
						return [];
					};
					return {
						then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
							rows().then(res, rej),
						limit: () => rows(),
					};
				},
			}),
		}),
		update: (table: unknown) => ({
			set: (values: Record<string, unknown>) => ({
				where: async (cond: unknown) => {
					if (table === schema.planWeeks) {
						const [id, revision] = sqlParams(cond) as [string, number];
						if (
							(state.revisions[id] ?? 0) === revision &&
							typeof values.narrationText === 'string'
						) {
							state.writes[id] = values.narrationText;
						}
					} else if (table === schema.plans && values.params) {
						Object.assign(state.params, values.params);
					}
				},
			}),
		}),
		insert: () => ({ values: async () => [] }),
	} as unknown as Db;
}

const oneFacts: WeekNarrationFacts = weekFactsFromPlan(plan)[0]!;

it('writes a paragraph and marks the plan ready on a normal pass', async () => {
	const state = {
		revisions: { w1: 0 },
		params: { narrationState: 'pending', narrationToken: 't1' },
		writes: {} as Record<string, string>,
	};
	const env = envWithAi(async () => ({
		response: JSON.stringify(['This base week keeps every run easy.']),
	}));
	await narrateAndStoreWeeks(env, narrationDb(state), 'p1', [{ id: 'w1', facts: oneFacts }], {
		token: 't1',
	});
	expect(state.writes.w1).toBe('This base week keeps every run easy.');
	expect(state.params.narrationState).toBe('ready');
});

it('refuses to write a paragraph over a week that changed after its facts were read', async () => {
	const state = {
		revisions: { w1: 0 as number },
		params: { narrationState: 'pending', narrationToken: 't1' },
		writes: {} as Record<string, string>,
	};
	// The rebuild lands during the model call: the week's revision moves on.
	const env = envWithAi(async () => {
		state.revisions.w1 = 1;
		return { response: JSON.stringify(['This week eases back after the rebuild.']) };
	});
	await narrateAndStoreWeeks(env, narrationDb(state), 'p1', [{ id: 'w1', facts: oneFacts }], {
		token: 't1',
	});
	expect(state.writes.w1).toBeUndefined();
});

it('does not mark the plan ready when a newer pass owns the token', async () => {
	const state = {
		revisions: { w1: 0 },
		params: { narrationState: 'pending', narrationToken: 't2' },
		writes: {} as Record<string, string>,
	};
	const env = envWithAi(async () => ({ response: JSON.stringify(['A base week.']) }));
	await narrateAndStoreWeeks(env, narrationDb(state), 'p1', [{ id: 'w1', facts: oneFacts }], {
		token: 't1',
	});
	expect(state.params.narrationState).toBe('pending');
});
