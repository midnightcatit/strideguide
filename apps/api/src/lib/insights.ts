import { WRITING_RULES, sanitizeText } from '@strideguide/shared/writing';
import {
	formatClock,
	formatDistance,
	formatPace,
	formatPaceBand,
	type Prefs,
} from '@strideguide/shared/units';
import type { Env } from '../env';
import { runAi, type AiMessage } from './ai';

/**
 * The day-insight pass, on the API side. It reads the runner's plan and logs
 * together (the day, the rest of the week, the week's tally) and turns them into
 * the facts a model is allowed to talk about. A pure selector then picks the one
 * angle worth writing about, or none. When none is worth flagging the pass
 * returns an explicit empty state instead of filler, and the model is not
 * called at all.
 *
 * Every number in a reply must already appear in the facts, so a model can word
 * the read but can never write a figure the engine or the runner's own logs did
 * not supply. The prompt builder and the gate live here rather than in the plan
 * engine: the facts carry the runner's units, so the formatting is an edge
 * concern. The writing guard (packages/shared/src/writing-guard.test.ts) reads
 * this file, finds the runAi call, and requires WRITING_RULES in the prompt and
 * sanitizeText on the reply, both of which are here.
 *
 * What counts as a useful insight, and what does not (see docs/decisions.md):
 * an insight must change what the runner does next, name something they could
 * not see themselves, or connect today to the plan ahead. A restatement of the
 * day ("you ran 8.1 km, as planned") does not qualify, so a day with nothing
 * worth flagging yields the empty state rather than a padded sentence.
 */

/** One workout on the day, with the engine's plan and the runner's own log. */
export interface InsightWorkoutInput {
	title: string;
	modality: string;
	type: string;
	/** logged when a log exists, skipped when the runner skipped it, pending otherwise. */
	state: 'logged' | 'skipped' | 'pending';
	/** The engine's prescription, metric. */
	plannedDistanceKm?: number | null;
	plannedPaceSecPerKm?: [number, number] | null;
	plannedDurationMin?: number | null;
	/** What the runner recorded, metric. */
	actualDistanceKm?: number | null;
	actualDurationSec?: number | null;
	actualPaceSecPerKm?: number | null;
	rpe?: number | null;
	feedback?: 'up' | 'down' | null;
	notes?: string | null;
	/** When the log was written, so a log redone without other changes still moves the fingerprint. */
	loggedAt?: string | null;
}

/** One session in the selected day's own plan week, with the runner's log or skip. */
export interface InsightWeekSessionInput {
	/** Civil date, YYYY-MM-DD. */
	date: string;
	/** Plan-week day offset, 0 = Monday. */
	day: number;
	title: string;
	modality: string;
	type: string;
	state: 'logged' | 'skipped' | 'pending';
	/** The engine's prescription, metric. */
	plannedDistanceKm?: number | null;
	plannedDurationMin?: number | null;
	/** What the runner recorded, metric. */
	actualDistanceKm?: number | null;
	rpe?: number | null;
}

/** Everything the pass is given about one day and the week it sits in. */
export interface DayInsightInput {
	date: string;
	/** Plan-week day offset of `date`, 0 = Monday. */
	day: number;
	goalName?: string | null;
	weekNumber?: number | null;
	phase?: string | null;
	/** The day's own planned sessions, sorted. */
	workouts: InsightWorkoutInput[];
	/** Every planned session in the day's plan week, sorted. */
	week: InsightWeekSessionInput[];
}

/** The kinds of thing worth writing about. A restatement of the day is not one. */
export type InsightFocusKind =
	| 'key_session_missed'
	| 'key_session_ahead'
	| 'session_exceeded'
	| 'effort_pattern';

/**
 * The one useful thing the read is built around, chosen by the pure selector.
 * `summary` names it in plain, grounded fragments, already in the runner's
 * units, so every figure the model may state is in the facts.
 */
export interface InsightFocus {
	kind: InsightFocusKind;
	summary: string;
}

/** A workout as the model sees it, already in the runner's units. */
interface InsightFactWorkout {
	title: string;
	state: 'logged' | 'skipped' | 'pending';
	planned?: string;
	actual?: string;
	note?: string;
}

/** The grounded facts a reply may draw on. Every figure it may state is here. */
export interface InsightFacts {
	date: string;
	weekday: string;
	goal?: string;
	week?: number;
	phase?: string;
	sessionCount: number;
	workouts: InsightFactWorkout[];
	/** The week's running tally, so the read can see a miss or a full week. */
	week_so_far: { plannedRuns: number; loggedRuns: number; skippedRuns: number };
	/** Sessions still to come this week, so today can be connected to the plan ahead. */
	ahead: { weekday: string; title: string; planned?: string; inDays: number }[];
	/** The chosen angle, or null when nothing is worth flagging. */
	focus: InsightFocus | null;
}

/** The reply shown when the selector finds nothing worth flagging. */
export const EMPTY_INSIGHT = 'Nothing worth flagging today';

const WEEKDAYS = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
];

/** The weekday name for an ISO date, read in UTC so the plain date is honored. */
function weekdayName(iso: string): string {
	const ms = Date.parse(`${iso}T00:00:00Z`);
	if (Number.isNaN(ms)) return '';
	return WEEKDAYS[new Date(ms).getUTCDay()] ?? '';
}

/** The engine's plan for a session, as display text: distance, pace band, or minutes. */
function plannedLabel(w: InsightWorkoutInput, prefs: Prefs): string | undefined {
	const parts: string[] = [];
	if (w.plannedDistanceKm != null) parts.push(formatDistance(w.plannedDistanceKm, prefs.units));
	if (w.plannedPaceSecPerKm) parts.push(`at ${formatPaceBand(w.plannedPaceSecPerKm, prefs.units)}`);
	if (!parts.length && w.plannedDurationMin != null) parts.push(`${w.plannedDurationMin} min`);
	return parts.length ? parts.join(' ') : undefined;
}

/** What the runner actually did, as display text. */
function actualLabel(w: InsightWorkoutInput, prefs: Prefs): string | undefined {
	const bits: string[] = [];
	const distance = w.actualDistanceKm != null ? formatDistance(w.actualDistanceKm, prefs.units) : null;
	const time = w.actualDurationSec != null ? formatClock(w.actualDurationSec) : null;
	if (distance && time) bits.push(`${distance} in ${time}`);
	else if (distance) bits.push(distance);
	else if (time) bits.push(time);
	if (w.actualPaceSecPerKm != null) bits.push(`at ${formatPace(w.actualPaceSecPerKm, prefs.units)}`);
	if (w.rpe != null) bits.push(`RPE ${w.rpe}`);
	if (w.feedback === 'up') bits.push('felt good');
	else if (w.feedback === 'down') bits.push('felt hard');
	return bits.length ? bits.join(', ') : undefined;
}

/* ------------------------------- selection -------------------------------- */

/** A run that carries the week: the long run or a quality session. */
const KEY_RUN_TYPES = new Set([
	'long',
	'tempo',
	'threshold',
	'interval',
	'race-pace',
	'hills',
	'fartlek',
	'race',
]);

/** A run the plan means to be easy, so a high effort on it is worth noting. */
const EASY_RUN_TYPES = new Set(['easy', 'recovery']);

function isKeyRun(s: InsightWeekSessionInput): boolean {
	return s.modality === 'running' && KEY_RUN_TYPES.has(s.type);
}

function isEasyRun(s: InsightWeekSessionInput): boolean {
	return s.modality === 'running' && EASY_RUN_TYPES.has(s.type);
}

/** A session's planned distance or minutes as display text. */
function sessionPlanned(s: InsightWeekSessionInput, prefs: Prefs): string {
	if (s.plannedDistanceKm != null) return formatDistance(s.plannedDistanceKm, prefs.units);
	if (s.plannedDurationMin != null) return `${s.plannedDurationMin} min`;
	return 'no distance set';
}

/** Days on which the runner logged an easy run harder than easy. */
const EFFORT_RPE = 7;

/**
 * Pick the one thing worth writing about, or null when nothing qualifies.
 *
 * The rules, in the order they are tried, are deliberately narrow so the empty
 * state stays honest rather than rarely reached:
 *   1. a key session was skipped this week, so the read is about absorbing it;
 *   2. a key session falls in the next two days, so the read shapes it;
 *   3. a logged run went well beyond its plan, so the read is about the overshoot;
 *   4. easy days are being logged hard, a pattern across the week.
 *
 * A day that matches none of them has nothing the runner could not already read
 * off their own log, so it yields no focus and the caller shows the empty state.
 */
export function selectInsightFocus(
	input: DayInsightInput,
	prefs: Prefs,
): InsightFocus | null {
	const runs = input.week.filter((s) => s.modality === 'running');

	// 1. A key session was skipped this week (today or earlier).
	const missed = runs
		.filter((s) => s.state === 'skipped' && isKeyRun(s) && s.day <= input.day)
		.sort((a, b) => b.day - a.day)[0];
	if (missed) {
		const next = runs
			.filter((s) => s.state === 'pending' && isKeyRun(s) && s.day > input.day)
			.sort((a, b) => a.day - b.day)[0];
		const head = `${missed.title} on ${weekdayName(missed.date)}, planned ${sessionPlanned(missed, prefs)}: skipped.`;
		const tail = next
			? `The next key session this week is ${next.title} on ${weekdayName(next.date)}, in ${next.day - input.day} days.`
			: 'No key session is left this week.';
		return { kind: 'key_session_missed', summary: `${head} ${tail}` };
	}

	// 2. A key session is coming in the next two days.
	const aheadKey = runs
		.filter(
			(s) => s.state === 'pending' && isKeyRun(s) && s.day > input.day && s.day - input.day <= 2,
		)
		.sort((a, b) => a.day - b.day)[0];
	if (aheadKey) {
		return {
			kind: 'key_session_ahead',
			summary: `${aheadKey.title} on ${weekdayName(aheadKey.date)}, planned ${sessionPlanned(aheadKey, prefs)}, in ${aheadKey.day - input.day} days.`,
		};
	}

	// 3. A logged run went beyond its plan (a real overshoot, not a rounding).
	const overshoot = runs
		.filter((s) => {
			if (s.state !== 'logged') return false;
			const planned = s.plannedDistanceKm;
			const actual = s.actualDistanceKm;
			if (planned == null || actual == null || planned <= 0) return false;
			return actual >= planned * 1.2 && actual - planned >= 2;
		})
		.sort((a, b) => {
			const ra = (a.actualDistanceKm ?? 0) / (a.plannedDistanceKm ?? 1);
			const rb = (b.actualDistanceKm ?? 0) / (b.plannedDistanceKm ?? 1);
			return rb - ra;
		})[0];
	if (overshoot && overshoot.actualDistanceKm != null) {
		return {
			kind: 'session_exceeded',
			summary: `${overshoot.title} on ${weekdayName(overshoot.date)}: planned ${sessionPlanned(overshoot, prefs)}, logged ${formatDistance(overshoot.actualDistanceKm, prefs.units)}.`,
		};
	}

	// 4. Easy days logged hard, on two or more distinct days across the week.
	// Counted per day: two easy or recovery runs added to one day are one day.
	const hardEasyByDay = new Map<number, InsightWeekSessionInput>();
	for (const s of runs) {
		if (s.state !== 'logged' || !isEasyRun(s) || s.rpe == null || s.rpe < EFFORT_RPE) continue;
		if (!hardEasyByDay.has(s.day)) hardEasyByDay.set(s.day, s);
	}
	const hardDays = [...hardEasyByDay.values()].sort((a, b) => a.day - b.day);
	if (hardDays.length >= 2) {
		const days = hardDays
			.slice(0, 3)
			.map((s) => `${s.title} on ${weekdayName(s.date)} at RPE ${s.rpe}`)
			.join(', ');
		return {
			kind: 'effort_pattern',
			summary: `Easy days logged hard this week: ${days}.`,
		};
	}

	return null;
}

/* --------------------------------- facts ---------------------------------- */

/**
 * Turn one day's inputs into the grounded facts, the selected focus, and the
 * fingerprint of its logs. The facts are unit-formatted at the edge, from the
 * runner's own prefs; the fingerprint is unit-free, so switching units never
 * invalidates a stored insight.
 */
export function buildDayInsight(
	input: DayInsightInput,
	prefs: Prefs,
): { facts: InsightFacts; focus: InsightFocus | null; fingerprint: string } {
	const workouts: InsightFactWorkout[] = input.workouts.map((w) => ({
		title: w.title,
		state: w.state,
		...(plannedLabel(w, prefs) ? { planned: plannedLabel(w, prefs) } : {}),
		...(w.state === 'logged' && actualLabel(w, prefs) ? { actual: actualLabel(w, prefs) } : {}),
		...(w.notes && w.notes.trim() ? { note: w.notes.trim().slice(0, 300) } : {}),
	}));

	const runs = input.week.filter((s) => s.modality === 'running');
	const focus = selectInsightFocus(input, prefs);

	const facts: InsightFacts = {
		date: input.date,
		weekday: weekdayName(input.date),
		...(input.goalName ? { goal: input.goalName } : {}),
		...(input.weekNumber != null ? { week: input.weekNumber } : {}),
		...(input.phase ? { phase: input.phase } : {}),
		sessionCount: workouts.length,
		workouts,
		week_so_far: {
			plannedRuns: runs.length,
			loggedRuns: runs.filter((s) => s.state === 'logged').length,
			skippedRuns: runs.filter((s) => s.state === 'skipped').length,
		},
		ahead: input.week
			.filter((s) => s.day > input.day)
			.sort((a, b) => a.day - b.day)
			.map((s) => ({
				weekday: weekdayName(s.date),
				title: s.title,
				...(s.plannedDistanceKm != null
					? { planned: formatDistance(s.plannedDistanceKm, prefs.units) }
					: {}),
				inDays: s.day - input.day,
			})),
		focus,
	};

	return { facts, focus, fingerprint: dayFingerprint(input) };
}

/** The unit-free shape the fingerprint is taken over: the day's logs alone. */
function fingerprintSource(input: DayInsightInput): string {
	return JSON.stringify(
		input.workouts.map((w) => ({
			t: w.title,
			m: w.modality,
			s: w.state,
			d: w.actualDistanceKm ?? null,
			u: w.actualDurationSec ?? null,
			p: w.actualPaceSecPerKm ?? null,
			r: w.rpe ?? null,
			f: w.feedback ?? null,
			n: w.notes ?? null,
			at: w.loggedAt ?? null,
		})),
	);
}

/**
 * A small stable hash of the day's logs (djb2, hex). It moves when a log is
 * added, edited or removed, and not when the runner changes units or the plan
 * ahead changes, so only a genuinely changed day is offered a fresh read.
 */
export function dayFingerprint(input: DayInsightInput): string {
	const text = fingerprintSource(input);
	let hash = 5381;
	for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
	return (hash >>> 0).toString(16);
}

/* --------------------------------- prompt --------------------------------- */

/** One line of guidance per focus kind, so the read lands the useful part. */
const FOCUS_HINT: Record<InsightFocusKind, string> = {
	key_session_missed:
		'A planned key session was skipped. Say plainly what it means for the week ahead and point at the next key session. Never suggest making the missed distance back up.',
	key_session_ahead:
		'A key session is coming up. Give advice that shapes it: how to arrive fresh, and what to protect on the days before it.',
	session_exceeded:
		'A session went beyond its plan. Read it plainly and say what it means for the next few days. Do not frame it as a target to chase.',
	effort_pattern:
		'The easy days are being logged hard. Name the pattern and say what to do about it, for example holding the easy days genuinely easy.',
};

/**
 * Ask the model for a short read on the day. The prompt is explicit that every
 * figure must already be in the facts, so most replies pass the gate untouched.
 * The read is built around the selected focus and is told not to restate the day.
 */
export function buildInsightPrompt(facts: InsightFacts): { system: string; user: string } {
	const hint = facts.focus ? FOCUS_HINT[facts.focus.kind] : '';
	const system = `${WRITING_RULES}

You are a running coach writing a short read for one day of a runner's training. The facts carry the plan for the day, the runner's logged workouts, and the rest of their training week.
- Write two to four plain sentences, as one block of prose. No lists, no headings, no greeting.
- The "focus" field names the one useful thing to write about. Build the read around it. Do not restate the day's session turn by turn, and do not pad with praise for the obvious.
- ${hint}
- End with a concrete next step or a read the runner could not take from the raw log alone.
- Say only what the facts support. Every distance, pace, time, week number and count you write must already appear in the facts. Never do your own arithmetic, and never estimate or round a figure. If a number is not in the facts, do not state one.
- Never mention pain, injury or illness, and never give medical advice.

Reply with only the insight text, nothing before or after it.`;

	const user = `Facts: ${JSON.stringify(facts)}`;
	return { system, user };
}

/* --------------------------------- gate ----------------------------------- */

/** The insight may run a little longer than a session note, but not much. */
const MAX_LEN = 700;

const NUM_WORDS: Record<string, string> = {
	one: '1',
	two: '2',
	three: '3',
	four: '4',
	five: '5',
	six: '6',
	seven: '7',
	eight: '8',
	nine: '9',
	ten: '10',
	eleven: '11',
	twelve: '12',
	twenty: '20',
	thirty: '30',
	forty: '40',
	fifty: '50',
	hundred: '100',
};

/**
 * Every figure a text carries: clock tokens ("5:30"), decimals ("8.2"), whole
 * numbers, and the number words the prompt allows. Clock tokens and their digit
 * runs are both kept, so a reply that says "45 min" for a logged "45:00" is a
 * restatement, not a new figure.
 */
function numberSet(text: string): Set<string> {
	const out = new Set<string>();
	for (const m of text.match(/\d{1,2}:\d{2}(?::\d{2})?/g) ?? []) out.add(m);
	for (const m of text.match(/\d+\.\d+/g) ?? []) out.add(m);
	for (const m of text.match(/\d+/g) ?? []) out.add(m.replace(/^0+(?=\d)/, ''));
	for (const m of text
		.toLowerCase()
		.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred)\b/g) ?? []) {
		out.add(NUM_WORDS[m]!);
	}
	return out;
}

/**
 * Clean the reply and keep it only when it is safe to show: non-empty after
 * sanitizing, within the length bound, and carrying no figure the facts did not
 * already contain. Returns the cleaned text, or undefined so the caller shows an
 * error and stores nothing.
 *
 * Limit, written down: the figure check allows a clock token and its own digit
 * runs, so a bare integer that a fact happens to contain elsewhere can slip a
 * sentence through. The prompt asks for exact restatement, and this gate is the
 * backstop for the invented number, not a proof of every claim.
 */
export function gateInsight(facts: InsightFacts, candidate: string): string | undefined {
	const text = sanitizeText(candidate);
	if (!text) return undefined;
	if (text.length > MAX_LEN) return undefined;
	const allowed = numberSet(JSON.stringify(facts));
	for (const n of numberSet(text)) if (!allowed.has(n)) return undefined;
	return text;
}

/**
 * Write one day's insight and return it, or null when there is no focus, the
 * model failed, or the reply did not pass the gate. The caller decides whether
 * to store it; nothing is written here. A facts object with no focus is the
 * empty state, so it never reaches the model.
 */
export async function generateDayInsight(env: Env, facts: InsightFacts): Promise<string | null> {
	if (!facts.focus) return null;
	const { system, user } = buildInsightPrompt(facts);
	const messages: AiMessage[] = [
		{ role: 'system', content: system },
		{ role: 'user', content: user },
	];
	try {
		const res = await runAi(env, messages, { maxTokens: 400, timeoutMs: 15000 });
		return gateInsight(facts, res.text) ?? null;
	} catch {
		return null;
	}
}
