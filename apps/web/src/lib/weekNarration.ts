/**
 * The rule for what text the plan page shows for a week, in one place so it is
 * easy to reason about and test. The model writes a paragraph per week (stored
 * as `narrationText`); while it is absent the page falls back to the short
 * stored summary, and then to the deterministic week reason composed from the
 * plan's own shape. A week is never blank: there is always a fallback.
 *
 * The race line ("Your Half Marathon is 6 weeks away") is not part of the stored
 * text. It is phrased live from the goal's stored name and target date, and any
 * race sentence an older plan stored is dropped first, so the counter moves with
 * the calendar instead of freezing at generation.
 */

import { raceLine, stripRaceLine } from '@strideguide/shared/plan';
import type { RaceLineContext } from './sessionWhy';

/** The week fields the blurb rule reads. */
export interface NarrationWeekLike {
	/** The model-written paragraph, present once the plan finalises. */
	narrationText?: string | null;
	/** The short deterministic summary, e.g. "Week 3: quality returns." */
	summaryText?: string | null;
}

/**
 * The paragraph to show for a week: the model's paragraph when it is there,
 * else the deterministic week reason composed from the plan's own shape (the
 * richer fallback), else the short stored summary with its leading "Week N:"
 * label stripped (the heading right above it already carries the number). When a
 * goal and a `from` day are given, the live race line is appended. Null only
 * when there is genuinely nothing to show.
 */
export function weekBlurb(
	week: NarrationWeekLike,
	deterministic?: string | null,
	race?: RaceLineContext | null,
): string | null {
	const model = week.narrationText?.trim();
	const fallback = deterministic?.trim();
	const summary = week.summaryText?.trim();
	const raw = model || fallback || (summary ? summary.replace(/^Week\s+\d+\s*:\s*/i, '') : null);
	const live = race?.goal && race.from ? raceLine(race.goal, race.from) : undefined;
	const cleaned = raw ? stripRaceLine(raw) : undefined;
	const out = [cleaned, live].filter((s): s is string => !!s).join(' ');
	return out || null;
}

/**
 * True while the plan is still finalising its week paragraphs. The page shows
 * its in-progress line on this, and stops once the plan is marked ready or the
 * page gives up waiting.
 */
export function isFinalising(params: { narrationState?: unknown } | null | undefined): boolean {
	return params?.narrationState === 'pending';
}
