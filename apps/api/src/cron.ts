import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from './db';
import type { Env } from './env';
import { runAi } from './lib/ai';
import { runConnectionSyncs } from './lib/sync';
import {
	gateGroundedText,
	GROUND_ONLY_FACTS,
	NO_DISTANCE_OR_PACE,
	NO_INVENTED_NUMBER,
	writingSystemPrompt,
} from '@strideguide/shared/prompt';

/**
 * Cron handlers (PLAN.md §6.3).
 *  0 7 * * *  nightly note
 *  0 8 * * 1  weekly review
 * Best-effort AI text with a deterministic fallback; always stored so it can be shown.
 */

/** The most a training note may hold: it is a nudge, not a paragraph. */
const MAX_NOTE_LEN = 300;

/**
 * Keep a model-written note only when it is grounded: within the length bound,
 * carrying no distance or pace, and stating no number but the session count it
 * was given. Runs the shared grounded gate (packages/shared/src/prompt.ts).
 * Returns the cleaned note, or undefined so the caller keeps the deterministic
 * one.
 */
export function gateTrainingNote(sessions: number, candidate: string): string | undefined {
	return gateGroundedText(candidate, {
		factsText: JSON.stringify({ sessions }),
		maxLength: MAX_NOTE_LEN,
		banUnits: true,
	}).text;
}

export async function handleScheduled(
	event: ScheduledController,
	env: Env,
	ctx: ExecutionContext,
): Promise<void> {
	const kind = event.cron === '0 8 * * 1' ? 'weekly' : 'nightly';
	ctx.waitUntil(runSummary(env, kind));
	ctx.waitUntil(runConnectionSyncs(env, getDb(env)));
}

async function runSummary(env: Env, kind: 'nightly' | 'weekly'): Promise<void> {
	const db = getDb(env);

	const users = await db
		.selectDistinct({ userId: schema.userGoals.userId })
		.from(schema.userGoals)
		.where(eq(schema.userGoals.status, 'active'));

	for (const { userId } of users) {
		try {
			const logs = await db
				.select()
				.from(schema.logs)
				.where(eq(schema.logs.userId, userId))
				.orderBy(desc(schema.logs.createdAt))
				.limit(7);
			const done = logs.length;
			const km =
				Math.round(logs.reduce((sum, l) => sum + (l.runStats?.distanceKm ?? 0), 0) * 10) / 10;

			let body =
				kind === 'weekly'
					? `You logged ${done} session${done === 1 ? '' : 's'} this week. Keep the easy days easy and the quality sessions honest.`
					: done
						? `${done} session${done === 1 ? '' : 's'} logged. Tomorrow's session is in your plan; keep the easy days genuinely easy.`
						: 'Nothing logged yet. Start with today\u2019s session.';

			// One retry on a dropped call; a reply the gate rejects keeps the
			// deterministic note, since the model did answer.
			for (let attempt = 0; attempt < 2; attempt++) {
				try {
					const res = await runAi(
						env,
						[
							{
								role: 'system',
								content: writingSystemPrompt({
									role: 'Stride, a running coach',
									job: 'Write one short training note for the runner.',
									grounded: [
										`The only fact you have is that the runner logged ${done} session${done === 1 ? '' : 's'} in the last week. Use no other number.`,
										GROUND_ONLY_FACTS,
										NO_INVENTED_NUMBER,
										NO_DISTANCE_OR_PACE,
									],
									contract: [
										'Reply with only the note, one or two plain sentences, nothing before or after it.',
									],
									rules: [
										'Keep it warm and brief. If nothing was logged, encourage a start rather than a scolding.',
									],
								}),
							},
							{
								role: 'user',
								content: `Write a short ${kind} note for a runner with ${done} sessions logged in the last week.`,
							},
						],
						{ maxTokens: 140 },
					);
					const note = gateTrainingNote(done, res.text);
					if (note) body = note;
					break;
				} catch {
					// Retry once on a dropped call; the deterministic note stands after that.
				}
			}

			await db.insert(schema.summaries).values({
				id: crypto.randomUUID(),
				userId,
				kind,
				body,
			});
			await db.insert(schema.aiJobs).values({
				id: crypto.randomUUID(),
				type: `${kind}_summary`,
				status: 'ok',
				latencyMs: 0,
			});
		} catch {
			// skip this user; a later run will retry
		}
	}
}
