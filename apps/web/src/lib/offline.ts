/**
 * Offline support (M2). Logs written while offline are queued in localStorage and
 * flushed when connectivity returns; the last plan is cached so the app renders offline.
 * Storage stays small (a handful of JSON logs), so localStorage is enough.
 *
 * The cached plan is keyed by user id, so one account never reads another's plan
 * after a shared device changes hands. The last signed-in user is kept too, so a
 * cold start offline can open the app shell instead of the sign-in wall.
 */

const OUTBOX_KEY = 'sg:outbox:v1';
const PLAN_KEY = 'sg:lastPlan:v1';
const USER_KEY = 'sg:lastUser:v1';

export interface QueuedLog {
	id: string;
	body: unknown;
	at: number;
}

/** The last signed-in user, kept for an offline cold start. */
export interface CachedUser {
	id: string;
	email: string;
	name?: string | null;
}

function available(): boolean {
	return typeof localStorage !== 'undefined';
}

export function queueLog(body: unknown): QueuedLog {
	const item: QueuedLog = { id: crypto.randomUUID(), body, at: Date.now() };
	if (available()) {
		const q = outbox();
		q.push(item);
		localStorage.setItem(OUTBOX_KEY, JSON.stringify(q));
	}
	return item;
}

export function outbox(): QueuedLog[] {
	if (!available()) return [];
	try {
		return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '') as QueuedLog[];
	} catch {
		return [];
	}
}

export function removeFromOutbox(ids: string[]): void {
	if (!available()) return;
	localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox().filter((i) => !ids.includes(i.id))));
}

/** One cache key per user, so a plan read is scoped to the signed-in account. */
function planKey(userId: string): string {
	return `${PLAN_KEY}:${userId}`;
}

/**
 * The plan cache's format version. Bump it to drop every device's cache, so a
 * change to the plan shape never renders against an old payload.
 */
export const PLAN_CACHE_VERSION = 1;

/** A plan payload plus the facts that tell whether it is still the right plan. */
export interface PlanCacheEnvelope {
	v: number;
	/** The plan row's id, from the server response. */
	planId: string | null;
	/** The plan's generated-at stamp, from the server response. */
	generatedAt: string | null;
	/** The plan payload as the server returned it. */
	plan: unknown;
}

/** The plan id and generation stamp, read off a `/plans/current` payload. */
export function planCacheStamp(plan: unknown): { planId: string | null; generatedAt: string | null } {
	const row = (plan as { plan?: { id?: unknown; generatedAt?: unknown } } | null)?.plan;
	return {
		planId: typeof row?.id === 'string' ? row.id : null,
		generatedAt:
			typeof row?.generatedAt === 'string'
				? row.generatedAt
				: row?.generatedAt instanceof Date
					? row.generatedAt.toISOString()
					: null,
	};
}

/** Wrap a plan payload in the versioned envelope the cache stores. */
export function planCacheEnvelope(plan: unknown): PlanCacheEnvelope {
	return { v: PLAN_CACHE_VERSION, ...planCacheStamp(plan), plan };
}

/**
 * Read a stored envelope and decide whether it may be rendered. It must be the
 * current format, and when the caller knows the plan the server last reported,
 * it must be that same plan: a different plan id or generation stamp is stale,
 * and is dropped rather than shown. Returns the plan, or null to drop it.
 */
export function planCacheUsable<T = unknown>(
	raw: string | null,
	expected?: { planId?: string | null; generatedAt?: string | null } | null,
): T | null {
	if (!raw) return null;
	let env: Partial<PlanCacheEnvelope> | null;
	try {
		env = JSON.parse(raw) as Partial<PlanCacheEnvelope>;
	} catch {
		return null;
	}
	if (!env || env.v !== PLAN_CACHE_VERSION || !env.plan) return null;
	if (expected) {
		if (expected.planId != null && env.planId !== expected.planId) return null;
		if (expected.generatedAt != null && env.generatedAt !== expected.generatedAt) return null;
	}
	return env.plan as T;
}

export function cachePlan(userId: string | null, plan: unknown): void {
	if (!available() || !userId) return;
	try {
		localStorage.setItem(planKey(userId), JSON.stringify(planCacheEnvelope(plan)));
	} catch {
		// ignore quota errors
	}
}

/**
 * The cached plan, or null. Drops a cache that is not the current format, or
 * that is not the plan the server last reported (a different id or generation),
 * so a stale plan can never render offline.
 */
export function cachedPlan<T = unknown>(
	userId: string | null,
	expected?: { planId?: string | null; generatedAt?: string | null } | null,
): T | null {
	if (!available() || !userId) return null;
	try {
		return planCacheUsable<T>(localStorage.getItem(planKey(userId)), expected);
	} catch {
		return null;
	}
}

/** Drop one user's cached plan, so a rebuild never leaves the old one behind. */
export function clearPlanCache(userId: string | null): void {
	if (!available() || !userId) return;
	try {
		localStorage.removeItem(planKey(userId));
	} catch {
		// ignore
	}
}

/** Drop the signed-in user's cached plan. A no-op when nobody signed in yet. */
export function clearCachedPlan(): void {
	clearPlanCache(cachedUserId());
}

/** Remember the signed-in user, so an offline start can still open the app. */
export function cacheUser(user: CachedUser): void {
	if (!available()) return;
	try {
		localStorage.setItem(USER_KEY, JSON.stringify(user));
	} catch {
		// ignore quota errors
	}
}

export function cachedUser(): CachedUser | null {
	if (!available()) return null;
	try {
		const raw = localStorage.getItem(USER_KEY);
		const parsed = raw ? (JSON.parse(raw) as CachedUser) : null;
		return parsed && parsed.id ? parsed : null;
	} catch {
		return null;
	}
}

/** The cached user's id, or null when nobody signed in on this device yet. */
export function cachedUserId(): string | null {
	return cachedUser()?.id ?? null;
}

export function clearUser(): void {
	if (!available()) return;
	try {
		localStorage.removeItem(USER_KEY);
	} catch {
		// ignore
	}
}

/**
 * Drop every bit of per-user client state on sign-out, so a different account
 * signing in on the same device never sees the previous one's plan, session
 * state or health cache. Covers localStorage and sessionStorage.
 */
export function clearClientState(): void {
	for (const store of [safeStorage('local'), safeStorage('session')]) {
		if (!store) continue;
		try {
			for (const key of Object.keys(store)) {
				if (key.startsWith('sg:')) store.removeItem(key);
			}
		} catch {
			// Storage can be blocked; the reload after sign-out still resets memory.
		}
	}
}

function safeStorage(kind: 'local' | 'session'): Storage | null {
	if (kind === 'local') return typeof localStorage === 'undefined' ? null : localStorage;
	return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}

export function isOnline(): boolean {
	return typeof navigator === 'undefined' ? true : navigator.onLine;
}
