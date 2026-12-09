import { api } from './api';
import { getGoalProfile } from '@strideguide/shared/profiles';
import type { ClientLog, ClientSession, ClientWeek, CurrentPlan } from './plan';
import { localIso } from './plan';
import { ensureAuth, auth } from './auth.svelte';
import { hydrateSkipped } from './skipped.svelte';
import { hydrateStarted } from './started.svelte';
import { hydrateProgress } from './sessionProgress.svelte';
import { hydrateMoveOverrides } from './moveOverrides.svelte';

/** Shared plan state so Today and Week stay in sync (and we fetch once). */
export const store = $state<{
	plan: CurrentPlan | null;
	logs: ClientLog[];
	loaded: boolean;
	error: string | null;
}>({ plan: null, logs: [], loaded: false, error: null });

let inflight: Promise<void> | null = null;

/**
 * Load the plan once. A failure leaves `loaded` false and records `error`, so a
 * page can show the failure with a retry instead of caching the bad state as the
 * empty plan. Callers share one in-flight request.
 */
export async function ensurePlan(): Promise<void> {
	if (store.loaded) return;
	if (inflight) return inflight;
	inflight = run().finally(() => {
		inflight = null;
	});
	return inflight;
}

async function run(): Promise<void> {
	store.error = null;
	// Resolve the user first, so the offline plan cache is read and written under
	// the right account.
	await ensureAuth().catch(() => {});
	try {
		const plan = await api.currentPlan(auth.user?.id ?? null);
		store.plan = plan;
		store.logs = plan.logs ?? [];
		const states = plan.sessionStates ?? [];
		hydrateSkipped(states.filter((x) => x.state === 'skipped').map((x) => x.sessionId));
		hydrateStarted(states.filter((x) => x.state === 'started').map((x) => x.sessionId));
		hydrateProgress(states.map((x) => ({ sessionId: x.sessionId, progress: x.progress ?? null })));
		hydrateMoveOverrides(plan.moveOverrides ?? []);
		store.loaded = true;
	} catch (e) {
		store.error = e instanceof Error ? e.message : 'Could not load your plan.';
	}
}

export function reloadPlan(): Promise<void> {
	store.loaded = false;
	store.error = null;
	return ensurePlan();
}

/**
 * Re-read the plan without clearing the current view. Used where a page polls
 * for a piece of the plan that lands a moment later (the week paragraphs written
 * after generation): the plan already on screen stays until the fresh one lands,
 * so the page never flashes its loading state mid-poll.
 */
export async function refreshPlan(): Promise<void> {
	try {
		const plan = await api.currentPlan(auth.user?.id ?? null);
		store.plan = plan;
		store.logs = plan.logs ?? [];
	} catch {
		// Keep the plan already shown; the caller can poll again.
	}
}

export function upsertLog(log: ClientLog): void {
	if (log.sessionId) {
		store.logs = [...store.logs.filter((l) => l.sessionId !== log.sessionId), log];
	} else {
		// A standalone log (a goal day, or a run logged on its own) has no session
		// to key on. Replace the one already saved for the same day, so the day
		// holds a single result, and leave imported activities untouched.
		const day = log.startedAt ? localIso(new Date(log.startedAt)) : null;
		const kept = store.logs.filter((l) => {
			if (l.sessionId || l.source === 'import') return true;
			if (!day || !l.startedAt) return true;
			return localIso(new Date(l.startedAt)) !== day;
		});
		store.logs = [...kept, log];
	}
	if (store.plan) store.plan = { ...store.plan, logs: store.logs };
}

/**
 * Merge logs into the plan state by id, replacing one already held and adding a
 * new one. Used when a route returns the logs it just wrote (an imported
 * activity's standalone log), so the client sees them without a full plan read.
 */
export function mergeLogs(logs: ClientLog[]): void {
	if (!logs.length) return;
	const byId = new Map(store.logs.map((l) => [l.id, l]));
	for (const log of logs) byId.set(log.id, log);
	store.logs = [...byId.values()];
	if (store.plan) store.plan = { ...store.plan, logs: store.logs };
}

/** A session by id, across every week of the plan. */
export function findSession(id: string): ClientSession | undefined {
	for (const w of store.plan?.weeks ?? []) {
		const s = w.sessions.find((x) => x.id === id);
		if (s) return s;
	}
	return undefined;
}

/** The plan week a date falls in, if any. */
export function weekForDate(iso: string): ClientWeek | undefined {
	return (store.plan?.weeks ?? []).find(
		(w) => !!w.startDate && !!w.endDate && iso >= w.startDate && iso <= w.endDate,
	);
}

/** The plan week a session belongs to. */
export function weekForSession(session: ClientSession): ClientWeek | undefined {
	return (store.plan?.weeks ?? []).find((w) => w.sessions.some((s) => s.id === session.id));
}

/** The goal profile's display name, for the session eyebrow. */
export function planProfileName(): string {
	const slug = store.plan?.goal?.goalProfileSlug;
	if (!slug) return '';
	return getGoalProfile(slug)?.name ?? slug;
}

/** Store a saved note on the session, so a view that reads it sees the update. */
export function applySessionNotes(id: string, notes: string): void {
	for (const w of store.plan?.weeks ?? []) {
		const s = w.sessions.find((x) => x.id === id);
		if (s) {
			s.notes = notes;
			return;
		}
	}
}
