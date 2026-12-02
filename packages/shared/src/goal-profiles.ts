/**
 * Built-in goal profiles: the engine's contract (PLAN.md section 4).
 * Adding a profile later is data, not new code.
 */
import type { GoalProfileData } from './types';

export const GOAL_PROFILES: GoalProfileData[] = [
	{
		slug: 'marathon',
		name: 'Marathon',
		description:
			'The full marathon. Long aerobic build with threshold work, a progressive long run, and a 2–3 week taper.',
		modalityMix: { running: 0.8, strength: 0.14, mobility: 0.04, recovery: 0.02 },
		progressionRules: [
			{ phase: 'base', weeks: 8, volumeStep: 0.1, deload: true },
			{ phase: 'build', weeks: 8, volumeStep: 0.08, deload: true },
			{ phase: 'peak', weeks: 4, volumeStep: 0.04, deload: false },
			{ phase: 'taper', weeks: 3, volumeStep: -0.25, deload: false },
		],
		successMetrics: [
			{ key: 'finish', label: 'Finish the marathon', weight: 0.4 },
			{ key: 'time', label: 'Improve race time', weight: 0.3 },
			{ key: 'consistency', label: 'Weekly consistency', weight: 0.3 },
		],
		requiredInputs: ['targetDate', 'baseline', 'availableDays'],
		sessionTypes: ['easy', 'long', 'tempo', 'threshold', 'interval', 'strides', 'hills', 'race'],
		defaultWeeks: 23,
		// A marathon long run builds to about 32-35 km, the classic peak.
		longRun: { peakFractionOfRace: 0.8, maxKm: 35 },
		// Two to three easy weeks after the race before training resumes.
		recoveryWeeks: 3,
		// The owner's marathon window: no running for about two weeks, stretching
		// throughout, easing back after week two, and the first four days also
		// free of lower-body strength. That is 14 run-free days with the first 4
		// also no lower-body strength. The evidence would allow easy running from
		// about day two (Martínez-Navarro 2021 started its runs at 48 hours, not
		// 24), so this is the owner's product choice, deliberately more
		// conservative than the note (research/wave-11/race-recovery.md,
		// docs/decisions.md).
		raceRecovery: { noRunDays: 14, noLowerBodyStrengthDays: 4 },
	},
	{
		slug: 'half-marathon',
		name: 'Half Marathon',
		description:
			'The half marathon. Faster threshold work, longer quality sessions, and a shorter taper than the marathon.',
		modalityMix: { running: 0.78, strength: 0.16, mobility: 0.04, recovery: 0.02 },
		progressionRules: [
			{ phase: 'base', weeks: 6, volumeStep: 0.1, deload: true },
			{ phase: 'build', weeks: 6, volumeStep: 0.08, deload: true },
			{ phase: 'peak', weeks: 3, volumeStep: 0.05, deload: false },
			{ phase: 'taper', weeks: 2, volumeStep: -0.3, deload: false },
		],
		successMetrics: [
			{ key: 'time', label: 'Improve race time', weight: 0.5 },
			{ key: 'threshold', label: 'Raise threshold pace', weight: 0.3 },
			{ key: 'consistency', label: 'Weekly consistency', weight: 0.2 },
		],
		requiredInputs: ['targetDate', 'baseline', 'availableDays'],
		sessionTypes: ['easy', 'long', 'tempo', 'threshold', 'interval', 'strides', 'race'],
		defaultWeeks: 17,
		// A half long run builds to the race distance, 21.1 km. In 556 half
		// marathoners, a longest run past 21 km was associated with a finish about
		// four minutes faster, less pace decline and no extra running injury
		// (research/wave-2/6a, Fokkema 2020). It is an observed association rather
		// than a prescription, so this sets the distance to the race and nothing
		// else. maxKm sits above 21.1 so the cap never clips the target.
		longRun: { peakFractionOfRace: 1.0, maxKm: 23 },
		recoveryWeeks: 2,
		// The owner's half window: a full week with no running, running resumes
		// in the second week, and the first four days also carry no lower-body
		// strength. The half's own evidence points at an easy jog from about day
		// three (Zhou 2026), so the owner's week is the more conservative choice
		// (docs/decisions.md).
		raceRecovery: { noRunDays: 7, noLowerBodyStrengthDays: 4 },
	},
	{
		slug: '10k',
		name: '10K',
		description: 'The 10K. VO2max intervals plus sustained threshold work, with strength to support speed.',
		modalityMix: { running: 0.74, strength: 0.2, mobility: 0.04, recovery: 0.02 },
		progressionRules: [
			{ phase: 'base', weeks: 4, volumeStep: 0.1, deload: true },
			{ phase: 'build', weeks: 5, volumeStep: 0.08, deload: true },
			{ phase: 'peak', weeks: 2, volumeStep: 0.03, deload: false },
			{ phase: 'taper', weeks: 2, volumeStep: -0.3, deload: false },
		],
		successMetrics: [
			{ key: 'time', label: 'Improve 10K time', weight: 0.6 },
			{ key: 'vo2max', label: 'Improve interval pace', weight: 0.4 },
		],
		requiredInputs: ['targetDate', 'baseline', 'availableDays'],
		sessionTypes: ['easy', 'tempo', 'threshold', 'interval', 'strides', 'hills', 'race'],
		defaultWeeks: 12,
		// A 10K long run reaches about 14-16 km, past the race distance.
		longRun: { peakFractionOfRace: 1.45, maxKm: 16 },
		recoveryWeeks: 1,
		// The owner's 10k window: two days with no running, the third day is
		// strength or stretching, and running resumes from about day four. That is
		// three run-free days, the first two also with no lower-body strength.
		// The evidence after a 10k road race is thin, and an easy run the day
		// after is plausible; the owner chose the rest (docs/decisions.md).
		raceRecovery: { noRunDays: 3, noLowerBodyStrengthDays: 2 },
	},
	{
		slug: '5k',
		name: '5K',
		description: 'The 5K. Speed-biased: short VO2max intervals, strides, and hill work.',
		modalityMix: { running: 0.7, strength: 0.24, mobility: 0.04, recovery: 0.02 },
		progressionRules: [
			{ phase: 'base', weeks: 3, volumeStep: 0.1, deload: true },
			{ phase: 'build', weeks: 4, volumeStep: 0.07, deload: true },
			{ phase: 'peak', weeks: 2, volumeStep: 0.03, deload: false },
			{ phase: 'taper', weeks: 2, volumeStep: -0.35, deload: false },
		],
		successMetrics: [
			{ key: 'time', label: 'Improve 5K time', weight: 0.6 },
			{ key: 'speed', label: 'Improve top-end speed', weight: 0.4 },
		],
		requiredInputs: ['targetDate', 'baseline', 'availableDays'],
		sessionTypes: ['easy', 'interval', 'strides', 'hills', 'race'],
		defaultWeeks: 10,
		// A 5K leans on quality, so its long run is about twice the race distance.
		longRun: { peakFractionOfRace: 2.2, maxKm: 12 },
		recoveryWeeks: 1,
		// As for the 10k, the owner's 5k window is two days with no running, the
		// third day strength or stretching, and running from about day four, so
		// three run-free days with the first two also no lower-body strength. The
		// evidence here is the thinnest of all (docs/decisions.md).
		raceRecovery: { noRunDays: 3, noLowerBodyStrengthDays: 2 },
	},
	{
		slug: 'whole-fitness',
		name: 'Whole Fitness & Health',
		description:
			'General health: balanced cardio and full-body strength, no race date required, sustainable year-round.',
		modalityMix: { running: 0.45, strength: 0.4, mobility: 0.1, recovery: 0.05 },
		progressionRules: [
			{ phase: 'base', weeks: 8, volumeStep: 0.05, deload: true },
			{ phase: 'build', weeks: 8, volumeStep: 0.05, deload: true },
		],
		successMetrics: [
			{ key: 'consistency', label: 'Weekly consistency', weight: 0.5 },
			{ key: 'strength', label: 'Strength progress', weight: 0.3 },
			{ key: 'aerobic', label: 'Aerobic base', weight: 0.2 },
		],
		requiredInputs: ['availableDays'],
		sessionTypes: [
			'easy',
			'long',
			'machine-circuit',
			'full-body-strength',
			'mobility',
			'cross-train',
		],
		defaultWeeks: 16,
		// No race to anchor on, so the long run has an absolute, sustainable peak.
		longRun: { peakKm: 12, maxKm: 12 },
		recoveryWeeks: 0,
	},
];

export function getGoalProfile(slug: string): GoalProfileData | undefined {
	return GOAL_PROFILES.find((p) => p.slug === slug);
}
