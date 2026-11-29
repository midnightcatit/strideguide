import { eq } from 'drizzle-orm';
import type { PlannedWeek } from '@strideguide/shared/plan';
import { WRITING_RULES, sanitizeText } from '@strideguide/shared/writing';
import { schema } from '../db';
import type { Db } from '../db';
import type { Env } from '../env';
import { runAi, type AiMessage } from './ai';

/**
 * The week-narration pass, on the API side. It writes one short paragraph per
 * plan week, grounded in that week's own data (phase, how the volume moves, the
 * key sessions, where the long run sits, what comes next), saying why the week
 * is shaped the way it is and how it helps the runner reach the goal. This is
 * the paragraph the plan page shows in place of the templated blurb.
 *
 * Every number in a reply must already appear in the facts for that week, so a
 * model can word the week but can never write a figure the engine did not
 * supply. A reply that bakes in a distance or a pace is rejected too, since the
 * text is stored and read in either kilometres or miles. On any failure the
 * deterministic template stands, so the page always has real text.
 *
 * The prompt builder and the gate live here rather than in the plan engine: the
 * facts are the plan's own, and the writing guard reads this file for the runAi
 * call, so WRITING_RULES is in the prompt and sanitizeText runs on the reply.
 */

/** One session that carries a week: the long run or a quality day. */
export interface WeekKeySession {
	title: string;
	/** The engine's session type, e.g. "long", "tempo". */
	type: string;
	/** Plan-week day offset, 0 = Monday. */
	day: number;
}

/** Everything the pass is given about one week. Unit-free: no distance is printed. */
export interface WeekNarrationFacts {
	weekNumber: number;
	totalWeeks: number;
	/** base, build, peak, taper or recovery. */
	phase: string;
	/** This week's running volume target in km. Engine-internal; never printed. */
	volumeKm: number;
	/** Last week's running volume target in km, when there is one. */
	prevVolumeKm?: number;
	/** This week's long-run target in km; 0 or absent when the week has none. */
	longKm?: number;
	/** The plan's biggest long run, in km. */
	peakLongKm?: number;
	/** True when this week's long run steps back from last week's. */
	longRunDips?: boolean;
	/** The model's volume intent for this week, when it set one. */
	volumeIntent?: 'ease' | 'hold' | 'build';
	/** The phase that follows this week, when the plan has a later week. */
	nextPhase?: string;
	/** True for the plan's last week. */
	isLast?: boolean;
	/** The goal's name, e.g. "Half marathon". */
	goalName?: string;
	/** Whole weeks from this week's start to the race; negative once it is past. */
	weeksToRace?: number;
	/** The sessions that carry the week, in day order. */
	keySessions: WeekKeySession[];
}

/** The session types the plan expects to be easy, so they are not named as key work. */
const EASY_TYPES = new Set(['easy', 'recovery', 'walk']);

/**
 * Read a plan's weeks into the facts the pass writes from. The key sessions are
 * the long run and the quality days, in day order; the volume move is read
 * against the week before; the long-run arc is read against the plan peak.
 */
export function weekFactsFromPlan(
	weeks: PlannedWeek[],
	opts: { goalName?: string; targetDate?: string } = {},
): WeekNarrationFacts[] {
	const totalWeeks = weeks.length;
	const peakLongKm = weeks.reduce(
		(max, w) => Math.max(max, longRunKmOf(w)),
		0,
	);
	return weeks.map((w, i) => {
		const prev = i > 0 ? weeks[i - 1] : undefined;
		const long = longRunKmOf(w);
		const prevLong = prev ? longRunKmOf(prev) : undefined;
		const keySessions: WeekKeySession[] = w.sessions
			.filter((s) => s.modality === 'running' && !EASY_TYPES.has(s.type))
			.map((s) => ({ title: s.title, type: s.type, day: s.day }))
			.sort((a, b) => a.day - b.day);
		let weeksToRace: number | undefined;
		if (opts.targetDate) {
			const days = Math.round(
				(Date.parse(`${opts.targetDate}T00:00:00Z`) - Date.parse(`${w.startDate}T00:00:00Z`)) /
					86400000,
			);
			if (Number.isFinite(days)) weeksToRace = Math.round(days / 7);
		}
		return {
			weekNumber: w.weekNumber,
			totalWeeks,
			phase: w.phase,
			volumeKm: w.targetVolumeKm,
			...(prev ? { prevVolumeKm: prev.targetVolumeKm } : {}),
			...(long > 0 ? { longKm: long } : {}),
			peakLongKm,
			...(prevLong !== undefined && long > 0 && long < prevLong - 0.05
				? { longRunDips: true }
				: {}),
			...(i + 1 < totalWeeks ? { nextPhase: weeks[i + 1]!.phase } : { isLast: true }),
			...(opts.goalName ? { goalName: opts.goalName } : {}),
			...(weeksToRace !== undefined ? { weeksToRace } : {}),
			keySessions,
		};
	});
}

/** A week's long-run target in km, read from its own session. */
function longRunKmOf(w: PlannedWeek): number {
	const long = w.sessions.find((s) => s.type === 'long');
	return long?.prescription?.targetDistanceKm ?? 0;
}

/* --------------------------------- prompt --------------------------------- */

/** What each phase is for, in one plain sentence. Unit-free and beginner-readable. */
const PHASE_PURPOSE: Record<string, string> = {
	base: 'This is a base week, where the easy running builds the aerobic foundation the rest of the plan rests on.',
	build: 'This is a build week, pushing on from the base.',
	peak: 'This is a peak week, sharpening you and rehearsing your goal pace.',
	taper: 'This is a taper week, cutting the volume so you arrive at the race fresh, with short efforts to keep your legs sharp.',
	recovery: 'This is a recovery week, kept easy so the race effort settles in.',
};

/**
 * Ask the model for one paragraph per week. The prompt is explicit that every
 * figure must already be in the week's facts and that no distance or pace may be
 * written, so most replies pass the gate untouched.
 */
export function buildWeekNarrationPrompt(weeks: WeekNarrationFacts[]): { system: string; user: string } {
	const system = `${WRITING_RULES}

You are a running coach writing one short paragraph for each week of a training plan the runner just built. Each paragraph says why the week is shaped the way it is and how it helps the runner reach the goal.
- Write two to four plain sentences per week, as one block of prose. No lists, no headings, no greeting.
- Use the week's own data: its phase, how its volume moves, its key sessions, where its long run sits on the plan, and what it builds toward.
- Name the key sessions by the titles given. Do not name a session the data does not list.
- Say only what the data supports. Every number you write must already appear in that week's data. Never do your own arithmetic, and never invent a count, a distance or a pace.
- Never write a distance in kilometres or miles, or a pace: the runner may read either unit, so describe the shape of the week in plain words instead.
- Never mention pain, injury or illness, and never give medical advice.
- Vary the wording week to week. Do not reuse the same sentence shape for every week.

Reply with ONLY a JSON array of strings, one paragraph per week, in the order given.`;

	const user = `Weeks, in order: ${JSON.stringify(weeks)}`;
	return { system, user };
}

/* --------------------------------- parse ---------------------------------- */

/**
 * Read the model's reply as one paragraph per expected week. Returns null when
 * there is no array to read, so the caller keeps the deterministic template. A
 * missing or non-string entry comes back as null, so that week falls back too.
 */
export function parseWeekNarrationReply(text: string, expected: number): (string | null)[] | null {
	const start = text.indexOf('[');
	const end = text.lastIndexOf(']');
	if (start === -1 || end <= start) return null;
	let parsed: unknown;
	try {
		parsed = JSON.parse(text.slice(start, end + 1));
	} catch {
		return null;
	}
	if (!Array.isArray(parsed)) return null;
	return Array.from({ length: expected }, (_, i) => {
		const entry = parsed[i];
		return typeof entry === 'string' && entry.trim() ? entry : null;
	});
}

/* ---------------------------------- gate ---------------------------------- */

/** One week's paragraph may not run long: it sits in a list. */
const MAX_LEN = 700;

// A baked distance or pace token, e.g. "5 km", "3.1 mi", "5:30 /km". The stored
// paragraph is read in either unit, so a reply that carries one is rejected and
// the deterministic template is used instead.
const BAKED_UNIT =
	/\d\s*(km|mi|kilometres?|kilometers?|miles?|metres?|meters?|yards?)\b|\b\d{1,2}:\d{2}\s*\/\s*(km|mi)\b/i;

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

/** Every number a text carries, digits and number words, as canonical digits. */
function numberSet(text: string): Set<string> {
	const out = new Set<string>();
	for (const m of text.match(/\d[\d.:]*\d|\d/g) ?? []) out.add(m.replace(/^0+(?=\d)/, ''));
	for (const m of text
		.toLowerCase()
		.match(
			/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred)\b/g,
		) ?? []) {
		out.add(NUM_WORDS[m]!);
	}
	return out;
}

/**
 * Clean one week's paragraph and keep it only when it is safe to show: non-empty
 * after sanitizing, within the length bound, carrying no distance or pace, and
 * stating no figure the week's own facts did not already contain. Returns the
 * cleaned text, or undefined so the caller uses the deterministic template.
 */
export function gateWeekNarration(facts: WeekNarrationFacts, candidate: string): string | undefined {
	const text = sanitizeText(candidate);
	if (!text) return undefined;
	if (text.length > MAX_LEN) return undefined;
	if (BAKED_UNIT.test(text)) return undefined;
	const allowed = numberSet(JSON.stringify(facts));
	for (const n of numberSet(text)) if (!allowed.has(n)) return undefined;
	return text;
}

/* -------------------------------- template -------------------------------- */

/** How the week's volume moves, in one plain clause, from the plan's own numbers. */
function volumeMoveClause(facts: WeekNarrationFacts): string | undefined {
	if (facts.phase === 'taper' || facts.phase === 'recovery') return undefined;
	if (facts.volumeIntent === 'build') return 'It builds on the week before.';
	if (facts.volumeIntent === 'ease') return 'It eases the volume back.';
	if (facts.volumeIntent === 'hold') return 'It holds about the same volume as last week.';
	if (facts.prevVolumeKm === undefined) return undefined;
	if (facts.volumeKm < facts.prevVolumeKm - 0.05) return 'It is a deliberate stepback, so you absorb the training.';
	if (facts.volumeKm > facts.prevVolumeKm + 0.05) return 'It builds on the week before.';
	return 'It holds about the same volume as last week.';
}

/** The key sessions that carry the week, named plainly, or undefined when there are none. */
function keySessionsClause(facts: WeekNarrationFacts): string | undefined {
	const titles = facts.keySessions.map((s) => s.title).filter(Boolean);
	if (!titles.length) return undefined;
	if (titles.length === 1) return `The week turns on the ${titles[0]}.`;
	const last = titles[titles.length - 1];
	return `The week turns on the ${titles.slice(0, -1).join(', ')} and the ${last}.`;
}

/** Where the long run sits on the plan's arc, in plain words. */
function longRunClause(facts: WeekNarrationFacts): string | undefined {
	if (facts.phase === 'recovery' || !facts.longKm) return undefined;
	if (facts.phase === 'taper') return 'The long run comes down with the taper.';
	if (facts.peakLongKm && facts.longKm >= facts.peakLongKm - 0.05) return 'This is the plan\u2019s longest long run.';
	if (facts.longRunDips) return 'The long run eases back this week before building again.';
	return undefined;
}

/** What the plan moves to after this week. */
function nextClause(facts: WeekNarrationFacts): string | undefined {
	if (facts.nextPhase && facts.nextPhase !== facts.phase) return `The ${facts.nextPhase} block starts next week.`;
	if (facts.isLast) return 'This is the final week of the plan.';
	return undefined;
}

/** The race, named by how far away it is, in whole weeks. */
function raceClause(facts: WeekNarrationFacts): string | undefined {
	if (facts.weeksToRace === undefined) return undefined;
	const name = facts.goalName ?? 'race';
	if (facts.weeksToRace === 0) return `This is race week for your ${name}.`;
	if (facts.weeksToRace > 0)
		return `Your ${name} is ${facts.weeksToRace} week${facts.weeksToRace === 1 ? '' : 's'} away.`;
	return `Your ${name} is behind you, so the week stays easy.`;
}

/**
 * The deterministic paragraph, used whenever the model is unavailable or its
 * reply is rejected. It reads as a note about the week and never states a
 * distance, since the stored text is read in either unit.
 */
export function templateWeekNarration(facts: WeekNarrationFacts): string {
	const parts = [
		PHASE_PURPOSE[facts.phase] ?? 'This week keeps your running moving forward.',
		volumeMoveClause(facts),
		keySessionsClause(facts),
		longRunClause(facts),
		raceClause(facts),
		nextClause(facts),
	].filter((p): p is string => !!p);
	return parts.join(' ');
}

/* ------------------------------- generation ------------------------------- */

/** Weeks per model call, chosen so one reply stays well inside the output cap. */
export const NARRATION_BATCH_SIZE = 8;

export interface WeekNarrationResult {
	narrations: string[];
	usedAi: boolean;
	model?: string;
}

/**
 * Write one paragraph per week, in batches, and always return a usable array:
 * the model's paragraph where it was kept, the deterministic template otherwise.
 */
export async function generateWeekNarrations(
	env: Env,
	weeks: WeekNarrationFacts[],
): Promise<WeekNarrationResult> {
	const out: string[] = weeks.map((w) => templateWeekNarration(w));
	let usedAi = false;
	let model: string | undefined;
	for (let b = 0; b < weeks.length; b += NARRATION_BATCH_SIZE) {
		const part = weeks.slice(b, b + NARRATION_BATCH_SIZE);
		try {
			const { system, user } = buildWeekNarrationPrompt(part);
			const messages: AiMessage[] = [
				{ role: 'system', content: system },
				{ role: 'user', content: user },
			];
			const res = await runAi(env, messages, { maxTokens: Math.min(4000, 300 + part.length * 220) });
			const parsed = parseWeekNarrationReply(res.text, part.length);
			if (!parsed) continue;
			usedAi = true;
			model = res.model;
			parsed.forEach((candidate, i) => {
				if (candidate == null) return;
				const kept = gateWeekNarration(part[i]!, candidate);
				if (kept) out[b + i] = kept;
			});
		} catch {
			// This batch keeps its deterministic templates.
		}
	}
	return { narrations: out, usedAi, ...(model ? { model } : {}) };
}

/** One plan week to narrate: its row id and the facts it is written from. */
export interface StoredNarrationWeek {
	id: string;
	facts: WeekNarrationFacts;
}

/**
 * Write a plan's week paragraphs, run after the plan is saved (via waitUntil),
 * so no request waits on the model. Each paragraph is gated before it is
 * stored; the deterministic template stands where the model failed. Marks the
 * plan's narration ready so the plan page stops showing its in-progress state.
 */
export async function narrateAndStoreWeeks(
	env: Env,
	db: Db,
	planId: string,
	weeks: StoredNarrationWeek[],
): Promise<void> {
	if (!weeks.length) {
		await markNarrationReady(db, planId);
		return;
	}
	try {
		const result = await generateWeekNarrations(
			env,
			weeks.map((w) => w.facts),
		);
		for (let i = 0; i < weeks.length; i++) {
			const text = result.narrations[i];
			if (text) {
				await db
					.update(schema.planWeeks)
					.set({ narrationText: text })
					.where(eq(schema.planWeeks.id, weeks[i]!.id));
			}
		}
		await db.insert(schema.aiJobs).values({
			id: crypto.randomUUID(),
			type: 'week_narration',
			status: result.usedAi ? 'ok' : 'error',
			modelUsed: result.model ?? 'template',
			latencyMs: 0,
		});
	} catch {
		await db
			.insert(schema.aiJobs)
			.values({ id: crypto.randomUUID(), type: 'week_narration', status: 'error', modelUsed: 'template' })
			.catch(() => {});
	}
	await markNarrationReady(db, planId);
}

/** Flip the plan's narration state to ready. Best-effort: a write failure is silent. */
async function markNarrationReady(db: Db, planId: string): Promise<void> {
	try {
		const rows = await db
			.select({ params: schema.plans.params })
			.from(schema.plans)
			.where(eq(schema.plans.id, planId))
			.limit(1);
		const params = rows[0]?.params ?? {};
		await db
			.update(schema.plans)
			.set({ params: { ...params, narrationState: 'ready' } })
			.where(eq(schema.plans.id, planId));
	} catch {
		// The page falls back to the deterministic reason if this never lands.
	}
}
