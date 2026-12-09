/** Thin typed client for the Hono API. Same-origin: /api/* on the Worker. */
import type { CustomWorkout, CustomWorkoutDraft, GoalProfileData } from '@strideguide/shared';
import type { Prefs } from '@strideguide/shared/units';
import type { RecoverySignal, HealthDay, StretchPart } from '@strideguide/shared/plan';
import type { SessionWhy } from '@strideguide/shared';
import type { ClientActivity, ClientLog, CurrentPlan } from './plan';
import {
	cachePlan,
	cachedPlan,
	cachedUserId,
	clearCachedPlan,
	isOnline,
	outbox,
	planCacheStamp,
	queueLog,
	removeFromOutbox,
} from './offline';
import { reportClientError } from './clientErrors';

/** True when a failure looks like a lost connection rather than a server
 * rejection. A 4xx comes back as a plain Error carrying the server's message,
 * while a dropped connection rejects fetch with a TypeError. */
function isNetworkFailure(e: unknown): boolean {
	return e instanceof TypeError;
}

/** The windows the health drill-down can ask the API for. */
export type HealthMetricWindow = 7 | 30 | 90;
/** One day's value for a metric. */
export interface HealthMetricPoint {
	date: string;
	value: number;
}

/**
 * The load model's read-out: the current fitness, fatigue and form, plus what it
 * would ease or hold in the weeks ahead. Descriptive only, never a prediction.
 */
export interface LoadReadPayload {
	available: boolean;
	mode: 'off' | 'shadow' | 'advisory' | 'apply';
	readout: { fitness: number; fatigue: number; form: number; status: string } | null;
	readiness: { score: number; factors: string[] };
	weekIntents: {
		weekNumber: number;
		intent: 'ease' | 'hold';
		reason: string;
		note: string;
		form: number;
		targetFitness: number;
	}[];
	shadow: {
		weekNumber: number;
		fromVolumeKm: number;
		toVolumeKm: number;
		intent: string;
		reason: string;
	}[];
	points: { date: string; fitness: number; fatigue: number; form: number }[];
}

/** One sampled value for a metric. */
export interface HealthSamplePoint {
	time: string;
	value: number;
	unit: string | null;
}

/** A metric series with its newest point pulled out, for the card and the chart. */
export interface HealthMetricsPayload {
	available: boolean;
	windowDays: number;
	metrics: Record<string, { latest: HealthMetricPoint | null; series: HealthMetricPoint[] }>;
	samples: Record<string, { latest: HealthSamplePoint | null; series: HealthSamplePoint[] }>;
	/**
	 * Per metric, the mean of the previous window of the same length, so a card's
	 * change compares this period against the one before it. Absent when the
	 * earlier window has no reading for that metric.
	 */
	previous?: Record<string, number>;
}

/** One day's stored insight. `kind` is `empty` when nothing was worth flagging;
 * `stale` is true when the day's logs have moved since it was written, so the
 * card can offer a fresh read. */
export interface DayInsight {
	body: string;
	kind: 'insight' | 'empty';
	createdAt: string;
	stale: boolean;
}

/** The insight endpoint's answer: the stored read for a day, or null. */
export interface DayInsightPayload {
	insight: DayInsight | null;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
	let res: Response;
	try {
		res = await fetch(`/api${path}`, {
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			...init,
		});
	} catch (e) {
		// Offline is expected and already handled; only report a failure while online.
		if (isOnline()) reportClientError('api-network', `${init?.method ?? 'GET'} ${path}`, e);
		throw e;
	}
	if (!res.ok) {
		if (res.status >= 500) {
			reportClientError('api-5xx', `${res.status} ${init?.method ?? 'GET'} ${path}`);
		}
		// Surface the server's message when it sends one, so a form can show it.
		let message = `Something went wrong (${res.status}). Try again.`;
		try {
			const body = (await res.clone().json()) as { message?: string; error?: string };
			if (body?.message) message = body.message;
			else if (body?.error) message = body.error;
		} catch {
			// keep the generic message
		}
		throw new Error(message);
	}
	return (await res.json()) as T;
}

/** Like req, but for root-level routes (/connections) rather than /api. */
async function reqRoot<T>(path: string, init?: RequestInit): Promise<T> {
	let res: Response;
	try {
		res = await fetch(path, {
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			...init,
		});
	} catch (e) {
		if (isOnline()) reportClientError('api-network', `${init?.method ?? 'GET'} ${path}`, e);
		throw e;
	}
	if (!res.ok) {
		let message = `Something went wrong (${res.status}). Try again.`;
		try {
			const body = (await res.clone().json()) as { message?: string; error?: string };
			if (body?.message) message = body.message;
			else if (body?.error) message = body.error;
		} catch {
			// keep the generic message
		}
		throw new Error(message);
	}
	return (await res.json()) as T;
}

export interface ApiUser {
	id: string;
	email: string;
	name?: string | null;
	avatarUrl?: string | null;
}

/** One connector row on the Settings > Connections page. */
export interface ConnectionStatus {
	id: 'google-health';
	label: string;
	/** True when the server has this provider's OAuth client configured. */
	configured: boolean;
	connected: boolean;
	status: 'connected' | 'error' | null;
	lastSyncedAt: string | null;
	scopes: string | null;
}

/** The signed-in user's admin state, for showing or hiding the Settings entry. */
export interface AdminMe {
	isAdmin: boolean;
	isRoot: boolean;
}

/**
 * One row of the admin user list. Metadata only: no health values, log contents,
 * notes, RPE, run stats or routes.
 */
export interface AdminUser {
	id: string;
	email: string;
	createdAt: string | null;
	role: 'user' | 'admin';
	isRoot: boolean;
	disabled: boolean;
	deleted: boolean;
	goalProfileSlug: string | null;
	planCount: number;
	lastLogAt: string | null;
	connectionCount: number;
	connectionStatus: 'connected' | 'error' | null;
}

/** A query for the admin user list: paging, an optional email search, and
 * whether soft-deleted accounts are included. */
export interface AdminUsersQuery {
	limit?: number;
	offset?: number;
	q?: string;
	includeDeleted?: boolean;
}

/** One admin: a root admin from the server config, or an invited account. A
 * root admin may have no account yet, so the id can be null. */
export interface AdminListItem {
	id: string | null;
	email: string;
	isRoot: boolean;
	invitedBy: string | null;
	invitedAt: string | null;
}

/** The paged admin user list. */
export interface AdminUsersPage {
	users: AdminUser[];
	total: number;
	limit: number;
	offset: number;
}

/** One goal of an admin user detail. */
export interface AdminUserGoal {
	slug: string;
	targetDate: string | null;
	status: string;
	createdAt: string | null;
}

/** One plan of an admin user detail. */
export interface AdminUserPlan {
	version: number;
	generatedAt: string | null;
	weekCount: number;
	status: string;
}

/** A user's logs, as a count and a date range only. */
export interface AdminUserLogSummary {
	count: number;
	earliest: string | null;
	latest: string | null;
}

/** One connection of an admin user detail. */
export interface AdminUserConnection {
	provider: string;
	status: string;
	lastSyncedAt: string | null;
	lastError: string | null;
}

/** Health metric coverage: rows and a date span, never a value. */
export interface AdminMetricCoverage {
	metric: string;
	rows: number;
	firstDate: string | null;
	lastDate: string | null;
}

/** One audit row that targets the user. */
export interface AdminAuditRow {
	id: string;
	actorId: string;
	action: string;
	targetType: string;
	targetId: string | null;
	detail: unknown;
	createdAt: string | null;
}

/**
 * One user's metadata-only admin detail. No health values, log contents, notes,
 * RPE, run stats or routes.
 */
export interface AdminUserDetail {
	id: string;
	email: string;
	createdAt: string | null;
	role: 'user' | 'admin';
	isRoot: boolean;
	disabled: boolean;
	disabledAt: string | null;
	deleted: boolean;
	deletedAt: string | null;
	goals: AdminUserGoal[];
	plans: AdminUserPlan[];
	logs: AdminUserLogSummary;
	connections: AdminUserConnection[];
	healthCoverage: AdminMetricCoverage[];
	actions: AdminAuditRow[];
}

/** One recent error row, as the admin ops summary shows it. */
export interface AdminErrorRow {
	at: string | null;
	name: string | null;
	message: string | null;
	path: string | null;
	method: string | null;
}

/** One rate-limit window: the key, the count used, its limit, and the window span. */
export interface AdminRateLimitRow {
	key: string;
	used: number;
	limit: number | null;
	windowStart: string | null;
	windowEnd: string | null;
}

/** Operational metadata for the admin view. No user content. */
export interface AdminOps {
	appErrors: { recentCount: number; items: AdminErrorRow[] };
	clientErrors: { recentCount: number; items: AdminErrorRow[] };
	rateLimits: {
		keys: number;
		totalCount: number;
		newestWindowStart: string | null;
		items: AdminRateLimitRow[];
	};
}

/** One load model row, across accounts. A row with no week means no change. */
export interface AdminLoadShadowDecision {
	planId: string;
	email: string;
	at: string | null;
	mode: string | null;
	weekNumber: number | null;
	intent: string | null;
	fromVolumeKm: number | null;
	toVolumeKm: number | null;
	reason: string | null;
	fitness: number | null;
	fatigue: number | null;
	form: number | null;
}

/** The cross-user load view for the admin page. Metadata only. */
export interface AdminLoadShadow {
	summary: {
		plans: number;
		users: number;
		records: number;
		ease: number;
		hold: number;
		byMode: Record<string, number>;
	};
	decisions: AdminLoadShadowDecision[];
}

/** One thing a coach answer leaned on, named for the runner. */
export interface CoachSource {
	kind: 'plan' | 'logs' | 'activities' | 'trends' | 'knowledge';
	label: string;
}

/**
 * The coach's answer for one message. `kind` is `answer` for a grounded reply,
 * `declined` when the question was out of scope, and `safety` when it was
 * redirected to a professional. A failed call resolves `ok: false` so the page
 * can show a rate limit apart from a plain failure.
 */
export type CoachReply =
	| {
			ok: true;
			reply: string;
			kind: 'answer' | 'declined' | 'safety';
			sources: CoachSource[];
			model?: string;
	  }
	| { ok: false; reason: 'rate_limited' | 'unavailable' };

export interface GeneratePlanInput {
	goalProfileSlug: string;
	targetDate?: string;
	startDate?: string;
	baseline?: {
		recentTimes?: Record<string, string>;
		weeklyKm?: number;
		experience?: 'beginner' | 'intermediate' | 'advanced';
		buildPreference?: 'ease-in' | 'steady' | 'ambitious';
		equipment?:
			| 'machines'
			| 'bodyweight'
			| 'bodyweight-dumbbells'
			| 'dumbbells'
			| 'barbell'
			| 'kettlebell'
			| 'bands'
			| 'both'
			| 'full-gym';
		equipmentItems?: ('machines' | 'dumbbells' | 'barbell' | 'kettlebell' | 'bands')[];
		strengthDays?: number;
		sessionMinutes?: number;
		flexibility?: { current: number; goal: number };
		/** Body parts the runner wants mobility to cover, from onboarding. */
		stretchParts?: StretchPart[];
		stretching?: 'after-runs' | 'rest-days' | 'both' | 'none';
		crossTraining?: string[];
		terrain?: 'flat' | 'hilly' | 'mixed';
		niggles?: string;
		/** Free-text notes from onboarding, passed through to the generation prompt. */
		notes?: string;
	};
	availableDays?: number[];
}

/** One move of a custom strength workout: sets of reps at a weight (kg). */
export interface CustomMoveBlock {
	machine: string;
	sets: { reps: number; weightKg: number }[];
}

/** A workout the runner composed themselves, sent to POST /plans/sessions. */
export interface CustomWorkoutInput {
	modality: 'running' | 'strength' | 'recovery';
	type: string;
	title: string;
	durationMin: number;
	summary: string;
	blocks?: CustomMoveBlock[];
	distanceKm?: number;
	notes?: string;
}

/**
 * The plan the server last reported, so an offline read only serves a cache that
 * is still that plan. Set on every successful `/plans/current` read and cleared
 * when a new plan is generated, so a stale countdown can never come back.
 */
let lastReportedPlan: { planId: string | null; generatedAt: string | null } | null = null;

export const api = {
	me: async (): Promise<ApiUser | null> => {
		const res = await fetch('/auth/me', { credentials: 'include' });
		// A real "not signed in" answer is a resolved null; anything else is a
		// failure the caller should see, so an offline or broken server does not
		// read as a sign-out.
		if (res.status === 401 || res.status === 403) return null;
		if (!res.ok) throw new Error(`Sign-in check failed (${res.status}).`);
		const data = (await res.json()) as {
			user: { uid: string; email: string; name?: string | null } | null;
		};
		if (!data.user) return null;
		return { id: data.user.uid, email: data.user.email, name: data.user.name ?? null };
	},

	login: () => {
		window.location.href = '/auth/google';
	},

	logout: async (): Promise<{ ok: boolean }> => {
		const res = await fetch('/auth/logout', {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
		});
		if (!res.ok) throw new Error(`logout failed ${res.status}`);
		return (await res.json()) as { ok: boolean };
	},

	profiles: () => req<{ profiles: GoalProfileData[] }>('/goals/profiles'),

	currentPlan: async (userId: string | null): Promise<CurrentPlan> => {
		try {
			const plan = await req<CurrentPlan>('/plans/current');
			lastReportedPlan = planCacheStamp(plan);
			cachePlan(userId, plan);
			return plan;
		} catch (e) {
			// Offline: serve the cache only when it is the plan the server last
			// reported, not an older one left behind by a rebuild.
			const cached = cachedPlan<CurrentPlan>(userId, lastReportedPlan);
			if (cached) return cached;
			throw e;
		}
	},

	generatePlan: async (body: GeneratePlanInput) => {
		const res = await req<{ planId: string; goalId: string; weeks: number; usedAi: boolean }>(
			'/plans/generate',
			{
				method: 'POST',
				body: JSON.stringify(body),
			},
		);
		// A new plan replaces any cached one; drop the old cache and stamp at once.
		clearCachedPlan();
		lastReportedPlan = null;
		return res;
	},

	/** Rebuild the weeks ahead from the runner's own logs and feedback. Optionally
	 * change the equipment first, for a strength-equipment change. */
	adaptPlan: (body?: {
		equipment?:
			| 'machines'
			| 'bodyweight'
			| 'bodyweight-dumbbells'
			| 'dumbbells'
			| 'barbell'
			| 'kettlebell'
			| 'bands'
			| 'both'
			| 'full-gym';
		equipmentItems?: ('machines' | 'dumbbells' | 'barbell' | 'kettlebell' | 'bands')[];
		gymPreset?: string;
		machineItems?: string[];
		/** A move the runner wants future circuits to prefer ("use this from now
		 * on" on a swap): folded into their favorites before the rebuild. */
		preferMove?: string;
		/** The runner's local civil date (yyyy-mm-dd), so the rebuild's past/future
		 * split uses their day, not the server's UTC day. */
		today?: string;
	}) =>
		req<{
			changed: boolean;
			changedFromWeek: number | null;
			swapped: { week: number; from: string; to: string }[];
		}>('/plans/adapt', { method: 'POST', body: JSON.stringify(body ?? {}) }).then((res) => {
			// The rebuild changed the plan, so the cached copy is no longer current.
			clearCachedPlan();
			lastReportedPlan = null;
			return res;
		}),

	/**
	 * Write the model's reason for the sessions the runner just opened, in one
	 * batch, and cache them. The opening weeks are written at creation; the rest
	 * are written here on demand. Returns the cached reason for every session asked
	 * about, so the caller shows the model's wording where it landed and the
	 * engine's structural why otherwise.
	 */
	generateSessionWhys: (sessionIds: string[]) =>
		req<{ whys: { sessionId: string; whyText: SessionWhy | null }[] }>('/plans/why', {
			method: 'POST',
			body: JSON.stringify({ sessionIds }),
		}),

	/** Add a library workout to a day, or remove one the user added. */
	addWorkout: (date: string, workoutId: string) =>
		req<{ session: { id: string } }>('/plans/sessions', {
			method: 'POST',
			body: JSON.stringify({ date, workoutId }),
		}),
	/** Add a workout the runner typed in themselves, on a day inside the plan. */
	addCustomWorkout: (date: string, custom: CustomWorkoutInput) =>
		req<{ session: { id: string } }>('/plans/sessions', {
			method: 'POST',
			body: JSON.stringify({ date, custom }),
		}),
	/** Add a workout the runner built in the composer, stored on their profile. */
	addSavedWorkout: (date: string, customWorkoutId: string) =>
		req<{ session: { id: string } }>('/plans/sessions', {
			method: 'POST',
			body: JSON.stringify({ date, customWorkoutId }),
		}),
	removeWorkout: (id: string) =>
		req<{ ok: boolean }>(`/plans/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

	/** The runner's own saved workouts: list, create, update and delete. */
	listCustomWorkouts: () => req<{ workouts: CustomWorkout[] }>('/workouts'),
	createCustomWorkout: (draft: CustomWorkoutDraft) =>
		req<{ workout: CustomWorkout }>('/workouts', { method: 'POST', body: JSON.stringify(draft) }),
	updateCustomWorkout: (id: string, draft: CustomWorkoutDraft) =>
		req<{ workout: CustomWorkout }>(`/workouts/${encodeURIComponent(id)}`, {
			method: 'PUT',
			body: JSON.stringify(draft),
		}),
	deleteCustomWorkout: (id: string) =>
		req<{ ok: boolean }>(`/workouts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

	/** Set or clear a session's started or skipped state, and its progress. */
	setSessionState: (id: string, state: 'started' | 'skipped' | null, progress?: string | null) =>
		req<{ ok: boolean }>(`/plans/sessions/${encodeURIComponent(id)}/state`, {
			method: 'POST',
			body: JSON.stringify({ state, progress }),
		}),

	/**
	 * Record or clear a session's per-session move swaps, keyed by the prescribed
	 * move name. An empty map clears the row. Follows the runner across devices,
	 * the way started and skipped do.
	 */
	setSessionMoveOverrides: async (id: string, overrides: Record<string, string>) => {
		const res = await req<{ ok: boolean; overrides: Record<string, string> }>(
			`/plans/sessions/${encodeURIComponent(id)}/moves`,
			{ method: 'POST', body: JSON.stringify({ overrides }) },
		);
		// Keep the offline plan cache in step, so a reload while offline shows the
		// swap the runner just saved rather than the plan before it.
		const userId = cachedUserId();
		const plan = cachedPlan<CurrentPlan>(userId, lastReportedPlan);
		if (plan) {
			const list = (plan.moveOverrides ?? []).filter((e) => e.sessionId !== id);
			if (Object.keys(overrides).length) list.push({ sessionId: id, overrides });
			cachePlan(userId, { ...plan, moveOverrides: list });
		}
		return res;
	},

	/** Save the runner's own note for a session, or clear it with an empty string. */
	setSessionNotes: (id: string, notes: string) =>
		req<{ ok: boolean; notes: string }>(`/plans/sessions/${encodeURIComponent(id)}/notes`, {
			method: 'PATCH',
			body: JSON.stringify({ notes }),
		}),

	/** Save a log; if offline, queue it and return an optimistic (pending) log. */
	log: async (body: unknown): Promise<{ log: unknown }> => {
		try {
			return await req<{ log: unknown }>('/logs', { method: 'POST', body: JSON.stringify(body) });
		} catch (e) {
			// Offline, or a connection that dropped while the browser still thought
			// it was online: queue it and hand back an optimistic log. A 4xx
			// validation error is left to surface, since retrying it never succeeds.
			if (!isOnline() || isNetworkFailure(e)) {
				const item = queueLog(body);
				const b = (body ?? {}) as Record<string, unknown>;
				return {
					log: {
						id: `local-${item.id}`,
						sessionId: (b.sessionId as string) ?? null,
						runStats: b.runStats ?? null,
						strengthSets: b.strengthSets ?? null,
						rpe: b.rpe ?? null,
						feedback: b.feedback ?? null,
						notes: b.notes ?? null,
						startedAt: (b.startedAt as string) ?? null,
						// The day a queued log counts on is read from startedAt when set,
						// else from createdAt, so stamp the moment it was written. Hours
						// later the flush replaces this with the server's own row.
						createdAt: Math.floor(Date.now() / 1000),
						pending: true,
					},
				};
			}
			throw e;
		}
	},

	/** Flush queued offline logs. Stops on the first failure (still offline). */
	flushOutbox: async (): Promise<{ sent: number; remaining: number }> => {
		let sent = 0;
		for (const item of outbox()) {
			try {
				await req('/logs', { method: 'POST', body: JSON.stringify(item.body) });
				removeFromOutbox([item.id]);
				sent++;
			} catch {
				break;
			}
		}
		return { sent, remaining: outbox().length };
	},

	/** Health connectors: which are set up on the server, and which are linked. */
	connections: () => reqRoot<{ providers: ConnectionStatus[] }>('/connections/list'),

	/** Where to send the browser to begin linking a provider. Pass a local return
	 * path to come back to it after connecting; the server validates it. */
	connectionConnectUrl: (provider: string, returnPath?: string) => {
		const base = `/connections/${provider}/start`;
		return returnPath ? `${base}?return=${encodeURIComponent(returnPath)}` : base;
	},

	disconnectConnection: (provider: string) =>
		reqRoot<{ ok: boolean }>(`/connections/${provider}/disconnect`, { method: 'POST' }),

	/** Run a manual sync for a connection. When a sync succeeded in the last ten
	 * minutes the server returns the stored result with cached: true instead of
	 * calling the provider again. synced is the number of records pulled. */
	syncConnection: (provider: string) =>
		reqRoot<{ synced: number; cached: boolean; lastSyncedAt: string }>(
			`/connections/${provider}/sync`,
			{ method: 'POST' },
		),

	/** Imported activities, each a completed workout on its own. */
	activities: () => req<{ activities: ClientActivity[]; logs: ClientLog[] }>('/activities'),

	/** Daily recovery context, when a connector has supplied any. */
	recovery: () =>
		req<{ available: boolean; signal: RecoverySignal | null; days: HealthDay[] }>('/recovery'),

	/** The stored insight for a day, if one was written, and whether the day's
	 * logs have moved since, so the card can offer to refresh it. */
	dayInsight: (date: string) =>
		req<DayInsightPayload>(`/insights?date=${encodeURIComponent(date)}`),
	/** Write the day's insight on request. Returns the stored text when the logs
	 * have not moved, so one generation covers the whole day's set. */
	generateDayInsight: (date: string) =>
		req<DayInsightPayload>('/insights', { method: 'POST', body: JSON.stringify({ date }) }),

	/**
	 * The fitness, fatigue and form the load model reads today, when the runner
	 * has it switched on. Descriptive only, computed on read from their own logs.
	 */
	loadRead: () => req<LoadReadPayload>('/plans/load'),

	/** Grouped daily metrics and point samples for the health card and drill-down charts. */
	healthMetrics: (windowDays: HealthMetricWindow = 30) =>
		req<HealthMetricsPayload>(`/health-metrics?window=${windowDays}`),

	getSettings: () => req<{ prefs: Prefs }>('/settings'),
	putSettings: (body: Partial<Prefs>) =>
		req<{ prefs: Prefs }>('/settings', { method: 'PUT', body: JSON.stringify(body) }),

	/** The signed-in user's admin state, checked once so Settings can show its
	 * admin entry. The admin routes themselves are guarded server-side. */
	adminMe: () => req<AdminMe>('/admin/me'),
	/** Paged, searchable metadata-only user list for the admin page. */
	adminUsers: (query: AdminUsersQuery = {}) => {
		const params = new URLSearchParams();
		if (query.limit != null) params.set('limit', String(query.limit));
		if (query.offset != null) params.set('offset', String(query.offset));
		if (query.q) params.set('q', query.q);
		if (query.includeDeleted) params.set('includeDeleted', '1');
		const qs = params.toString();
		return req<AdminUsersPage>(`/admin/users${qs ? `?${qs}` : ''}`);
	},
	/** One user's metadata-only detail. */
	adminUser: (id: string) => req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}`),

	/** The load model's shadow records across accounts, for the admin page. */
	adminLoadShadow: (query: { limit?: number } = {}) => {
		const params = new URLSearchParams();
		if (query.limit != null) params.set('limit', String(query.limit));
		const qs = params.toString();
		return req<AdminLoadShadow>(`/admin/load-shadow${qs ? `?${qs}` : ''}`);
	},
	/** Rebuild the user's plan from week one and return the refreshed detail. */
	adminRebuildPlan: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/rebuild-plan`, { method: 'POST' }),
	/** Sync the user's connections and return the refreshed detail. */
	adminSyncUser: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/sync`, { method: 'POST' }),
	/** Soft-disable the user (refused for a root admin, an admin, or self). */
	adminDisableUser: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/disable`, { method: 'POST' }),
	/** Re-enable a disabled user. */
	adminEnableUser: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/enable`, { method: 'POST' }),
	/** Soft delete: hide and block the account, keeping every row. */
	adminSoftDeleteUser: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/soft-delete`, { method: 'POST' }),
	/** Undo a soft delete. */
	adminRestoreUser: (id: string) =>
		req<AdminUserDetail>(`/admin/users/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
	/** Permanent delete. Irreversible, and refused for a root admin or self. */
	adminDeleteUser: (id: string) =>
		req<{ deleted: boolean; failed: string[] }>(`/admin/users/${encodeURIComponent(id)}`, {
			method: 'DELETE',
		}),
	/** The admins: root admins from config, plus invited accounts. */
	adminAdmins: () => req<{ admins: AdminListItem[] }>('/admin/admins'),
	/** Give an existing account admin access. The address must already have one. */
	adminInviteAdmin: (email: string) =>
		req<AdminUserDetail>('/admin/admins', { method: 'POST', body: JSON.stringify({ email }) }),
	/** Take admin access away. A root admin can never be removed. */
	adminRemoveAdmin: (id: string) =>
		req<{ removed: boolean }>(`/admin/admins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
	/** Operational error counts and a rate-limiter summary. */
	adminOps: () => req<AdminOps>('/admin/ops'),

	explanation: (type: string) =>
		req<{
			ref: string;
			summary: string;
			claims: {
				topic: string;
				claim: string;
				evidence?: string;
				confidence?: string;
				source?: string;
			}[];
			sources: {
				title: string;
				authors?: string;
				year?: number;
				venue?: string;
				doiUrl?: string;
			}[];
			kbVersion?: string;
		}>(`/explanations?type=${encodeURIComponent(type)}`),

	latestSummary: () =>
		req<{ summary: { id: string; kind: string; body: string; createdAt: string } | null }>(
			'/summaries',
		),

	/** Delete the account and everything in it, then sign out on the server. */
	deleteAccount: () => req<{ ok: boolean }>('/me', { method: 'DELETE' }),

	/**
	 * Ask the coach. Resolves a typed result rather than throwing, so the page
	 * can tell a rate limit apart from a real failure: `kind` says whether the
	 * reply is a grounded answer, an out-of-scope decline, or a safety redirect,
	 * and `sources` names what the answer leaned on.
	 */
	chat: async (message: string): Promise<CoachReply> => {
		try {
			const r = await req<{
				reply: string;
				kind?: 'answer' | 'declined' | 'safety';
				sources?: CoachSource[];
				model?: string;
			}>('/ai/chat', { method: 'POST', body: JSON.stringify({ message }) });
			return { ok: true, reply: r.reply, kind: r.kind ?? 'answer', sources: r.sources ?? [], model: r.model };
		} catch (e) {
			if (e instanceof Error && e.message === 'rate_limited') return { ok: false, reason: 'rate_limited' };
			return { ok: false, reason: 'unavailable' };
		}
	},
};
