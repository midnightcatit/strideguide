/**
 * Rewording a session's reason with the model, safely.
 *
 * The engine composes the reason deterministically (plan/why.ts). This module
 * lets the chat model say the same things better, and holds the pure guards that
 * keep it honest: the prompt, built to the shared prompt standard
 * (docs/prompt-standard.md), the reply parser, and a gate that runs every
 * candidate line through sanitizeText and rejects anything empty, outside a
 * length or ratio bound, baking in a distance or pace, stating a number the
 * original did not have, or materially different from the line it rewrites. The
 * shared grounding gate (packages/shared/src/prompt.ts) holds the number and
 * distance checks, so a fix lands here and in every other prompt at once.
 * Nothing here calls a provider, so it is cheap to test and free of I/O.
 */
import type { Modality, SessionWhy } from '../types';
import { sanitizeText } from '../writing';
import {
	checkGroundedText,
	GROUND_ONLY_FACTS,
	NO_DISTANCE_OR_PACE,
	NO_INVENTED_NUMBER,
	writingSystemPrompt,
	type GroundedRejectReason,
} from '../prompt';

/** The parts of a reason, so the gate can judge each line on its own. */
export const WHY_FIELDS = ['role', 'dayReason', 'planContext'] as const;
export type WhyField = (typeof WHY_FIELDS)[number];

/** What the model is told about one session, so it can reword its lines. */
export interface WhyRephraseInput {
	/** Day offset in the week (0 = Monday), for context only. */
	day: number;
	title: string;
	weekNumber: number;
	phase: string;
	/**
	 * The modality the session trains. A mobility, strength, walking or recovery
	 * session is not a run, so the model is told not to force a running frame on it.
	 */
	modality?: Modality;
	/** The goal's name, the same for every session in one plan. */
	goalName?: string;
	/** The deterministic reason, the only thing the model may reword. */
	reason: SessionWhy;
}

/**
 * Ask the model to write a short, useful note for each session from the lines it
 * is given. The note says what the session is doing, why it sits where it does
 * and how it fits the goal, and ends with one practical focus. It may reword and
 * combine the given lines and add that one focus, but nothing else: a new fact or
 * a number is a failure the gate catches, and the prompt says so plainly first so
 * most replies never need the gate.
 */
export function buildWhyRephrasePrompt(inputs: WhyRephraseInput[]): {
	system: string;
	user: string;
} {
	const goal = inputs.find((i) => i.goalName)?.goalName;
	const system = writingSystemPrompt({
		role: 'a running coach writing a short note on each session of a training plan',
		job: 'Write each note so it is genuinely useful: say what the session is doing, why it sits where it does, and how it fits the plan and the goal, then close the note with one practical focus.',
		grounded: [
			'Each session comes with the modality it trains, the role it plays, why it sits on its day, and how it fits the plan, as one line each. Ground everything else in those lines.',
			"The practical focus is the one thing you may add, and it must follow from the session's own role. Do not add a fact about the plan or the runner that is not already there.",
			GROUND_ONLY_FACTS,
			NO_INVENTED_NUMBER,
			NO_DISTANCE_OR_PACE,
		],
		contract: [
			'Reply with ONLY a JSON array, one object per session, in the same order.',
			'Each object carries the same keys as the lines given for that session (role, dayReason, planContext), each a plain string, and omits a key for a line that was not given.',
			'Write nothing before or after the array.',
		],
		scope: [
			'This is training guidance, not medical advice. Never mention injury, pain or illness.',
		],
		rules: [
			'A session is only a run when its modality is running. Never call a strength, mobility, walking or recovery session a run, and never imply it sits before or after a run unless the line already says so.',
			"Never restate the session's title. The reader already sees it.",
			'Keep each line to one or two plain sentences. Put the practical focus once, in the first line you write for the session, not in every line.',
			'Give every line new wording. Never hand a line back exactly as it was given, but never change what it says.',
		],
	});

	const rows = inputs.map((i) => ({
		day: i.day,
		title: i.title,
		week: i.weekNumber,
		phase: i.phase,
		modality: i.modality ?? null,
		role: i.reason.role ?? null,
		dayReason: i.reason.dayReason ?? null,
		planContext: i.reason.planContext ?? null,
	}));
	const user = `${goal ? `Goal: ${goal}. ` : ''}Reword the notes on these sessions, in order, one object each: ${JSON.stringify(rows)}`;
	return { system, user };
}

/**
 * Read the model's reply as one partial reason per session. Returns null when
 * there is no array to read, so the caller keeps the deterministic reasons. A
 * row that is not an object, or carries no usable line, comes back as null.
 */
export function parseWhyRephraseReply(text: string): (Partial<SessionWhy> | null)[] | null {
	const start = text.indexOf('[');
	const end = text.lastIndexOf(']');
	if (start === -1 || end === -1 || end <= start) return null;
	let parsed: unknown;
	try {
		parsed = JSON.parse(text.slice(start, end + 1));
	} catch {
		return null;
	}
	if (!Array.isArray(parsed)) return null;
	return parsed.map((entry) => {
		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
		const row = entry as Record<string, unknown>;
		const out: Partial<SessionWhy> = {};
		for (const field of WHY_FIELDS) {
			const value = row[field];
			if (typeof value === 'string' && value.trim()) out[field] = value;
		}
		return Object.keys(out).length ? out : null;
	});
}

/* --------------------------------- gate ----------------------------------- */

/** One rephrased line may not exceed the stored schema's own bound. */
const MAX_LEN = 600;
/**
 * A rephrase may be this much shorter or longer than the line it rewrites. The
 * upper bound is generous because the note now ends with one practical focus,
 * which can add a short clause to a terse line; the overlap rule below still
 * holds the line to the same claim, and MAX_LEN caps the absolute size.
 */
const MIN_RATIO = 0.5;
const MAX_RATIO = 2.5;
/** Share of the original's content words the rephrase must still carry. */
const MIN_OVERLAP = 0.3;

/** Why the gate would not keep a rephrased line. Named so a failure can be read. */
export type WhyRejectReason = GroundedRejectReason;

/** The gate's verdict on one line: the cleaned text, or the rule that rejected it. */
export interface WhyLineVerdict {
	text?: string;
	rejectedBy?: WhyRejectReason;
}

/**
 * Clean one rephrased line and judge it on its own: non-empty after sanitizing,
 * within the length bound, within the length ratio of the original, carrying no
 * distance or pace, carrying no number the original did not have, and still close
 * enough in content. Returns the cleaned line, or the rule that rejected it, so a
 * caller can keep the deterministic line and say why.
 */
export function gateReasonDetail(original: string, candidate: string): WhyLineVerdict {
	const verdict = checkGroundedText(sanitizeText(candidate), {
		factsText: original,
		maxLength: MAX_LEN,
		banUnits: true,
		originalText: original,
		minRatio: MIN_RATIO,
		maxRatio: MAX_RATIO,
		minOverlap: MIN_OVERLAP,
	});
	return { text: verdict.text, rejectedBy: verdict.rejectedBy };
}

/**
 * Clean one rephrased line and accept it only when it is a fair rewrite of the
 * original. Returns the cleaned line, or undefined so the caller keeps the
 * deterministic one.
 */
export function gateReason(original: string, candidate: string): string | undefined {
	return gateReasonDetail(original, candidate).text;
}

/** The gate's verdict on a whole reason, with why each line was not kept. */
export interface WhyGateOutcome {
	/** The accepted lines, present only when at least one line changed. */
	why?: SessionWhy;
	/** Lines whose rewrite broke a rule, named by the rule. */
	rejected: { field: WhyField; reason: WhyRejectReason }[];
	/** Lines the model returned unchanged, so there was nothing to store. */
	unchanged: number;
}

/**
 * Gate a whole reworded reason against the deterministic one. Only a line the
 * deterministic reason already had is considered, so the model can never add a
 * part that was not there. Reports the accepted lines, and for the rest whether
 * a rule rejected the line or it simply came back unchanged.
 */
export function gateWhyDetail(
	deterministic: SessionWhy,
	candidate: Partial<SessionWhy>,
): WhyGateOutcome {
	const out: SessionWhy = {};
	let changed = false;
	let unchanged = 0;
	const rejected: { field: WhyField; reason: WhyRejectReason }[] = [];
	for (const field of WHY_FIELDS) {
		const original = deterministic[field];
		const proposed = candidate[field];
		if (!original || !proposed) continue;
		const verdict = gateReasonDetail(original, proposed);
		if (verdict.text) {
			if (verdict.text !== original) {
				out[field] = verdict.text;
				changed = true;
			} else {
				unchanged++;
			}
		} else if (verdict.rejectedBy) {
			rejected.push({ field, reason: verdict.rejectedBy });
		}
	}
	return { ...(changed ? { why: out } : {}), rejected, unchanged };
}

/**
 * Gate a whole reworded reason against the deterministic one. Returns the
 * accepted lines, or undefined when nothing changed, so the caller stores no
 * `whyText` and the fallback stands.
 */
export function gateWhy(
	deterministic: SessionWhy,
	candidate: Partial<SessionWhy>,
): SessionWhy | undefined {
	return gateWhyDetail(deterministic, candidate).why;
}
