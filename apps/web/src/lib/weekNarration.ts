/**
 * The rule for what text the plan page shows for a week, in one place so it is
 * easy to reason about and test. The model writes a paragraph per week (stored
 * as `narrationText`); while it is absent the page falls back to the short
 * stored summary, and then to the deterministic week reason composed from the
 * plan's own shape. A week is never blank: there is always a fallback.
 */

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
 * label stripped (the heading right above it already carries the number). Null
 * only when there is genuinely nothing to show.
 */
export function weekBlurb(week: NarrationWeekLike, deterministic?: string | null): string | null {
	const model = week.narrationText?.trim();
	if (model) return model;
	const fallback = deterministic?.trim();
	if (fallback) return fallback;
	const summary = week.summaryText?.trim();
	if (summary) return summary.replace(/^Week\s+\d+\s*:\s*/i, '');
	return null;
}

/**
 * True while the plan is still finalising its week paragraphs. The page shows
 * its in-progress line on this, and stops once the plan is marked ready or the
 * page gives up waiting.
 */
export function isFinalising(params: { narrationState?: unknown } | null | undefined): boolean {
	return params?.narrationState === 'pending';
}
