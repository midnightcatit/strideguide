import { z } from 'zod';
import { formatDistance, formatPace, type Units } from '@strideguide/shared/units';
import {
	GROUND_ONLY_FACTS,
	OUT_OF_SCOPE_ANSWER,
	writingSystemPrompt,
} from '@strideguide/shared/prompt';
import { decideChoice, type JevOptions } from './jev';
import type { AiMessage } from './ai';

/**
 * The coach's scope, grounding and prompt, kept out of the route so the rules
 * are in one place and cheap to test. The route owns the database reads; this
 * module owns the pure decisions: what the coach may answer, what facts it is
 * given, and the prompt it runs on.
 *
 * Two boundaries hold here. First, scope: the coach answers running and
 * training questions about the runner's own plan and data, and a typed read
 * turns anything else away before the model is called. Second, grounding: the
 * model is only ever handed facts the app already holds (the plan, logs,
 * imported activities, a short trend read and the knowledge base), and the
 * prompt forbids any number that is not in those facts. The model narrates; the
 * app supplies every figure.
 */

// ---------------------------------------------------------------------------
// Scope
// ---------------------------------------------------------------------------

export const SCOPES = ['in_scope', 'off_topic'] as const;
export type Scope = (typeof SCOPES)[number];

const scopeSchema = z.enum(SCOPES);

export interface ScopeAssessment {
	scope: Scope;
	confidence: number;
}

/** Minimum confidence before an off-topic read replaces the coach answer. */
export const SCOPE_CONFIDENCE = 0.5;

/**
 * The plain line shown instead of a coach answer when a message is off topic.
 * It leads with the boundary in plain words: the coach answers questions about
 * the runner's training, their plan and sessions, their logs and how they are
 * responding to training, and this app. It names no product jargon and gives no
 * advice outside training.
 */
export const SCOPE_REPLY =
	'I only answer questions about your training: your plan and sessions, your logs, how you are responding to training, and this app. That question sits outside all of that. Ask me about a workout in your plan, how your training is going, or what to do next.';

/**
 * A typed scope read on a coach message, decided by Jev. It decides one thing:
 * whether the message is a running or training question the coach should answer.
 * Like the safety read it never writes the reply, and it only turns a message
 * away when it is confident, so the coach still answers normally when the model
 * is unsure or unavailable.
 */
export async function classifyScope(
	env: { OPENROUTER_API_KEY?: string },
	message: string,
	opts: JevOptions = {},
): Promise<ScopeAssessment | null> {
	const decision = await decideChoice<Scope>(
		env,
		message,
		{
			id: 'scope',
			instructions:
				'Is this a running or training question the runner is asking about their own plan, sessions, logs or training?',
			options: {
				in_scope:
					'A question or remark about running, strength training, the runner\'s own plan or sessions, their logged workouts, how they are responding to training, recovery from training, or how to train. General running and strength questions count.',
				off_topic:
					'Anything else, including everyday tasks and general how-to that are not about the runner\'s training: general knowledge, coding, weather, travel, moving or household jobs (for example getting furniture through a door), other sports unrelated to running, medical questions that are not about training, or chit-chat.',
			},
			schema: scopeSchema,
		},
		opts,
	);
	return decision ? { scope: decision.value, confidence: decision.confidence } : null;
}

/** True when a scope read is confident enough to turn the message away. */
export function shouldDecline(assessment: ScopeAssessment | null): boolean {
	return !!assessment && assessment.scope === 'off_topic' && assessment.confidence >= SCOPE_CONFIDENCE;
}

// ---------------------------------------------------------------------------
// Grounding: the facts the coach is handed
// ---------------------------------------------------------------------------

export interface CoachSession {
	day: number;
	modality: string;
	type: string;
	distanceKm?: number | null;
	intensity?: string | null;
}

export interface CoachWeek {
	weekNumber: number;
	phase?: string | null;
	focus?: string | null;
	startDate?: string | null;
	endDate?: string | null;
	targetVolumeKm?: number | null;
	sessions: CoachSession[];
}

export interface CoachLog {
	date: string;
	distanceKm?: number | null;
	durationSec?: number | null;
	paceSecPerKm?: number | null;
	rpe?: number | null;
	strength?: boolean;
}

export interface CoachActivity {
	date: string;
	modality: string;
	type?: string | null;
	distanceKm?: number | null;
	paceSecPerKm?: number | null;
}

export interface CoachKnowledge {
	type: string;
	summary: string;
}

export interface CoachInput {
	goal?: { profileSlug: string; targetDate?: string | null } | null;
	weeks: CoachWeek[];
	logs: CoachLog[];
	activities: CoachActivity[];
	knowledge: CoachKnowledge[];
	today: string;
}

/** One thing the answer leaned on, named for the runner. */
export type CoachSourceKind = 'plan' | 'logs' | 'activities' | 'trends' | 'knowledge';

export interface CoachSource {
	kind: CoachSourceKind;
	label: string;
}

export interface CoachContext {
	lines: string[];
	sources: CoachSource[];
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 0 = Monday … 6 = Sunday for an ISO date. */
function weekdayOf(iso: string): number {
	return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Whole days from `a` to `b`, both ISO dates. */
function daysBetween(a: string, b: string): number {
	const t = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
	return Math.round((t(b) - t(a)) / 86_400_000);
}

function isoMinusDays(iso: string, days: number): string {
	const d = new Date(`${iso}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - days);
	return d.toISOString().slice(0, 10);
}

/** Compress a plan's weeks into its phase arc, e.g. "W1-4 base, W5-9 build". */
function phaseArc(weeks: CoachWeek[]): string {
	const withPhase = [...weeks]
		.filter((w) => w.phase)
		.sort((a, b) => a.weekNumber - b.weekNumber);
	const spans: string[] = [];
	let start = 0;
	let end = 0;
	let phase = '';
	for (const w of withPhase) {
		const p = w.phase as string;
		if (p !== phase) {
			if (phase) spans.push(`${spanLabel(start, end)} ${phase}`);
			start = w.weekNumber;
			phase = p;
		}
		end = w.weekNumber;
	}
	if (phase) spans.push(`${spanLabel(start, end)} ${phase}`);
	return spans.join(', ');
}

function spanLabel(start: number, end: number): string {
	return start === end ? `W${start}` : `W${start}-${end}`;
}

function truncate(text: string, max: number): string {
	const t = text.trim();
	return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Build the fact block and the source list the coach answer is grounded in,
 * from data the app already holds. Pure: the route reads the rows, this shapes
 * them, so a test can pin the wording and the no-invented-figure rules.
 */
export function buildCoachContext(input: CoachInput, units: Units): CoachContext {
	const lines: string[] = [];
	const sources: CoachSource[] = [];

	const current =
		input.weeks.find((w) => w.startDate && w.endDate && input.today >= w.startDate && input.today <= w.endDate) ??
		[...input.weeks].sort((a, b) => a.weekNumber - b.weekNumber)[0];

	if (input.goal) {
		const days = input.goal.targetDate ? daysBetween(input.today, input.goal.targetDate) : null;
		lines.push(
			`Goal: ${input.goal.profileSlug}${input.goal.targetDate ? `, race on ${input.goal.targetDate}${days !== null && days >= 0 ? ` (${days} days away)` : ''}` : ''}.`,
		);
	}

	if (input.weeks.length) {
		const arc = phaseArc(input.weeks);
		const total = input.weeks.length;
		const cur = current ? ` Currently in week ${current.weekNumber} of ${total}${current.phase ? ` (${current.phase})` : ''}.` : '';
		lines.push(`Plan: ${total} training weeks.${cur}${arc ? ` Phases: ${arc}.` : ''}`);
		sources.push({
			kind: 'plan',
			label: current ? `Your plan, week ${current.weekNumber}${current.phase ? ` (${current.phase})` : ''}` : 'Your plan',
		});
	}

	if (current && current.sessions.length) {
		const sessions = [...current.sessions].sort((a, b) => a.day - b.day);
		const described = sessions.map((s) => {
			const wd = current.startDate ? DAYS[(weekdayOf(current.startDate) + s.day) % 7] : DAYS[s.day % 7];
			const bits = [s.type];
			if (s.distanceKm) bits.push(formatDistance(s.distanceKm, units));
			if (s.intensity) bits.push(s.intensity);
			return `${wd} ${bits.join(' ')}`;
		});
		lines.push(
			`This week's sessions${current.targetVolumeKm ? ` (planned ${formatDistance(current.targetVolumeKm, units)})` : ''}: ${described.join('; ')}.`,
		);
	}

	if (input.logs.length) {
		const runs = input.logs.filter((l) => !l.strength && l.distanceKm);
		const strength = input.logs.filter((l) => l.strength);
		if (runs.length) {
			const recent = runs
				.slice(0, 6)
				.map((l) => {
					const pace = l.paceSecPerKm ? ` at ${formatPace(l.paceSecPerKm, units)}` : '';
					const rpe = l.rpe ? `, RPE ${l.rpe}` : '';
					return `${l.date} ${formatDistance(l.distanceKm as number, units)}${pace}${rpe}`;
				});
			lines.push(`Recent logged runs: ${recent.join('; ')}.`);
		}
		if (strength.length) {
			lines.push(
				`Recent logged strength sessions: ${strength
					.slice(0, 4)
					.map((l) => `${l.date}${l.rpe ? ` RPE ${l.rpe}` : ''}`)
					.join('; ')}.`,
			);
		}
		sources.push({ kind: 'logs', label: `Your last ${input.logs.length} logged sessions` });
	}

	if (input.activities.length) {
		const recent = input.activities
			.slice(0, 5)
			.map((a) => {
			const bits = [a.type ?? a.modality];
			if (a.distanceKm) bits.push(formatDistance(a.distanceKm, units));
			if (a.paceSecPerKm) bits.push(formatPace(a.paceSecPerKm, units));
			return `${a.date} ${bits.join(' ')}`;
		});
		lines.push(`Imported activities: ${recent.join('; ')}.`);
		sources.push({ kind: 'activities', label: 'Your imported activities' });
	}

	const trends = trendFacts(input.logs, units, input.today);
	if (trends) {
		lines.push(trends);
		sources.push({ kind: 'trends', label: 'Your recent volume and pace' });
	}

	for (const k of input.knowledge) {
		lines.push(`Knowledge base (${k.type}): ${truncate(k.summary, 260)}`);
	}
	if (input.knowledge.length) {
		sources.push({ kind: 'knowledge', label: 'The training knowledge base' });
	}

	return { lines, sources };
}

/** A short, honest trend read from the runner's own logs: weekly volume and pace. */
function trendFacts(logs: CoachLog[], units: Units, today: string): string | null {
	const runs = logs.filter((l) => !l.strength && l.distanceKm);
	if (!runs.length) return null;
	const cut7 = isoMinusDays(today, 6);
	const cut14 = isoMinusDays(today, 13);
	const sum = (arr: CoachLog[]) => arr.reduce((n, l) => n + (l.distanceKm ?? 0), 0);
	const recent = runs.filter((l) => l.date >= cut7);
	const prior = runs.filter((l) => l.date >= cut14 && l.date < cut7);
	const bits: string[] = [];
	if (recent.length) {
		const r = sum(recent);
		const p = sum(prior);
		if (p > 0) {
			const dir = r >= p ? 'up from' : 'down from';
			bits.push(`${formatDistance(r, units)} in the last 7 days, ${dir} ${formatDistance(p, units)} the 7 before`);
		} else {
			bits.push(`${formatDistance(r, units)} in the last 7 days`);
		}
	}
	if (recent.length >= 2) {
		const avgRpe = recent.filter((l) => l.rpe).map((l) => l.rpe as number);
		if (avgRpe.length) {
			const mean = avgRpe.reduce((n, v) => n + v, 0) / avgRpe.length;
			bits.push(`average effort RPE ${mean.toFixed(1)} in the last 7 days`);
		}
	}
	const paced = runs
		.filter((l) => l.paceSecPerKm)
		.sort((a, b) => (a.date < b.date ? 1 : -1));
	if (paced.length >= 4) {
		const avg = (arr: CoachLog[]) => arr.reduce((n, l) => n + (l.paceSecPerKm ?? 0), 0) / arr.length;
		const latest = avg(paced.slice(0, 3));
		const earlier = avg(paced.slice(3, 6));
		const dir = latest < earlier ? 'faster' : 'slower';
		bits.push(`recent runs averaging ${formatPace(latest, units)}, ${dir} than the runs before them`);
	}
	return bits.length ? `Trends: ${bits.join('; ')}.` : null;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

/**
 * The system prompt and the fact block for one coach answer, built to the shared
 * prompt standard (`docs/prompt-standard.md`). The role, the single job, the
 * grounding contract (facts only, no invented figure, name what is missing), the
 * output shape, the scope and the runner's units are stated as parts, and the
 * builder embeds the writing rules, so the coach prompt cannot drift off the
 * standard. Pure: it takes the pre-shaped fact lines, so a test can pin the
 * wording.
 */
export function buildCoachMessages(lines: string[], units: Units): AiMessage[] {
	const unitWord =
		units === 'imperial' ? 'miles, with pace per mile' : 'kilometres, with pace per kilometre';
	const messages: AiMessage[] = [
		{
			role: 'system',
			content: writingSystemPrompt({
				role: 'Stride, a running and strength coach for one runner',
				job: "Answer the runner's question about their own plan, sessions, logs and training directly and practically.",
				grounded: [
					'Ground every answer in the runner context and the knowledge-base reference given to you. If they do not cover the question, say plainly what you would need to know.',
					GROUND_ONLY_FACTS,
					OUT_OF_SCOPE_ANSWER,
				],
				contract: [
					'Reply with only your answer, as plain prose. No headings and no lists, and keep it to two to four short sentences unless the question needs steps.',
					`The runner uses ${unitWord}. Give every distance and pace in those units, and restate in those units any figure you quote from the knowledge base or the runner context.`,
				],
				scope: [
					"Answer only running and training questions about this runner's own plan, sessions, logs and the knowledge base. Anything outside that is out of scope: say briefly that you cover running and training and stop.",
					'This is training guidance, not medical advice. For pain, injury or illness, tell the runner to see a professional.',
				],
				rules: ['If the evidence is weak or mixed, say so.'],
			}),
		},
	];
	if (lines.length) {
		messages.push({ role: 'system', content: `Facts about this runner:\n${lines.join('\n')}` });
	}
	return messages;
}
