import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { desc, eq, inArray } from 'drizzle-orm';
import { explanationRefFor } from '@strideguide/shared/plan';
import { DEFAULT_PREFS, type Units } from '@strideguide/shared/units';
import { schema } from '../db';
import { runAi } from '../lib/ai';
import {
	classifyRisk,
	DANGEROUS_REPLY,
	isDangerous,
	SAFETY_REPLY,
	shouldRedirect,
} from '../lib/coach-safety';
import {
	buildCoachContext,
	buildCoachMessages,
	classifyScope,
	SCOPE_REPLY,
	shouldDecline,
	type CoachInput,
	type CoachSource,
} from '../lib/coach';
import { sanitizeText } from '@strideguide/shared/writing';
import { checkRateLimit } from '../lib/rate-limit';
import type { AppBindings } from '../types';

const ai = new Hono<AppBindings>();

/** The most a coach reply may hold: a long one is trimmed to fit the card. */
const MAX_REPLY = 1500;

/** An ISO date (yyyy-mm-dd) from a stored timestamp, or null when there is none. */
function isoDay(value: Date | number | null | undefined): string | null {
	if (value == null) return null;
	const d = value instanceof Date ? value : new Date(value * 1000);
	return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

ai.post(
	'/chat',
	zValidator('json', z.object({ message: z.string().min(1).max(2000) })),
	async (c) => {
		const user = c.get('user')!;
		const rl = await checkRateLimit(c.env.DB, `ai:${user.id}`, 40, 3600);
		if (!rl.ok) return c.json({ error: 'rate_limited' }, 429, { 'Retry-After': '600' });

		const db = c.get('db');
		const message = c.req.valid('json').message;
		const today = new Date().toISOString().slice(0, 10);

		// A hard, cheap guard that runs before any model call and needs no key. A
		// request for something dangerous or illegal (weapons and explosives,
		// violence, self-harm, clear illegal acts) is refused here, deterministically,
		// rather than left to the model to turn away as off topic. It is the same
		// remit as the coach, enforced by rule.
		if (isDangerous(message)) {
			await db.insert(schema.aiJobs).values({
				id: crypto.randomUUID(),
				type: 'coach_chat',
				status: 'ok',
				modelUsed: 'danger-guard',
				latencyMs: 0,
			});
			return c.json({
				reply: DANGEROUS_REPLY,
				kind: 'refused',
				sources: [] as CoachSource[],
				model: 'danger-guard',
				provider: 'rule',
			});
		}

		// A typed safety read on the message, decided by Jev. Best-effort and
		// bounded: no key, a timeout or an invalid answer returns null, so the
		// coach answers as usual. Only a confident risk read replaces the reply,
		// and it is a plain line that points to a professional, not a diagnosis.
		const risk = await classifyRisk(c.env, message, {
			rateLimit: { db: c.env.DB, key: `jev:${user.id}`, limit: 40, windowSec: 3600 },
		});
		if (shouldRedirect(risk)) {
			await db.insert(schema.aiJobs).values({
				id: crypto.randomUUID(),
				type: 'coach_chat',
				status: 'ok',
				modelUsed: 'safety-classifier',
				latencyMs: 0,
			});
			return c.json({
				reply: SAFETY_REPLY,
				kind: 'safety',
				sources: [] as CoachSource[],
				model: 'safety-classifier',
				provider: 'typesafe',
			});
		}

		// A typed scope read: the coach answers running and training questions
		// about the runner's own plan and data, and turns anything else away here,
		// in the API, rather than leaving the model to police itself. Same
		// fallback rule as safety, so an unsure or unavailable read answers as usual.
		const scope = await classifyScope(c.env, message, {
			rateLimit: { db: c.env.DB, key: `jev:${user.id}`, limit: 40, windowSec: 3600 },
		});
		if (shouldDecline(scope)) {
			await db.insert(schema.aiJobs).values({
				id: crypto.randomUUID(),
				type: 'coach_chat',
				status: 'ok',
				modelUsed: 'scope-classifier',
				latencyMs: 0,
			});
			return c.json({
				reply: SCOPE_REPLY,
				kind: 'declined',
				sources: [] as CoachSource[],
				model: 'scope-classifier',
				provider: 'typesafe',
			});
		}

		// The coach speaks in the runner's own units, so the facts below are
		// formatted the same way the app shows them.
		const settingRows = await db
			.select()
			.from(schema.settings)
			.where(eq(schema.settings.userId, user.id))
			.limit(1);
		const units: Units = { ...DEFAULT_PREFS, ...(settingRows[0]?.prefs ?? {}) }.units;

		const input: CoachInput = { weeks: [], logs: [], activities: [], knowledge: [], today };

		const goals = await db
			.select()
			.from(schema.userGoals)
			.where(eq(schema.userGoals.userId, user.id))
			.orderBy(desc(schema.userGoals.createdAt))
			.limit(1);
		const goal = goals[0];
		if (goal) {
			input.goal = { profileSlug: goal.goalProfileSlug, targetDate: goal.targetDate };
			const plans = await db
				.select()
				.from(schema.plans)
				.where(eq(schema.plans.userGoalId, goal.id))
				.orderBy(desc(schema.plans.version))
				.limit(1);
			const plan = plans[0];
			if (plan) {
				const weeks = await db
					.select()
					.from(schema.planWeeks)
					.where(eq(schema.planWeeks.planId, plan.id))
					.orderBy(schema.planWeeks.weekNumber);
				const weekIds = weeks.map((w) => w.id);
				const sessions = weekIds.length
					? await db
							.select()
							.from(schema.sessionsPlan)
							.where(inArray(schema.sessionsPlan.planWeekId, weekIds))
					: [];
				input.weeks = weeks.map((w) => {
					const mapped = sessions
						.filter((s) => s.planWeekId === w.id)
						.map((s) => ({
							day: s.day,
							modality: s.modality,
							type: s.type,
							distanceKm: s.prescription?.targetDistanceKm ?? null,
							intensity: s.prescription?.intensity ?? null,
						}));
					const plannedKm = mapped.reduce((n, s) => n + (s.distanceKm ?? 0), 0);
					return {
						weekNumber: w.weekNumber,
						phase: w.phase,
						focus: w.focus,
						startDate: w.startDate,
						endDate: w.endDate,
						targetVolumeKm: plannedKm > 0 ? plannedKm : null,
						sessions: mapped,
					};
				});
				// One knowledge-base reference per distinct running session type in
				// the plan, capped so the fact block stays small and the prompt cheap.
				// Two types can share a reference, so keep the first type per ref.
				const types = [...new Set(sessions.filter((s) => s.modality === 'running').map((s) => s.type))];
				const byRef = new Map<string, string>();
				for (const t of types) {
					const ref = explanationRefFor(t);
					if (ref && !byRef.has(ref)) byRef.set(ref, t);
				}
				const refs = [...byRef.entries()].slice(0, 3);
				if (refs.length) {
					const rows = await db
						.select()
						.from(schema.explanations)
						.where(
							inArray(
								schema.explanations.refId,
								refs.map(([ref]) => ref),
							),
						);
					input.knowledge = refs
						.map(([ref, type]) => {
							const row = rows.find((x) => x.refId === ref);
							return row?.summary ? { type, summary: row.summary } : null;
						})
						.filter((x): x is { type: string; summary: string } => !!x);
				}
			}
		}

		const logRows = await db
			.select()
			.from(schema.logs)
			.where(eq(schema.logs.userId, user.id))
			.orderBy(desc(schema.logs.createdAt))
			.limit(12);
		input.logs = logRows
			.map((l) => {
				const day = isoDay(l.startedAt ?? l.createdAt);
				if (!day) return null;
				const rs = l.runStats;
				const strength = !rs?.distanceKm && Array.isArray(l.strengthSets) && l.strengthSets.length > 0;
				return {
					date: day,
					distanceKm: rs?.distanceKm ?? null,
					durationSec: rs?.durationSec ?? null,
					paceSecPerKm: rs?.avgPaceSecPerKm ?? null,
					rpe: l.rpe ?? null,
					strength: !!strength,
				};
			})
			.filter((x): x is NonNullable<typeof x> => !!x);

		const activityRows = await db
			.select()
			.from(schema.activities)
			.where(eq(schema.activities.userId, user.id))
			.orderBy(desc(schema.activities.startedAt))
			.limit(10);
		input.activities = activityRows
			.map((a) => {
				const day = isoDay(a.startedAt);
				if (!day) return null;
				return {
					date: day,
					modality: a.modality,
					type: a.type,
					distanceKm: a.distanceM != null ? a.distanceM / 1000 : null,
					paceSecPerKm: a.avgPaceSecPerKm,
				};
			})
			.filter((x): x is NonNullable<typeof x> => !!x);

		const context = buildCoachContext(input, units);
		const messages = buildCoachMessages(context.lines, units);
		messages.push({ role: 'user', content: message });

		// One retry on a dropped call, then a plain failure. A reply longer than the
		// card can hold is trimmed rather than shown running off the screen.
		let sawEmpty = false;
		for (let attempt = 0; attempt < 2; attempt++) {
			try {
				const result = await runAi(c.env, messages, { maxTokens: 600 });
				const text = sanitizeText(result.text).slice(0, MAX_REPLY).trim();
				if (!text) {
					sawEmpty = true;
					continue;
				}
				await db.insert(schema.aiJobs).values({
					id: crypto.randomUUID(),
					type: 'coach_chat',
					status: 'ok',
					modelUsed: result.model,
					latencyMs: 0,
				});
				return c.json({
					reply: text,
					kind: 'answer',
					sources: context.sources,
					model: result.model,
					provider: result.provider,
				});
			} catch {
				// Retry once; fall through to the failure reply after that.
			}
		}

		await db.insert(schema.aiJobs).values({
			id: crypto.randomUUID(),
			type: 'coach_chat',
			status: 'error',
			error: sawEmpty ? 'empty_reply' : 'ai_unavailable',
		});
		return c.json({ error: 'ai_unavailable' }, 503);
	},
);

export default ai;
