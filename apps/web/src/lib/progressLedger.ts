import { localIso } from '@strideguide/shared/dates';
import type { Discipline, LedgerEntry } from '@strideguide/shared/stats';
import type { ClientLog, ClientSession, ClientWeek } from './plan';

/**
 * The web side of the ledger: turn the stored logs and the plan's sessions into
 * the plain entries the shared records, stats and achievements modules read.
 * Pure and without a DOM, so the mapping can be reasoned about on its own.
 */

/** Every session in the plan, by id. */
export function sessionsById(weeks: ClientWeek[]): Map<string, ClientSession> {
	const map = new Map<string, ClientSession>();
	for (const w of weeks) for (const s of w.sessions) map.set(s.id, s);
	return map;
}

/** The civil day a log belongs to, from when the work happened, or null. */
export function logDayIso(log: ClientLog): string | null {
	const ts = log.startedAt ?? log.createdAt;
	if (ts == null) return null;
	const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts);
	if (Number.isNaN(d.getTime())) return null;
	return localIso(d);
}

/**
 * The discipline a log counts under. A log linked to a plan session takes that
 * session's modality, so a mobility day counts as mobility. A log with no
 * session (an imported activity or a standalone run) is read from what it
 * carries: strength sets make it strength, a distance makes it a run, and any
 * other logged work falls to recovery, the app's catch-all for easy activity.
 */
export function disciplineFor(log: ClientLog, session: ClientSession | undefined): Discipline {
	if (session) {
		switch (session.modality) {
			case 'running':
				return 'running';
			case 'strength':
				return 'strength';
			case 'mobility':
				return 'mobility';
			case 'walking':
				return 'walking';
			case 'cross-train':
				return 'cross-train';
			case 'recovery':
				return session.type === 'cross-train' ? 'cross-train' : 'recovery';
		}
	}
	if (log.strengthSets?.length) return 'strength';
	if ((log.runStats?.distanceKm ?? 0) > 0) return 'running';
	return 'recovery';
}

/** The whole ledger as plain entries, oldest work and all. */
export function buildLedger(logs: ClientLog[], weeks: ClientWeek[]): LedgerEntry[] {
	const byId = sessionsById(weeks);
	return logs.map((log) => ({
		id: log.id,
		date: logDayIso(log),
		distanceKm: log.runStats?.distanceKm ?? 0,
		durationSec: log.runStats?.durationSec ?? 0,
		discipline: disciplineFor(log, log.sessionId ? byId.get(log.sessionId) : undefined),
	}));
}

/** How far through the one plan the client holds it stands. */
export interface PlanCounts {
	plansCompleted: number;
	planCompleteDate: string | null;
	/** The share of the plan's weeks already behind the runner, 0 to 1. */
	planProgress: number;
}

/**
 * The plans-complete reading from the current plan alone. The client holds only
 * this plan, so the count is 0 or 1 and the progress is the share of its weeks
 * that are past. The higher plan tiers in the achievements ladder stay
 * unreached until plan history exists; this reads what is actually known.
 */
export function planCounts(weeks: ClientWeek[], todayIso: string): PlanCounts {
	let total = 0;
	let done = 0;
	for (const w of weeks) {
		total++;
		if (w.endDate && w.endDate < todayIso) done++;
	}
	const last = weeks[weeks.length - 1];
	const planCompleteDate = last?.endDate ?? null;
	const complete = total > 0 && done === total;
	return {
		plansCompleted: complete ? 1 : 0,
		planCompleteDate,
		planProgress: total ? done / total : 0,
	};
}
