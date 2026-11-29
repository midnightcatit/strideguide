import { addDaysIso, type ClientLog, type ClientWeek } from './plan';
import { logMs } from './metrics';
import { progressFraction } from './miniChart';

/**
 * Weekly running volume against the plan's own target, as pure data. The unit is
 * the plan week, not the calendar week: a week's volume is the distance logged
 * against the running sessions that week holds, and the target is the week's own
 * `targetVolumeKm`. The progress page's volume surface reads everything through
 * here, so it can be reasoned about and tested without a DOM.
 */

/** A logged distance rounded to a tenth of a kilometre, matching the app. */
function round1(n: number): number {
	return Math.round(n * 10) / 10;
}

/**
 * The distance in kilometres logged against each session id, latest entry
 * winning, so a re-log or an edit replaces the earlier one. A log with no
 * session, or no distance, contributes nothing for that session.
 */
export function loggedKmBySession(logs: ClientLog[]): Map<string, number> {
	const km = new Map<string, number>();
	const when = new Map<string, number>();
	for (const log of logs) {
		const id = log.sessionId;
		if (!id) continue;
		const at = logMs(log.createdAt);
		const prev = when.get(id);
		if (prev !== undefined && at < prev) continue;
		const value = log.runStats?.distanceKm;
		when.set(id, at);
		km.set(id, typeof value === 'number' && value > 0 ? value : 0);
	}
	return km;
}

/**
 * The plan's own target for a week, in kilometres, or 0 when the week carries no
 * usable target. Never invented: a week without one reads as having none.
 */
export function weekTargetKm(week: ClientWeek): number {
	const target = week.targetVolumeKm;
	return typeof target === 'number' && Number.isFinite(target) && target > 0 ? target : 0;
}

/** The running distance logged against a week's running sessions. */
export function weekDoneKm(week: ClientWeek, kmBySession: Map<string, number>): number {
	let km = 0;
	for (const session of week.sessions) {
		if (session.modality !== 'running') continue;
		km += kmBySession.get(session.id) ?? 0;
	}
	return round1(km);
}

/** Where a week sits against today, read from its own start and end dates. */
export type WeekState = 'past' | 'current' | 'upcoming';

/** One plan week read as volume: its target, its logged running distance, and
 * its place against today. */
export interface WeekVolume {
	id: string;
	weekNumber: number;
	phase: string | null;
	startDate: string | null;
	endDate: string | null;
	targetKm: number;
	hasTarget: boolean;
	doneKm: number;
	state: WeekState;
}

/**
 * Every plan week, annotated with its target, its logged running distance and
 * where it sits against today. A week with no start date is left as upcoming,
 * since it cannot be placed on the calendar.
 */
export function planWeekVolumes(
	weeks: ClientWeek[],
	logs: ClientLog[],
	todayIso: string,
): WeekVolume[] {
	const kmBySession = loggedKmBySession(logs);
	return weeks.map((week) => {
		const startDate = week.startDate ?? null;
		const endDate = week.endDate ?? (startDate ? addDaysIso(startDate, 6) : null);
		let state: WeekState = 'upcoming';
		if (startDate && endDate) {
			if (todayIso > endDate) state = 'past';
			else if (todayIso >= startDate) state = 'current';
		}
		const targetKm = weekTargetKm(week);
		return {
			id: week.id,
			weekNumber: week.weekNumber,
			phase: week.phase ?? null,
			startDate,
			endDate,
			targetKm,
			hasTarget: targetKm > 0,
			doneKm: weekDoneKm(week, kmBySession),
			state,
		};
	});
}

/** The read against a week's target: whether it has one, how far the logged
 * distance has come, and how much is left. */
export interface VolumeStanding {
	hasTarget: boolean;
	/** The bar or ring scale, capped at 1 so it never overflows. */
	fraction: number;
	/** The share of the target reached, which may pass 100 when over. */
	percent: number;
	/** Kilometres still to run this week, floored at 0. */
	remainingKm: number;
}

/**
 * The logged distance read against the week's target. A week with no usable
 * target reads as having none, so the surface can say so instead of drawing a
 * bar against a number that does not exist.
 */
export function volumeStanding(doneKm: number, targetKm: number): VolumeStanding {
	if (!Number.isFinite(targetKm) || targetKm <= 0) {
		return { hasTarget: false, fraction: 0, percent: 0, remainingKm: 0 };
	}
	const done = Number.isFinite(doneKm) && doneKm > 0 ? doneKm : 0;
	return {
		hasTarget: true,
		fraction: progressFraction(done, targetKm),
		percent: Math.round((done / targetKm) * 100),
		remainingKm: round1(Math.max(0, targetKm - done)),
	};
}

/** The direction of the recent weeks, the newest against the week before it. */
export interface VolumeTrend {
	direction: 'up' | 'down' | 'level' | 'none';
	deltaKm: number;
}

/**
 * The trend across the recent weeks, read as arithmetic: the newest reading
 * against the one before it. Fewer than two readings has no direction, and a
 * change under a tenth of a kilometre reads as level.
 */
export function volumeTrend(values: number[]): VolumeTrend {
	const nums = values.filter((v) => Number.isFinite(v));
	if (nums.length < 2) return { direction: 'none', deltaKm: 0 };
	const deltaKm = round1(nums[nums.length - 1]! - nums[nums.length - 2]!);
	const direction = deltaKm > 0 ? 'up' : deltaKm < 0 ? 'down' : 'level';
	return { direction, deltaKm };
}

/** The current week and its neighbours: the completed weeks before it, and the
 * weeks still to come. */
export interface VolumeWindow {
	current: WeekVolume | null;
	recent: WeekVolume[];
	upcoming: WeekVolume[];
}

/**
 * Slice a plan's weeks into the current week, the `recent` completed weeks
 * before it, and the `upcoming` weeks after it. When today is outside every
 * week, it is before the plan (no current, upcoming from the first week) or
 * after it (no current, recent ending at the last finished week), and the card
 * reads the two cases honestly instead of pinning one week as "this week".
 */
export function volumeWindow(
	volumes: WeekVolume[],
	opts: { recent: number; upcoming: number },
): VolumeWindow {
	const currentIdx = volumes.findIndex((v) => v.state === 'current');
	if (currentIdx >= 0) {
		return {
			current: volumes[currentIdx]!,
			recent: volumes.slice(Math.max(0, currentIdx - opts.recent), currentIdx),
			upcoming: volumes.slice(currentIdx + 1, currentIdx + 1 + opts.upcoming),
		};
	}
	let anchor = -1;
	for (let i = volumes.length - 1; i >= 0; i--) {
		if (volumes[i]!.state === 'past') {
			anchor = i;
			break;
		}
	}
	if (anchor < 0) {
		return { current: null, recent: [], upcoming: volumes.slice(0, opts.upcoming) };
	}
	return {
		current: null,
		recent: volumes.slice(Math.max(0, anchor - opts.recent + 1), anchor + 1),
		upcoming: volumes.slice(anchor + 1, anchor + 1 + opts.upcoming),
	};
}
