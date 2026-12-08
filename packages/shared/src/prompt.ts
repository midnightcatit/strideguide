/**
 * The prompt standard (docs/prompt-standard.md).
 *
 * Every generation prompt the app sends a model is assembled from the same
 * parts, so each one states a clear role and a single job, gives the model only
 * the grounded facts it may draw on, carries an explicit output contract the
 * caller validates, says what is out of scope and what to do there, and embeds
 * the writing rules. The pure gate at the bottom is the deterministic backstop: it
 * keeps a reply only when every number in it was in the facts it was given and,
 * where the stored text must stay unit-free, when it carries no distance or
 * pace. Nothing here calls a provider, so it is cheap to test and I/O-free.
 *
 * This module is also the single home for the grounding gate. The session why,
 * the week paragraph, the day insight and the plan review all used to carry
 * their own copy of the number and distance checks; they now share this one, so
 * a fix or a stricter rule lands everywhere at once.
 */
import { WRITING_RULES, sanitizeText } from './writing';

/* ------------------------------ the standard ------------------------------ */

/** One prompt, described in parts so every prompt shares the same shape. */
export interface PromptSpec {
	/** Who the model is, one line, e.g. "a running coach". */
	role: string;
	/** The single job, one line. */
	job: string;
	/** The grounded facts the reply may draw on, one rule per line. */
	grounded: string[];
	/** The output contract: the shape the caller will validate. */
	contract: string[];
	/** What is in scope, and what to do out of scope. */
	scope?: string[];
	/** Rules specific to this prompt. */
	rules?: string[];
}

/** One shared grounding line, so every prompt says the same thing the same way. */
export const GROUND_ONLY_FACTS =
	'Use only the facts you are given. Never invent a number, a distance, a pace, a name or a claim that is not in them.';

/** The no-invented-number rule: the engine and the runner's logs own every figure. */
export const NO_INVENTED_NUMBER =
	'Write no number that is not already in the facts, and never do your own arithmetic.';

/** The unit-safety rule for text that is stored and read in either unit. */
export const NO_DISTANCE_OR_PACE =
	'Never write a distance or a pace. The text is stored and read in kilometres or miles, so describe the shape in plain words instead.';

/** What to do when the facts do not cover something, instead of guessing. */
export const OUT_OF_SCOPE_ANSWER =
	'If the facts do not cover something, say plainly what you would need to know rather than guessing.';

function bullets(lines: string[]): string {
	return lines.map((line) => `- ${line}`).join('\n');
}

/**
 * Assemble a system prompt from its parts, in the standard order: the writing
 * rules first, then the role and single job, then the grounding, the output
 * contract, the scope and the prompt-specific rules. A section with no lines is
 * dropped, so a prompt carries only what it needs.
 *
 * The name is the one the writing guard in
 * `packages/shared/src/writing-guard.test.ts` looks for, so a file that builds
 * its prompt through this function carries the writing rules by construction.
 */
export function writingSystemPrompt(spec: PromptSpec): string {
	const blocks = [`${WRITING_RULES}`, `You are ${spec.role}. ${spec.job}`];
	if (spec.grounded.length) blocks.push(`Facts you may use:\n${bullets(spec.grounded)}`);
	if (spec.contract.length) blocks.push(`Output:\n${bullets(spec.contract)}`);
	if (spec.scope?.length) blocks.push(`Scope:\n${bullets(spec.scope)}`);
	if (spec.rules?.length) blocks.push(`Rules:\n${bullets(spec.rules)}`);
	return blocks.join('\n\n');
}

/* ---------------------------------- gate ---------------------------------- */

/**
 * Every number word the gate understands, mapped to its value, longest matched
 * first. The full set is kept so an unsupported quantity written in words
 * ("thirteen hard sessions") is caught, not read as no number at all.
 */
const NUMBER_WORDS: Record<string, string> = {
	zero: '0',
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
	thirteen: '13',
	fourteen: '14',
	fifteen: '15',
	sixteen: '16',
	seventeen: '17',
	eighteen: '18',
	nineteen: '19',
	twenty: '20',
	thirty: '30',
	forty: '40',
	fifty: '50',
	sixty: '60',
	seventy: '70',
	eighty: '80',
	ninety: '90',
	hundred: '100',
	thousand: '1000',
};

/** Alternation of every number word, longest first so "fourteen" beats "four". */
const NUMBER_WORD_ALT = Object.keys(NUMBER_WORDS)
	.sort((a, b) => b.length - a.length)
	.join('|');

/**
 * Every number a text carries, as canonical strings: clock tokens ("5:30"),
 * decimals ("8.1"), whole digit runs with their leading zeros stripped, and the
 * number words above. Clock tokens and their digit runs are both kept, so a
 * reply that says "45 min" for a logged "45:00" reads as a restatement, not a
 * new figure.
 */
export function numberTokens(text: string): Set<string> {
	const out = new Set<string>();
	for (const m of text.match(/\d{1,2}:\d{2}(?::\d{2})?/g) ?? []) out.add(m);
	for (const m of text.match(/\d+\.\d+/g) ?? []) out.add(m);
	for (const m of text.match(/\d+/g) ?? []) out.add(m.replace(/^0+(?=\d)/, ''));
	const words = new RegExp(`\\b(?:${NUMBER_WORD_ALT})\\b`, 'g');
	for (const m of text.toLowerCase().match(words) ?? []) out.add(NUMBER_WORDS[m]!);
	return out;
}

/**
 * A baked distance or pace: a digit or a number word before a distance unit, or
 * a clock pace. Both forms are rejected, since the stored text is read in either
 * unit, so a reply that carries a distance at all is dropped.
 */
const BAKED_UNIT = new RegExp(
	`(?:\\d|\\b(?:${NUMBER_WORD_ALT}))\\s*(?:km|mi|kilometres?|kilometers?|miles?|metres?|meters?|yards?)\\b|\\b\\d{1,2}:\\d{2}\\s*/\\s*(?:km|mi)\\b`,
	'i',
);

/** True when the text bakes in a distance in kilometres or miles, or a pace. */
export function hasBakedUnit(text: string): boolean {
	return BAKED_UNIT.test(text);
}

/** Common words dropped before comparing two lines for the same claim. */
const STOP = new Set([
	'this',
	'that',
	'these',
	'those',
	'your',
	'their',
	'with',
	'from',
	'into',
	'about',
	'over',
	'under',
	'after',
	'before',
	'when',
	'where',
	'which',
	'what',
	'have',
	'has',
	'had',
	'will',
	'would',
	'can',
	'could',
	'should',
	'more',
	'most',
	'than',
	'then',
	'they',
	'them',
	'also',
	'just',
	'very',
	'same',
	'like',
	'because',
	'while',
	'still',
	'only',
	'onto',
	'upon',
	'each',
	'some',
	'such',
	'both',
	'other',
	'another',
	'does',
]);

/** The content words of a line, for comparing whether it is still the same claim. */
function contentWords(text: string): string[] {
	return (
		text
			.toLowerCase()
			.match(/[a-z]+/g)
			?.filter((w) => w.length > 2 && !STOP.has(w)) ?? []
	);
}

/** How much of the original's content the candidate still carries, 0 to 1. */
export function overlap(original: string, candidate: string): number {
	const want = new Set(contentWords(original));
	if (!want.size) return 1;
	const got = new Set(contentWords(candidate));
	let shared = 0;
	for (const w of want) if (got.has(w)) shared++;
	return shared / want.size;
}

/** Why the gate would not keep a reply. Named so a caller can record or read it. */
export type GroundedRejectReason =
	'empty' | 'too_long' | 'ratio' | 'distance' | 'number' | 'overlap';

/** What a gate run is judged against, so the same gate bounds every prompt. */
export interface GroundedGateOptions {
	/** The serialized facts the reply may draw on; every number in the reply must appear here. */
	factsText: string;
	/** The hard upper bound on the cleaned reply's length. */
	maxLength: number;
	/** When true, reject a reply that bakes a distance or a pace. */
	banUnits?: boolean;
	/** When set, the ratio and overlap rules are judged against this original line. */
	originalText?: string;
	/** The smallest allowed ratio of the reply's length to the original's. */
	minRatio?: number;
	/** The largest allowed ratio of the reply's length to the original's. */
	maxRatio?: number;
	/** The share of the original's content words the reply must still carry. */
	minOverlap?: number;
}

/** The gate's verdict on a reply: the cleaned text, or the rule that rejected it. */
export interface GroundedVerdict {
	text?: string;
	rejectedBy?: GroundedRejectReason;
}

/**
 * Judge text that is already cleaned: non-empty, within the length bound, within
 * the length ratio and over the content overlap when an original is given,
 * carrying no distance or pace when units are banned, and stating no number the
 * facts did not already carry. Pure, so a caller that cleans text itself can use
 * this directly; most callers use {@link gateGroundedText}.
 */
export function checkGroundedText(text: string, opts: GroundedGateOptions): GroundedVerdict {
	if (!text) return { rejectedBy: 'empty' };
	if (text.length > opts.maxLength) return { rejectedBy: 'too_long' };
	if (opts.originalText !== undefined) {
		const ratio = text.length / Math.max(1, opts.originalText.length);
		if (
			(opts.minRatio !== undefined && ratio < opts.minRatio) ||
			(opts.maxRatio !== undefined && ratio > opts.maxRatio)
		)
			return { rejectedBy: 'ratio' };
	}
	if (opts.banUnits && BAKED_UNIT.test(text)) return { rejectedBy: 'distance' };
	const allowed = numberTokens(opts.factsText);
	for (const n of numberTokens(text)) if (!allowed.has(n)) return { rejectedBy: 'number' };
	if (
		opts.originalText !== undefined &&
		opts.minOverlap !== undefined &&
		overlap(opts.originalText, text) < opts.minOverlap
	)
		return { rejectedBy: 'overlap' };
	return { text };
}

/**
 * Clean a reply and keep it only when it is grounded, as described in
 * {@link checkGroundedText}. Returns the cleaned text, or the rule that rejected
 * it, so a caller can keep its deterministic fallback and record why.
 */
export function gateGroundedText(candidate: string, opts: GroundedGateOptions): GroundedVerdict {
	return checkGroundedText(sanitizeText(candidate), opts);
}
