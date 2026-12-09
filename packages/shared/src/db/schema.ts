import { sql } from 'drizzle-orm';
import {
	index,
	integer,
	primaryKey,
	real,
	sqliteTable,
	text,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { MODALITIES } from '../types';
import type { PlanParams, SessionPrescription, StoredRunStats, StrengthSet } from '../types';
import type { Prefs } from '../units';

/**
 * Stride data model (D1 / SQLite via Drizzle).
 * Mirrors PLAN.md section 8. JSON columns are stored as TEXT containing JSON.
 */

const createdAt = integer('created_at', { mode: 'timestamp' })
	.notNull()
	.default(sql`(unixepoch())`);

export const users = sqliteTable(
	'users',
	{
		id: text('id').primaryKey(),
		email: text('email').notNull(),
		googleSub: text('google_sub'),
		name: text('name'),
		avatarUrl: text('avatar_url'),
		/**
		 * Admin state for users who are not root admins. Root admins come from the
		 * ADMIN_EMAILS Worker var, never from this column, so a root admin cannot be
		 * demoted through the admin UI. This column only ever moves a user up to
		 * 'admin'; the default keeps everyone else a plain user.
		 */
		role: text('role', { enum: ['user', 'admin'] })
			.notNull()
			.default('user'),
		/** Who invited this user, and when. Reserved for a later invite phase. */
		invitedBy: text('invited_by'),
		invitedAt: integer('invited_at', { mode: 'timestamp' }),
		/**
		 * Soft-disable marker. A non-null value means the account is disabled: it
		 * cannot sign in and its sessions are refused. Memory is kept so a later
		 * enable or a permanent delete can tell a disabled account from an active
		 * one. Null means active.
		 */
		disabledAt: integer('disabled_at', { mode: 'timestamp' }),
		/**
		 * Soft-delete marker. A non-null value means the account is deleted: it is
		 * blocked exactly like a disabled one, hidden from the admin list unless
		 * deleted accounts are asked for, and restorable. Its rows stay until a
		 * permanent delete removes them.
		 */
		deletedAt: integer('deleted_at', { mode: 'timestamp' }),
		createdAt,
	},
	(t) => ({
		emailIdx: uniqueIndex('users_email_idx').on(t.email),
		googleSubIdx: uniqueIndex('users_google_sub_idx').on(t.googleSub),
	}),
);

export const authSessions = sqliteTable(
	'auth_sessions',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
		revokedAt: integer('revoked_at', { mode: 'timestamp' }),
		createdAt,
	},
	(t) => ({
		tokenHashIdx: uniqueIndex('auth_sessions_token_hash_idx').on(t.tokenHash),
		userIdx: index('auth_sessions_user_idx').on(t.userId),
	}),
);

export const goalProfiles = sqliteTable('goal_profiles', {
	slug: text('slug').primaryKey(),
	name: text('name').notNull(),
	description: text('description'),
	modalityMix: text('modality_mix', { mode: 'json' }),
	progressionRules: text('progression_rules', { mode: 'json' }),
	successMetrics: text('success_metrics', { mode: 'json' }),
	requiredInputs: text('required_inputs', { mode: 'json' }),
	sessionTypes: text('session_types', { mode: 'json' }),
	builtIn: integer('built_in', { mode: 'boolean' }).notNull().default(false),
	createdAt,
});

export const userGoals = sqliteTable(
	'user_goals',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/**
		 * The chosen goal profile. Referential integrity is enforced by triggers in
		 * migration 0016, not a SQLite FOREIGN KEY: adding one needs a table rebuild,
		 * and D1 runs each migration statement in an implicit transaction where
		 * `PRAGMA foreign_keys=OFF` is a no-op, so dropping the parent table would
		 * cascade into `plans` and delete every user's plan.
		 */
		goalProfileSlug: text('goal_profile_slug').notNull(),
		targetDate: text('target_date'),
		baseline: text('baseline', { mode: 'json' }),
		availableDays: text('available_days', { mode: 'json' }).$type<number[]>(),
		status: text('status', { enum: ['active', 'completed', 'archived'] })
			.notNull()
			.default('active'),
		createdAt,
	},
	(t) => ({
		userIdx: index('user_goals_user_idx').on(t.userId),
	}),
);

export const plans = sqliteTable(
	'plans',
	{
		id: text('id').primaryKey(),
		userGoalId: text('user_goal_id')
			.notNull()
			.references(() => userGoals.id, { onDelete: 'cascade' }),
		version: integer('version').notNull().default(1),
		generatedAt: integer('generated_at', { mode: 'timestamp' }),
		model: text('model'),
		params: text('params', { mode: 'json' }).$type<PlanParams>(),
		status: text('status', { enum: ['draft', 'active', 'superseded'] })
			.notNull()
			.default('active'),
		createdAt,
	},
	(t) => ({
		userGoalIdx: index('plans_user_goal_idx').on(t.userGoalId),
	}),
);

export const planWeeks = sqliteTable(
	'plan_weeks',
	{
		id: text('id').primaryKey(),
		planId: text('plan_id')
			.notNull()
			.references(() => plans.id, { onDelete: 'cascade' }),
		weekNumber: integer('week_number').notNull(),
		/** Plan phase for the week: base, build, peak, taper or recovery. */
		phase: text('phase'),
		focus: text('focus'),
		summaryText: text('summary_text'),
		/**
		 * The model-written paragraph for the week: why it is shaped this way and
		 * how it helps the runner reach the goal, grounded in the week's own data.
		 * Null until the plan finalises; the plan page falls back to the
		 * deterministic week reason while it is absent.
		 */
		narrationText: text('narration_text'),
		/**
		 * Bumped whenever a rebuild replaces the week. A narration pass reads this
		 * before it generates and writes only while it is unchanged, so a slow pass
		 * can never overwrite a rebuilt week's paragraph with stale prose.
		 */
		narrationRevision: integer('narration_revision').notNull().default(0),
		startDate: text('start_date'),
		endDate: text('end_date'),
	},
	(t) => ({
		planIdx: index('plan_weeks_plan_idx').on(t.planId),
		planWeekIdx: uniqueIndex('plan_weeks_plan_week_idx').on(t.planId, t.weekNumber),
	}),
);

export const sessionsPlan = sqliteTable(
	'sessions_plan',
	{
		id: text('id').primaryKey(),
		planWeekId: text('plan_week_id')
			.notNull()
			.references(() => planWeeks.id, { onDelete: 'cascade' }),
		day: integer('day').notNull(),
		slot: text('slot'),
		modality: text('modality', { enum: MODALITIES }).notNull(),
		type: text('type').notNull(),
		title: text('title'),
		purpose: text('purpose'),
		prescription: text('prescription', { mode: 'json' }).$type<SessionPrescription>(),
		durationMin: integer('duration_min'),
		explanationId: text('explanation_id'),
		/** The runner's own note for this session, kept so a later rebuild can read it. */
		notes: text('notes'),
	},
	(t) => ({
		weekIdx: index('sessions_plan_week_idx').on(t.planWeekId),
	}),
);

/**
 * Per-session state that is not part of the plan: skipped or started. Kept on the
 * server so it follows the user across devices; the client caches it per session.
 */
export const sessionStates = sqliteTable(
	'session_states',
	{
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		sessionId: text('session_id').notNull(),
		state: text('state', { enum: ['started', 'skipped'] }).notNull(),
		/** Where the user got to in the guided player, as JSON: { idx, elapsed }. */
		progress: text('progress'),
		updatedAt: integer('updated_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(t) => ({
		pk: primaryKey({ columns: [t.userId, t.sessionId] }),
	}),
);

/**
 * Per-session strength-move overrides, kept apart from the skipped/started row
 * so a swap stands on its own: a runner may swap a move without starting or
 * skipping the session. The map is keyed by the prescribed move name and holds
 * the chosen move name, so a swap follows the runner across devices and every
 * surface (the drill-in, the preview, the player and the log) reads the same
 * choice. A sibling table, not a column on session_states, so its own lifetime
 * never rides on the started/skipped state.
 */
export const sessionMoveOverrides = sqliteTable(
	'session_move_overrides',
	{
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		sessionId: text('session_id').notNull(),
		/** JSON map of prescribed move name to chosen move name. */
		overrides: text('overrides', { mode: 'json' })
			.$type<Record<string, string>>()
			.notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(t) => ({
		pk: primaryKey({ columns: [t.userId, t.sessionId] }),
	}),
);

export const exercises = sqliteTable(
	'exercises',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		modality: text('modality', { enum: ['running', 'strength', 'mobility', 'recovery'] }).notNull(),
		machine: text('machine'),
		muscleGroups: text('muscle_groups', { mode: 'json' }),
		formNotes: text('form_notes'),
		purpose: text('purpose'),
		whyFull: text('why_full'),
		researchRefs: text('research_refs', { mode: 'json' }),
		createdAt,
	},
	(t) => ({
		nameIdx: index('exercises_name_idx').on(t.name),
	}),
);

export const logs = sqliteTable(
	'logs',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		sessionId: text('session_id'),
		startedAt: integer('started_at', { mode: 'timestamp' }),
		endedAt: integer('ended_at', { mode: 'timestamp' }),
		runStats: text('run_stats', { mode: 'json' }).$type<StoredRunStats>(),
		strengthSets: text('strength_sets', { mode: 'json' }).$type<StrengthSet[]>(),
		rpe: real('rpe'),
		/** How the runner felt about the session, from a quick thumbs up or down. */
		feedback: text('feedback', { enum: ['up', 'down'] }),
		notes: text('notes'),
		source: text('source', { enum: ['manual', 'device', 'import'] })
			.notNull()
			.default('manual'),
		createdAt,
	},
	(t) => ({
		userIdx: index('logs_user_idx').on(t.userId),
		userStartedIdx: index('logs_user_started_idx').on(t.userId, t.startedAt),
		sessionIdx: index('logs_session_idx').on(t.sessionId),
	}),
);

export const researchSources = sqliteTable(
	'research_sources',
	{
		id: text('id').primaryKey(),
		title: text('title').notNull(),
		authors: text('authors'),
		year: integer('year'),
		venue: text('venue'),
		type: text('type'),
		doiUrl: text('doi_url'),
		retrievedAt: integer('retrieved_at', { mode: 'timestamp' }),
	},
	(t) => ({
		doiIdx: index('research_sources_doi_idx').on(t.doiUrl),
	}),
);

export const explanations = sqliteTable(
	'explanations',
	{
		id: text('id').primaryKey(),
		scope: text('scope', { enum: ['session', 'exercise', 'topic'] }).notNull(),
		refId: text('ref_id'),
		summary: text('summary'),
		full: text('full'),
		citationIds: text('citation_ids', { mode: 'json' }),
		model: text('model'),
		kbVersion: text('kb_version'),
		createdAt,
	},
	(t) => ({
		scopeRefIdx: index('explanations_scope_ref_idx').on(t.scope, t.refId),
	}),
);

export const aiJobs = sqliteTable(
	'ai_jobs',
	{
		id: text('id').primaryKey(),
		type: text('type').notNull(),
		status: text('status', { enum: ['pending', 'ok', 'error'] })
			.notNull()
			.default('pending'),
		modelUsed: text('model_used'),
		tokensIn: integer('tokens_in'),
		tokensOut: integer('tokens_out'),
		latencyMs: integer('latency_ms'),
		error: text('error'),
		createdAt,
	},
	(t) => ({
		typeIdx: index('ai_jobs_type_idx').on(t.type),
	}),
);

export const aiCache = sqliteTable('ai_cache', {
	cacheKey: text('cache_key').primaryKey(),
	response: text('response', { mode: 'json' }),
	model: text('model'),
	ttl: integer('ttl'),
	createdAt,
});

export const shares = sqliteTable(
	'shares',
	{
		id: text('id').primaryKey(),
		ownerUserId: text('owner_user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		viewerUserId: text('viewer_user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		scope: text('scope', { enum: ['calendar', 'progress', 'all'] })
			.notNull()
			.default('all'),
		status: text('status', { enum: ['pending', 'accepted', 'revoked'] })
			.notNull()
			.default('pending'),
		createdAt,
	},
	(t) => ({
		ownerIdx: index('shares_owner_idx').on(t.ownerUserId),
		viewerIdx: index('shares_viewer_idx').on(t.viewerUserId),
		ownerViewerIdx: uniqueIndex('shares_owner_viewer_idx').on(t.ownerUserId, t.viewerUserId),
	}),
);

export const nutritionLogs = sqliteTable(
	'nutrition_logs',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		date: text('date').notNull(),
		data: text('data', { mode: 'json' }),
		notes: text('notes'),
		createdAt,
	},
	(t) => ({
		userDateIdx: index('nutrition_logs_user_date_idx').on(t.userId, t.date),
	}),
);

export const sleepLogs = sqliteTable(
	'sleep_logs',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		date: text('date').notNull(),
		data: text('data', { mode: 'json' }),
		notes: text('notes'),
		createdAt,
	},
	(t) => ({
		userDateIdx: index('sleep_logs_user_date_idx').on(t.userId, t.date),
	}),
);

export const recoveryLogs = sqliteTable(
	'recovery_logs',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		date: text('date').notNull(),
		data: text('data', { mode: 'json' }),
		notes: text('notes'),
		createdAt,
	},
	(t) => ({
		userDateIdx: index('recovery_logs_user_date_idx').on(t.userId, t.date),
	}),
);

export const knowledgeBaseVersions = sqliteTable('knowledge_base_versions', {
	id: text('id').primaryKey(),
	tier: text('tier').notNull(),
	generatedAt: integer('generated_at', { mode: 'timestamp' }),
	refreshedBy: text('refreshed_by'),
	notes: text('notes'),
});

export const settings = sqliteTable('settings', {
	userId: text('user_id')
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	prefs: text('prefs', { mode: 'json' }).$type<Prefs>(),
});

/** Fixed-window rate limiting (per user or IP). */
export const rateLimits = sqliteTable('rate_limits', {
	key: text('key').primaryKey(),
	windowStart: integer('window_start').notNull(),
	count: integer('count').notNull().default(0),
});

/** Cron-generated coach notes (nightly / weekly). */
export const summaries = sqliteTable(
	'summaries',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		kind: text('kind').notNull(),
		body: text('body').notNull(),
		createdAt,
	},
	(t) => ({
		userIdx: index('summaries_user_idx').on(t.userId),
	}),
);

/**
 * A model-written read on one day's training, kept so opening the day again
 * shows the same text instead of writing a new one. One row per user and date.
 * `fingerprint` is a small hash of the day's logs at the moment it was written,
 * so a day whose logs changed is offered a fresh read rather than the stale one.
 */
export const dayInsights = sqliteTable(
	'day_insights',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/** Civil day in the runner's timezone, formatted YYYY-MM-DD. */
		date: text('date').notNull(),
		/** The insight text, already through the writing sanitizer. */
		body: text('body').notNull(),
		/**
		 * A written read, or the explicit empty state when nothing was worth
		 * flagging. Stored, not inferred, so the display styles the two apart.
		 */
		kind: text('kind', { enum: ['insight', 'empty'] })
			.notNull()
			.default('insight'),
		/** A small hash of the day's logs, so a changed day regenerates. */
		fingerprint: text('fingerprint').notNull(),
		createdAt,
	},
	(t) => ({
		userDateIdx: uniqueIndex('day_insights_user_date_idx').on(t.userId, t.date),
	}),
);

/**
 * A linked external account. One row per user and provider. Tokens are stored
 * encrypted (AES-GCM), never in the clear; the crypto lives in the API, so the
 * columns hold base64 ciphertext.
 */
export const connections = sqliteTable(
	'connections',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		provider: text('provider', { enum: ['google-health'] }).notNull(),
		/** The account's id at the provider, so a reconnect maps to the same person. */
		providerUserId: text('provider_user_id'),
		accessTokenEnc: text('access_token_enc'),
		refreshTokenEnc: text('refresh_token_enc'),
		/** Space or comma separated, as the provider returned it. */
		scopes: text('scopes'),
		tokenExpiresAt: integer('token_expires_at', { mode: 'timestamp' }),
		status: text('status', { enum: ['connected', 'error'] })
			.notNull()
			.default('connected'),
		lastSyncedAt: integer('last_synced_at', { mode: 'timestamp' }),
		/**
		 * Comma-separated data types that failed on the last sync, or null when the
		 * last run read every type. When any type is listed the watermark is held
		 * back, so the window it missed is re-read on the next run.
		 */
		lastSyncFailedTypes: text('last_sync_failed_types'),
		/**
		 * Set by a provider push notification to ask for a sync on the next cron
		 * pass. The webhook never fetches inline, so it only flips this marker.
		 */
		syncRequestedAt: integer('sync_requested_at', { mode: 'timestamp' }),
		createdAt,
		updatedAt: integer('updated_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(t) => ({
		userProviderIdx: uniqueIndex('connections_user_provider_idx').on(t.userId, t.provider),
	}),
);

/**
 * An activity pulled from a connector. Normalized to metric so it can be matched
 * against planned sessions; `raw` keeps the provider payload for a later reparse.
 */
export const activities = sqliteTable(
	'activities',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		provider: text('provider', { enum: ['google-health'] }).notNull(),
		/** The activity's id at the provider, unique per provider. */
		externalId: text('external_id').notNull(),
		modality: text('modality', { enum: MODALITIES }).notNull(),
		type: text('type'),
		startedAt: integer('started_at', { mode: 'timestamp' }).notNull(),
		durationSec: integer('duration_sec'),
		distanceM: real('distance_m'),
		avgPaceSecPerKm: real('avg_pace_sec_per_km'),
		avgHr: integer('avg_hr'),
		maxHr: integer('max_hr'),
		calories: integer('calories'),
		source: text('source'),
		route: text('route', { mode: 'json' }),
		raw: text('raw', { mode: 'json' }),
		sessionId: text('session_id').references(() => sessionsPlan.id, { onDelete: 'set null' }),
		matchConfidence: real('match_confidence'),
		/**
		 * Match lifecycle. Proposed until the runner confirms or rejects it, then
		 * confirmed (with session_id and match_confidence set) or rejected (kept so
		 * the same activity is not proposed again).
		 */
		matchState: text('match_state', { enum: ['proposed', 'confirmed', 'rejected'] })
			.notNull()
			.default('proposed'),
		createdAt,
	},
	(t) => ({
		providerExternalIdx: uniqueIndex('activities_provider_external_idx').on(
			t.provider,
			t.externalId,
		),
		userStartedIdx: index('activities_user_started_idx').on(t.userId, t.startedAt),
	}),
);

/**
 * One row per user, provider and civil day for the daily health metrics we pull
 * from a connector: resting heart rate, heart rate variability, sleep and steps.
 * Every column but the key is nullable, so a day with only steps stays valid and
 * a later sync never overwrites a field with a missing one.
 */
export const healthDaily = sqliteTable(
	'health_daily',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		provider: text('provider', { enum: ['google-health'] }).notNull(),
		/** Civil day in the user's timezone, formatted YYYY-MM-DD. */
		date: text('date').notNull(),
		restingHr: integer('resting_hr'),
		hrvMs: real('hrv_ms'),
		sleepMin: integer('sleep_min'),
		steps: integer('steps'),
		/** The provider payloads that fed this row, kept for a later reparse. */
		raw: text('raw', { mode: 'json' }),
		createdAt,
	},
	(t) => ({
		userProviderDateIdx: uniqueIndex('health_daily_user_provider_date_idx').on(
			t.userId,
			t.provider,
			t.date,
		),
	}),
);

/**
 * Long-form daily health metrics from a connector: one row per user, provider,
 * civil day and metric. The key is data, not a column, so adding a metric is a
 * new row and never a migration. Units are metric; display happens at the edge.
 */
export const healthMetrics = sqliteTable(
	'health_metrics',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		provider: text('provider', { enum: ['google-health'] }).notNull(),
		/** Civil day in the user's timezone, formatted YYYY-MM-DD. */
		date: text('date').notNull(),
		/** Stable metric key, for example `resting_hr` or `distance_m`. */
		metric: text('metric').notNull(),
		value: real('value').notNull(),
		/** The metric unit, kept for reference; presentation is the client's job. */
		unit: text('unit'),
		/** The provider payload that fed this row, kept for a later reparse. */
		raw: text('raw', { mode: 'json' }),
		createdAt,
	},
	(t) => ({
		userProviderDateMetricIdx: uniqueIndex('health_metrics_user_provider_date_metric_idx').on(
			t.userId,
			t.provider,
			t.date,
			t.metric,
		),
		userMetricDateIdx: index('health_metrics_user_metric_date_idx').on(t.userId, t.metric, t.date),
		// A window read filters by user and date range, so this lets it seek
		// straight to the range instead of scanning the user's whole history.
		userDateIdx: index('health_metrics_user_date_idx').on(t.userId, t.date),
	}),
);

/**
 * Sparse point samples a connector reports at an instant rather than a day
 * (weight, body fat, core temperature and the like). One row per user, provider,
 * metric and sample time; heart rate is aggregated into `health_metrics` instead,
 * since it arrives once a second.
 */
export const healthSamples = sqliteTable(
	'health_samples',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		provider: text('provider', { enum: ['google-health'] }).notNull(),
		metric: text('metric').notNull(),
		sampleTime: integer('sample_time', { mode: 'timestamp' }).notNull(),
		value: real('value').notNull(),
		unit: text('unit'),
		raw: text('raw', { mode: 'json' }),
		createdAt,
	},
	(t) => ({
		userProviderMetricTimeIdx: uniqueIndex('health_samples_user_provider_metric_time_idx').on(
			t.userId,
			t.provider,
			t.metric,
			t.sampleTime,
		),
		// A window read filters by user and sample time, so this lets it seek to
		// the range rather than scan the user's whole sample history.
		userTimeIdx: index('health_samples_user_time_idx').on(t.userId, t.sampleTime),
	}),
);

/** Recent API errors, so production failures are inspectable without tailing. */
export const appErrors = sqliteTable('app_errors', {
	id: text('id').primaryKey(),
	createdAt,
	name: text('name'),
	message: text('message'),
	path: text('path'),
	method: text('method'),
	userId: text('user_id'),
	requestId: text('request_id'),
});

/**
 * Browser-side failures reported by the client beacon (window errors, unhandled
 * rejections, failed requests). Written from a public route, so a stuck client
 * can report itself even when its session or network is failing.
 */
export const clientErrors = sqliteTable(
	'client_errors',
	{
		id: text('id').primaryKey(),
		createdAt,
		kind: text('kind').notNull(),
		message: text('message'),
		detail: text('detail'),
		url: text('url'),
		userAgent: text('user_agent'),
		userId: text('user_id'),
	},
	(t) => ({
		createdIdx: index('client_errors_created_idx').on(t.createdAt),
	}),
);

/**
 * Append-only audit trail for the admin surface. Every admin mutation writes
 * exactly one row here, so a change can always be traced to the actor who made
 * it and the thing it touched. Phase 1 creates the table and writes nothing to
 * it; later phases (force rebuild, sync, disable, delete and the like) fill it.
 *
 * `actor_id` is plain text, not a foreign key on purpose: the trail must outlive
 * the accounts it names, so deleting a user never erases the record of what an
 * admin did. `target_id` and `detail` are free-form, since the target can be a
 * user, a plan or a connection and the detail shape depends on the action.
 */
export const adminActions = sqliteTable(
	'admin_actions',
	{
		id: text('id').primaryKey(),
		actorId: text('actor_id').notNull(),
		action: text('action').notNull(),
		targetType: text('target_type').notNull(),
		targetId: text('target_id'),
		detail: text('detail', { mode: 'json' }),
		createdAt,
	},
	(t) => ({
		actorIdx: index('admin_actions_actor_idx').on(t.actorId),
		createdIdx: index('admin_actions_created_idx').on(t.createdAt),
	}),
);

/** Alias helpers for composite keys if needed later. */
export const authSessionsPk = primaryKey({ columns: [authSessions.id] });
