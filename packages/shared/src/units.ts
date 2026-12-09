/**
 * Units are presentation only (AGENTS.md). The engine and stored data are always
 * metric (km, seconds-per-km); these helpers convert for display, driven by user prefs.
 */

export type Units = 'metric' | 'imperial';

import type { EquipmentItem, EquipmentPreference } from './types';
import type { CustomWorkout } from './workouts';

/**
 * One free window on a weekday: the day (0 = Monday, the app's convention) and
 * the local start and end times as "HH:MM". The plan engine reads these to place
 * sessions inside the runner's available hours. Local times, so no zone is stored.
 */
export interface ScheduleBlock {
	day: number;
	start: string;
	end: string;
}

/**
 * The last logged work on one move: the working weight and the top set's reps,
 * with the count of consecutive sessions that cleared the top of the rep band at
 * the target effort. The log sheet prefills from it and the 2-for-2 rule reads
 * the count. Keyed by the move's name in the prefs JSON.
 */
export interface StrengthLoadEntry {
	/** The working weight, in kg. */
	weightKg: number;
	/** The top set's reps. */
	reps: number;
	/** The session effort, when the runner set one. */
	rpe?: number;
	/** Consecutive sessions that cleared the top of the band at the target effort. */
	hits: number;
	/** When the entry was last written. */
	at?: string;
}

export interface Prefs {
	units: Units;
	/** 0 = Monday, 1 = Sunday. */
	weekStart: 0 | 1;
	/** What the coach calls them. Optional; the greeting falls back to plain wording. */
	name?: string;
	/**
	 * The seed the runner's generated avatar draws from. Unset means the account
	 * id, so every runner starts with a stable face and only a chosen seed is
	 * stored. Never seeded from onboarding answers, which change.
	 */
	avatarSeed?: string;
	/** Birth year, so age stays right as the years pass. Used for training heuristics only. */
	birthYear?: number;
	/** The event they are training for, in their words (e.g. "Chicago Marathon"). */
	eventName?: string;
	/** Height in centimetres. Stored metric; shown in the chosen units. */
	heightCm?: number;
	/** Body weight in kilograms. Stored metric; shown in the chosen units. */
	weightKg?: number;
	/** Resting heart rate, beats per minute. */
	restingHr?: number;
	/** Daily step goal the health charts draw a line at. Unset falls back to 10,000. */
	stepGoal?: number;
	/** Daily active-energy goal in kilocalories. Unset falls back to 500. */
	activeEnergyGoalKcal?: number;
	/** Daily active-zone-minutes goal. Unset falls back to 21, the WHO weekly target a day. */
	activeZoneGoalMin?: number;
	/** In the workout player, move to the next step automatically. */
	autoAdvance?: boolean;
	/** Whether the player counts down before each step starts. On by default. */
	countdownEnabled?: boolean;
	/** Seconds to count down before a step starts, 3 to 10. */
	countdownSec?: number;
	/** What the runner trains strength with. Drives the circuit the engine builds. */
	equipment?: EquipmentPreference;
	/** The equipment categories the runner has, to narrow the circuit to their kit. */
	equipmentItems?: EquipmentItem[];
	/** A named gym whose typical machine set the runner trains at. */
	gymPreset?: string;
	/** Specific machines the runner has, overriding the gym preset. */
	machineItems?: string[];
	/** Machines the runner likes to train on, from the move catalog. A soft preference. */
	favoriteMachines?: string[];
	/** Library workout ids the runner likes. The plan names one when it fits the day. */
	favoriteWorkouts?: string[];
	/**
	 * The workouts the runner built themselves, in the same prefs JSON the
	 * favorites live in. Optional: a runner who never opens the builder has none.
	 */
	customWorkouts?: CustomWorkout[];
	/** True once the runner dismisses the Connect Google Health nudge, so it stays gone. */
	connectNudgeDismissed?: boolean;
	/**
	 * The fitness and fatigue load model. Off by default, so a runner opts in.
	 * `shadow` runs the model and records what it would change but applies
	 * nothing; `advisory` shows it as a suggestion; `apply` lets it ease or hold a
	 * future week inside the engine's own ceilings. The time constants are
	 * tunables, the conventional 42 and 7 by default, never fixed truth.
	 */
	loadModel?: {
		mode?: 'off' | 'shadow' | 'advisory' | 'apply';
		fitnessDays?: number;
		fatigueDays?: number;
		formFloor?: number;
	};
	/**
	 * The free windows the runner blocked out per weekday, in local time. Optional:
	 * a runner who skips the onboarding step has none, and the plan uses the chosen
	 * days alone. The plan engine places sessions inside these windows when present.
	 */
	schedule?: ScheduleBlock[];
	/**
	 * The last weight and reps the runner logged per move, keyed by the move's
	 * name, so the log sheet can prefill what they lifted last time and the
	 * 2-for-2 rule can nudge the load up. The same user-scoped prefs JSON the
	 * other small settings live in, so it follows the runner across devices.
	 */
	strengthLoads?: Record<string, StrengthLoadEntry>;
}

export const DEFAULT_PREFS: Prefs = { units: 'imperial', weekStart: 0 };

/** The shortest and longest countdown the player accepts, in seconds. */
export const COUNTDOWN_MIN_SEC = 3;
export const COUNTDOWN_MAX_SEC = 10;
/** The countdown used when the pref is unset. */
export const DEFAULT_COUNTDOWN_SEC = 5;

/** Clamp a countdown length to the supported 3 to 10 seconds. */
export function clampCountdownSec(v: number): number {
	return Math.max(COUNTDOWN_MIN_SEC, Math.min(COUNTDOWN_MAX_SEC, Math.round(v)));
}

/**
 * The effective countdown on/off for a runner. Off when the pref says so, and
 * also when the pref was never set but the length is 0, which is how "off" was
 * stored before the explicit switch existed. The one place the legacy rule lives,
 * so the player and the settings page cannot drift.
 */
export function countdownEnabledFor(
	prefs: Pick<Prefs, 'countdownEnabled' | 'countdownSec'>,
): boolean {
	if (prefs.countdownEnabled === false) return false;
	if (prefs.countdownEnabled === undefined && prefs.countdownSec === 0) return false;
	return true;
}

/**
 * Seconds to count down before a step starts: 0 when the countdown is off, else
 * the pref clamped to 3 to 10 seconds. One place decides this, so the player and
 * the settings stepper agree.
 */
export function countdownSeconds(prefs: Pick<Prefs, 'countdownEnabled' | 'countdownSec'>): number {
	if (!countdownEnabledFor(prefs)) return 0;
	return clampCountdownSec(prefs.countdownSec ?? DEFAULT_COUNTDOWN_SEC);
}

/** Age in whole years from a birth year, or undefined if it is not set. */
export function ageFromBirthYear(
	birthYear: number | undefined,
	now = new Date(),
): number | undefined {
	if (!birthYear) return undefined;
	return now.getUTCFullYear() - birthYear;
}

const KM_PER_MILE = 1.609344;

export function kmToMiles(km: number): number {
	return km / KM_PER_MILE;
}
export function milesToKm(mi: number): number {
	return mi * KM_PER_MILE;
}
/** Seconds-per-km -> seconds-per-mile. */
export function pacePerKmToPerMile(secPerKm: number): number {
	return secPerKm * KM_PER_MILE;
}

export function distanceUnit(units: Units): 'km' | 'mi' {
	return units === 'imperial' ? 'mi' : 'km';
}
export function paceUnit(units: Units): '/km' | '/mi' {
	return units === 'imperial' ? '/mi' : '/km';
}

export function convertDistance(km: number, units: Units): number {
	return units === 'imperial' ? kmToMiles(km) : km;
}
export function convertPace(secPerKm: number, units: Units): number {
	return units === 'imperial' ? pacePerKmToPerMile(secPerKm) : secPerKm;
}

/** "m:ss", or "h:mm:ss" when >= 1 hour. */
export function formatClock(seconds: number): string {
	const s = Math.round(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
	const ss = String(sec).padStart(2, '0');
	return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Distance in the user's units, e.g. "6 km" or "3.7 mi". */
export function formatDistance(km: number, units: Units, digits = 1): string {
	const v = convertDistance(km, units);
	const rounded = Number(v.toFixed(digits));
	const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
	return `${text} ${distanceUnit(units)}`;
}

/** Pace in the user's units, e.g. "4:55 /km" or "7:56 /mi". */
export function formatPace(secPerKm: number, units: Units): string {
	return `${formatClock(convertPace(secPerKm, units))} ${paceUnit(units)}`;
}

/** A pace range, e.g. "4:55–5:05 /km". */
export function formatPaceBand(band: [number, number], units: Units): string {
	const [a, b] = band;
	return `${formatClock(convertPace(a, units))}–${formatClock(convertPace(b, units))} ${paceUnit(units)}`;
}

/** A kilometre value from prose, as the user's distance text, e.g. "3.1 mi". */
function proseDistance(km: string): string {
	const mi = Number(kmToMiles(Number(km)).toFixed(1));
	return Number.isInteger(mi) ? String(mi) : mi.toFixed(1);
}

/**
 * Rewrite metric figures in knowledge-base prose into the reader's units. The
 * stored research is metric, so this is a no-op for metric and, for imperial,
 * converts plain distance and pace tokens (km and /km) to miles and /mi. Only
 * whole distance and pace tokens are touched, so citation text keeps its meaning.
 */
export function localizeUnits(text: string, units: Units): string {
	if (units === 'metric' || !text) return text;
	let out = text;

	// Paces: "5:05 /km", "5:12/km", "5:05 per km".
	out = out.replace(
		/(\d{1,2}):(\d{2})\s*(\/|per\s+)\s*km\b/gi,
		(_m, m: string, s: string, sep: string) => {
			const perMile = formatClock(pacePerKmToPerMile(Number(m) * 60 + Number(s)));
			return sep.startsWith('/') ? `${perMile} /mi` : `${perMile} per mile`;
		},
	);

	// Distance ranges: "3-5 km", "160 to 220 km", "16–24 km".
	out = out.replace(
		/(\d+(?:\.\d+)?)\s*(-|–|~|to)\s*(\d+(?:\.\d+)?)\s*(?:km|kilometres?|kilometers?)\b/gi,
		(_m, a: string, joiner: string, b: string) => {
			const sep = joiner === 'to' ? ' to ' : joiner;
			return `${proseDistance(a)}${sep}${proseDistance(b)} mi`;
		},
	);

	// Hyphenated distance adjectives: "5-km".
	out = out.replace(/(\d+(?:\.\d+)?)-km\b/gi, (_m, n: string) => `${proseDistance(n)}-mile`);

	// Single distances: "5 km", "6 kilometres".
	out = out.replace(
		/(\d+(?:\.\d+)?)\s*(?:km|kilometres?|kilometers?)\b/gi,
		(_m, n: string) => `${proseDistance(n)} mi`,
	);

	return out;
}
