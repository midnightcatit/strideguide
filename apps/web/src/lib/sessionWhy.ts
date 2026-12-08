/**
 * The one definition of the reason to show for a session. The plan composes a
 * structured reason (`whyStructured`) and, once the plan is saved, the model
 * rewords it part by part (`whyText`). Every surface that shows a session's why
 * reads it through here, so the model's wording appears wherever the
 * deterministic one does and the two can never drift apart.
 *
 * The race line ("Your Half Marathon is 6 weeks away") is not part of the stored
 * reason. It is phrased here, at render time, from the goal's stored name and
 * target date, so a plan read offline or days later still shows the right count.
 * Any race sentence an older plan stored is dropped first, so the line never
 * appears twice.
 */

import type { SessionWhy } from '@strideguide/shared';
import { raceLine, stripRaceLine } from '@strideguide/shared/plan';
import type { ClientPrescription } from './plan';

/** The stored goal facts the live race line is phrased from. */
export interface RaceLineGoal {
	name: string;
	targetDate?: string | null;
}

/** Where the race line is measured from: the goal and the session's week start. */
export interface RaceLineContext {
	goal?: RaceLineGoal | null;
	from?: string | null;
}

/**
 * The merged reason, in parts. The model's rewording of a part wins over the
 * plan's own, since it is only stored when it passed the writing gate. When a
 * goal and a `from` day are given, the race line is phrased live and appended to
 * the plan context (after dropping any stored race sentence). Null when the
 * session carries no reason at all, so `{#if}` still falls through to the static
 * one-liner.
 */
export function mergeSessionWhy(
	p?: ClientPrescription | null,
	race?: RaceLineContext | null,
): SessionWhy | null {
	const base = p?.whyStructured ? { ...p.whyStructured, ...(p.whyText ?? {}) } : p?.whyText ?? null;
	const live = race?.goal && race.from ? raceLine(race.goal, race.from) : undefined;
	const cleaned = base?.planContext ? stripRaceLine(base.planContext) : undefined;
	const planContext = [cleaned, live].filter((s): s is string => !!s).join(' ') || undefined;
	if (!base && !planContext) return null;
	const out: SessionWhy = { ...(base ?? {}) };
	if (planContext) out.planContext = planContext;
	else delete out.planContext;
	return out;
}

/**
 * The reason as one line, for a card or a compact section: the first structured
 * part, then the static amount note as the last fallback. Empty when the session
 * carries none, so the caller can fall back further (to the session's purpose or
 * the type's one-liner).
 */
export function sessionWhyLine(p?: ClientPrescription | null): string {
	const why = mergeSessionWhy(p);
	return why?.role ?? why?.dayReason ?? p?.why ?? '';
}
