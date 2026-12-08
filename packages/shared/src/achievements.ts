/**
 * Achievements: tiers under a category, each derived from the ledger with an
 * earned state, the runner's progress toward it, and the day it unlocked. Pure
 * over the entries, no runtime imports. The ladders are the ones the owner
 * asked for; a category the app cannot yet reach is still shown, honestly, with
 * whatever progress the ledger does carry.
 */

import { DISCIPLINES, type Discipline, type LedgerEntry } from './stats';

/** The pictogram key a surface maps to its own icon. */
export type AchievementIcon =
	| 'run'
	| 'strength'
	| 'mobility'
	| 'recovery'
	| 'walk'
	| 'cross-train'
	| 'distance'
	| 'max-distance'
	| 'plans';

/** Which quantity the tier's progress is measured in. */
export type AchievementUnit = 'count' | 'km' | 'plans';

export interface Achievement {
	/** A stable key, e.g. "runs-10". */
	id: string;
	/** The tier's own name, e.g. "First run" or "10 runs". */
	label: string;
	/** The value the tier asks for. */
	target: number;
	/** Whether the runner has reached it. */
	earned: boolean;
	/** The runner's current value in the category's own unit. */
	progress: number;
	/** The share of the tier reached, 0 to 1, for a progress bar. */
	fraction: number;
	/** The day it unlocked (yyyy-mm-dd), or null when it has not. */
	unlockDate: string | null;
}

export interface AchievementCategory {
	key: string;
	label: string;
	icon: AchievementIcon;
	unit: AchievementUnit;
	achievements: Achievement[];
}

export interface AchievementsInput {
	/** The completed work ledger, the same entries the stats read. */
	entries: LedgerEntry[];
	/** How many whole plans the runner has finished. */
	plansCompleted: number;
	/** The day the finished plan ended (yyyy-mm-dd), or null. */
	planCompleteDate: string | null;
	/** The share of the current plan already behind the runner, 0 to 1. */
	planProgress: number;
}

/** A tier target and the name it shows. */
interface Tier {
	label: string;
	target: number;
}

/** The count ladder every discipline shares: the first, then the round marks. */
const DISCIPLINE_TIERS: Tier[] = [
	{ label: '', target: 1 },
	{ label: '', target: 10 },
	{ label: '', target: 50 },
	{ label: '', target: 100 },
	{ label: '', target: 500 },
	{ label: '', target: 1000 },
];

/** Each discipline's first-session name and the plural used above it. */
const DISCIPLINE_WORDS: Partial<Record<Discipline, { first: string; plural: string }>> = {
	running: { first: 'First run', plural: 'runs' },
	strength: { first: 'First strength session', plural: 'strength sessions' },
	mobility: { first: 'First mobility session', plural: 'mobility sessions' },
	recovery: { first: 'First recovery session', plural: 'recovery sessions' },
	walking: { first: 'First walk', plural: 'walks' },
	'cross-train': { first: 'First cross-training session', plural: 'cross-training sessions' },
};

/** The total-distance ladder, in kilometres. */
const DISTANCE_TIERS: Tier[] = [
	{ label: '10 km', target: 10 },
	{ label: '50 km', target: 50 },
	{ label: '100 km', target: 100 },
	{ label: '500 km', target: 500 },
	{ label: '1000 km', target: 1000 },
	{ label: '5000 km', target: 5000 },
];

/** The longest-single-run ladder, named at the race marks. */
const MAX_DISTANCE_TIERS: Tier[] = [
	{ label: '5K', target: 5 },
	{ label: '10K', target: 10 },
	{ label: 'Half marathon', target: 21.0975 },
	{ label: 'Marathon', target: 42.195 },
	{ label: 'Ultra', target: 50 },
];

/** The plans-completed ladder. */
const PLAN_TIERS: Tier[] = [
	{ label: '1 plan', target: 1 },
	{ label: '2 plans', target: 2 },
	{ label: '5 plans', target: 5 },
	{ label: '10 plans', target: 10 },
	{ label: '15 plans', target: 15 },
];

/** Entries that carry a usable civil day, oldest first. */
function dated(entries: LedgerEntry[]): LedgerEntry[] {
	return entries
		.filter(
			(e): e is LedgerEntry & { date: string } => typeof e.date === 'string' && e.date.length > 0,
		)
		.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** The discipline's icon key. */
function disciplineIcon(key: Discipline): AchievementIcon {
	switch (key) {
		case 'running':
			return 'run';
		case 'walking':
			return 'walk';
		case 'cross-train':
			return 'cross-train';
		default:
			return key;
	}
}

/** A tier's core fields, with the progress bar capped at a full bar. */
function makeAchievement(
	id: string,
	label: string,
	target: number,
	progress: number,
	unlockDate: string | null,
): Achievement {
	const earned = progress >= target;
	return {
		id,
		label,
		target,
		earned,
		progress,
		fraction: earned ? 1 : Math.max(0, Math.min(1, progress / target)),
		unlockDate,
	};
}

/** The day the count of a discipline first reached a tier. */
function countUnlock(entries: LedgerEntry[], target: number): string | null {
	const sorted = dated(entries);
	if (sorted.length < target) return null;
	return sorted[target - 1]!.date;
}

/** The day cumulative distance first reached a tier. */
function distanceUnlock(entries: LedgerEntry[], target: number): string | null {
	let sum = 0;
	for (const e of dated(entries)) {
		if (!(e.distanceKm > 0)) continue;
		sum += e.distanceKm;
		if (sum >= target) return e.date;
	}
	return null;
}

/** The day a single activity first reached a tier. */
function maxDistanceUnlock(entries: LedgerEntry[], target: number): string | null {
	for (const e of dated(entries)) {
		if (e.distanceKm >= target) return e.date;
	}
	return null;
}

/** One discipline's category: the first session, then the shared count ladder. */
function disciplineCategory(
	key: Discipline,
	label: string,
	entries: LedgerEntry[],
): AchievementCategory {
	const words = DISCIPLINE_WORDS[key] ?? { first: 'First session', plural: 'sessions' };
	const mine = entries.filter((e) => e.discipline === key);
	const progress = mine.length;
	return {
		key: `discipline-${key}`,
		label,
		icon: disciplineIcon(key),
		unit: 'count',
		achievements: DISCIPLINE_TIERS.map((tier) =>
			makeAchievement(
				`${key}-${tier.target}`,
				tier.target === 1 ? words.first : `${tier.target} ${words.plural}`,
				tier.target,
				progress,
				countUnlock(mine, tier.target),
			),
		),
	};
}

/**
 * Every achievement category the ledger can support: one per discipline, the
 * total distance, the longest single run, and the plans finished. Plans are read
 * from the one plan the client holds, so only the current plan can mark that
 * ladder; the higher plan tiers stay honestly unreached until plan history
 * exists.
 */
export function computeAchievements(input: AchievementsInput): AchievementCategory[] {
	const { entries } = input;

	const disciplineCategories = DISCIPLINES.map((d) => disciplineCategory(d.key, d.label, entries));

	const totalDistance = entries.reduce(
		(sum, e) => sum + (Number.isFinite(e.distanceKm) && e.distanceKm > 0 ? e.distanceKm : 0),
		0,
	);
	const distanceCategory: AchievementCategory = {
		key: 'distance',
		label: 'Total distance',
		icon: 'distance',
		unit: 'km',
		achievements: DISTANCE_TIERS.map((tier) =>
			makeAchievement(
				`distance-${tier.target}`,
				tier.label,
				tier.target,
				totalDistance,
				distanceUnlock(entries, tier.target),
			),
		),
	};

	const maxDistance = entries.reduce(
		(max, e) => (Number.isFinite(e.distanceKm) && e.distanceKm > max ? e.distanceKm : max),
		0,
	);
	const maxCategory: AchievementCategory = {
		key: 'max-distance',
		label: 'Longest run',
		icon: 'max-distance',
		unit: 'km',
		achievements: MAX_DISTANCE_TIERS.map((tier) =>
			makeAchievement(
				`max-${tier.target}`,
				tier.label,
				tier.target,
				maxDistance,
				maxDistanceUnlock(entries, tier.target),
			),
		),
	};

	// Plans carry no history beyond the current plan, so the progress toward a
	// tier folds in how far the current plan has come. The first tier earns only
	// when a plan is actually finished.
	const plansCategory: AchievementCategory = {
		key: 'plans',
		label: 'Plans complete',
		icon: 'plans',
		unit: 'plans',
		achievements: PLAN_TIERS.map((tier) => {
			const withCurrent = input.plansCompleted + input.planProgress;
			const earned = input.plansCompleted >= tier.target;
			const unlockDate = tier.target === 1 ? (earned ? input.planCompleteDate : null) : null;
			return {
				id: `plans-${tier.target}`,
				label: tier.label,
				target: tier.target,
				earned,
				progress: input.plansCompleted,
				fraction: earned ? 1 : Math.max(0, Math.min(1, withCurrent / tier.target)),
				unlockDate,
			};
		}),
	};

	return [...disciplineCategories, distanceCategory, maxCategory, plansCategory];
}

/**
 * The tier a surface marks as in progress: the first unearned one in a category,
 * which is where the progress bar belongs. Null when every tier is earned.
 */
export function inProgressTier(category: AchievementCategory): Achievement | null {
	return category.achievements.find((a) => !a.earned) ?? null;
}
