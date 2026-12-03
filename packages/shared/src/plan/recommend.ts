/**
 * Suggested values for the onboarding inputs, with a plain reason for each, so a
 * default is a recommendation backed by typical ranges rather than a bare number.
 */

import { getGoalProfile } from '../goal-profiles';
import { formatDistance, type Units } from '../units';
import type { BuildPreference } from '../types';

export interface Recommendation {
	value: number;
	reason: string;
}

/**
 * A recommended-volume multiplier by age band. Recovery capacity and connective
 * tissue resilience decline with age, so masters runners typically sustain a
 * little less weekly volume at the same relative effort. The bands (under 35,
 * 35-49, 50-64, 65 and over) follow the masters-athlete literature, where older
 * runners hold volume with more recovery time between hard weeks. The step is
 * small and monotonic, so the plan still builds; it just starts a little lower.
 * Age is used here; the runner's name never is.
 */
export function ageVolumeFactor(age?: number): number {
	if (!age || age < 35) return 1;
	if (age < 50) return 0.95;
	if (age < 65) return 0.9;
	return 0.85;
}

/**
 * A growth-rate multiplier by age band, applied to the weekly volume step. Older
 * runners take longer to absorb a build, so the same plan climbs more gently for
 * them. This is the age lever that still applies when the runner gives their own
 * weekly volume: their starting point is respected, the ramp is not steepened.
 */
export function ageBuildFactor(age?: number): number {
	if (!age || age < 35) return 1;
	if (age < 50) return 0.95;
	if (age < 65) return 0.85;
	return 0.75;
}

/**
 * A typical weekly distance in km for a level and goal, the shared basis for
 * both the onboarding suggestion and the engine's own fallback, so the plan a
 * runner gets matches the number onboarding suggested.
 *
 * The beginner base is a starting week of running, not a target. The number is
 * running distance, not time on feet: national guidance sets a weekly target of
 * 150 minutes of moderate activity, walking included, and says to start below it
 * (WHO 2020; ACSM 2011; US Physical Activity Guidelines, 2nd ed.), but that
 * activity figure cannot be turned straight into running km. The running-only
 * figures are smaller. Couch to 5K week one is eight running minutes a session,
 * 24 a week, about 3.7 km at a novice easy pace, and the one randomized
 * start-to-run trial began obese novices at 3 km a week and saw fewer injuries
 * than at 6 km (Bertelsen 2018). Those are the figures this base follows.
 *
 * The beginner base is 5 km, so a beginner 5k suggestion is 4 km a week, sitting
 * with Couch to 5K's running-only week one and just above the safer arm of the
 * trial. An earlier pass could not go this low: the engine's hard invariants
 * (the two-week progression ceiling, the long-run share ceiling and the
 * no-token-run rule) rejected a beginner 5k suggestion below about 10 km a week
 * on a base of 12, where the light weeks collapsed into a single quality run.
 * The low-volume week allocation now prescribes two short easy runs instead of
 * one long one, gives a short week's long run a bigger share, and drops quality
 * from a week too light to carry it, so the floor the old note recorded is gone
 * and the running-only figure applies. See
 * research/wave-10/novice-starting-volume.md.
 *
 * The goal factors are a mild adjustment, not a driver: the long run the goal
 * must build to is why a marathon beginner starts above a 5k beginner, but the
 * novice's first week is set by the duration guidance in both cases. Age trims
 * the suggestion for masters runners, who on average sustain less weekly volume.
 */
export function suggestedWeeklyKm(
	experience: string | undefined,
	profileSlug: string,
	age?: number,
): number {
	const level = experience ?? 'beginner';
	const base: Record<string, number> = { beginner: 5, intermediate: 35, advanced: 55 };
	const factor: Record<string, number> = {
		marathon: 1.25,
		'half-marathon': 1.1,
		'10k': 0.9,
		'5k': 0.8,
		'whole-fitness': 0.9,
	};
	return Math.round((base[level] ?? 5) * (factor[profileSlug] ?? 0.9) * ageVolumeFactor(age));
}

/**
 * The experience tier above this one, for the report guard. The guard asks
 * whether a reported weekly volume is consistent with the tier the runner chose.
 */
const NEXT_TIER: Record<string, string | undefined> = {
	beginner: 'intermediate',
	intermediate: 'advanced',
	advanced: undefined,
};

/**
 * The most weekly volume a stated experience can plausibly report, in km: the
 * next tier's suggestion for the same goal. A report above it is inconsistent
 * with the tier the runner picked (a beginner claiming an advanced runner's
 * mileage, far above anything a novice week holds), so the engine treats it as
 * an implausible report and starts from the experience figure instead. A report
 * at or below it is plausible and used as given. An advanced runner has no tier
 * above, so nothing caps their report.
 */
export function plausibleVolumeCeilingKm(
	experience: string | undefined,
	profileSlug: string,
	age?: number,
): number | undefined {
	const next = NEXT_TIER[experience ?? 'beginner'];
	if (!next) return undefined;
	return suggestedWeeklyKm(next, profileSlug, age);
}

/** A suggested weekly distance, from the experience level and the goal. The value
 * is always km (the engine's unit); the reason is written in the runner's units. */
export function recommendWeeklyKm(
	experience: string | undefined,
	profileSlug: string,
	units: Units = 'metric',
	age?: number,
): Recommendation {
	const level = experience ?? 'beginner';
	const value = suggestedWeeklyKm(experience, profileSlug, age);
	const goal = getGoalProfile(profileSlug)?.name ?? 'your goal';
	return {
		value,
		reason: `About ${formatDistance(value, units)} a week is typical for a ${level} runner training for ${goal}. Most of it should be easy, and the plan builds from here.`,
	};
}

/**
 * The default strength sessions a week: three, the most the plan ever places,
 * on days without a run. The reason matches the value shown beside it, so the
 * step never explains a number it does not offer.
 */
export function recommendStrengthDays(): Recommendation {
	return {
		value: 3,
		reason:
			'Three sessions a week builds the strength that protects joints and supports running economy. They land on days without a run, and thin out as race day nears.',
	};
}

/** The default daily training time in minutes. */
export function recommendSessionMinutes(): Recommendation {
	return {
		value: 60,
		reason:
			'An hour covers a warm-up, the main work and a cool-down, about eight moves for most sessions.',
	};
}

/** A suggested build preference from the level, with a plain reason. */
export function recommendBuildPreference(experience: string | undefined): {
	value: BuildPreference;
	reason: string;
} {
	const level = experience ?? 'beginner';
	if (level === 'beginner') {
		return {
			value: 'ease-in',
			reason:
				'Starting gently and building week on week is the safest way to make running a habit. Switch to a bolder build once the plan starts to feel easy.',
		};
	}
	if (level === 'advanced') {
		return {
			value: 'steady',
			reason:
				'A steady build keeps the gains coming without crowding recovery. Pick the bolder option if you have raced recently and want more.',
		};
	}
	return {
		value: 'steady',
		reason:
			'A steady climb, about 10 percent a week with every fourth week lighter, suits most runners. Ease in if you are coming back from a break.',
	};
}
