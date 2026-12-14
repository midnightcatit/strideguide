import type {
	DayRole,
	EquipmentPreference,
	Intensity,
	LongRunCharacter,
	RunFamily,
	RunVariety,
	SessionArchetype,
	SessionWeekContext,
	StepBlock,
	StrengthFocusChoice,
	StructuredWorkout,
	WeekTemplate,
	WorkoutStep,
} from '../types';
import {
	buildStrengthCircuit,
	compositionTitle,
	findMove,
	focusFor,
	hashSeed,
	moveAvailable,
	resolveStrengthFocus,
	strengthShape,
	STRENGTH_RECENT_SESSIONS,
	type StrengthFocus,
} from './catalog';
import type { MachineExercise, MovePattern } from './machines';
import { leanFocusLabel } from './strength-focus';
import {
	COOLDOWN_STRETCHES,
	QUALITY_WARMUP_DRILLS,
	STRIDES,
	WARMUP_DRILLS,
	drillBlock,
	mobilityWorkout,
	type Drill,
} from './mobility';
import { WORKOUT_LIBRARY, type LibraryWorkout } from './library';
import {
	addHoldDose,
	anchorHolds,
	FOCUS_AREA_PHRASE,
	FOCUS_AREA_TITLE,
	holdDurationSec,
	holdSecondsAtOneRound,
	holdSecondsByTarget,
	mobilityAnchorFocuses,
	mobilityPrescription,
	mobilitySessionRoutine,
	orderStretchParts,
	partAnchorNames,
	partSessionRoutine,
	pickRoamingIndex,
	pickRoamingIndexFrom,
	plannedHoldRounds,
	ROAMING_ORDER,
	rotatedCooldown,
	rotatedWarmup,
	roundsWithinBudget,
	roundsWithinSession,
	selectedStretchParts,
	sessionCoverage,
	STRETCH_PART_ANCHORS,
	STRETCH_PART_PHRASE,
	stretchPartsBadge,
	type StretchFocus,
} from './mobility-plan';
import { type StretchPart } from './workout-filters';
import { ageBuildFactor, plausibleVolumeCeilingKm, suggestedWeeklyKm } from './recommend';
import { PLYO_REST_CARD_NOTE, REST_CARD_NOTE, strengthRestForMove } from './rest';
import type {
	PlannedSession,
	PlannedWeek,
	PlanDraft,
	PlanInput,
	StrengthIntent,
	MobilityIntent,
	TrainingPaces,
} from './types';
import { composeSessionWhy } from './why';
import { VDOT_MAX, VDOT_MIN, pacesFromVdot, vdotFromBaseline } from './vdot';
import {
	allowedQualityFamilies,
	familyForArchetype,
	longRunCharacterFor,
	qualityArchetype,
	qualityFamilyFor,
	timeTrialLabel,
} from './variety';

/* ----------------------------- small helpers ----------------------------- */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

function isoToDate(iso: string): Date {
	const [y, m, d] = iso.split('-').map(Number);
	return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}
function dateToIso(d: Date): string {
	return d.toISOString().slice(0, 10);
}
function addDays(iso: string, n: number): string {
	const d = isoToDate(iso);
	d.setUTCDate(d.getUTCDate() + n);
	return dateToIso(d);
}
function daysBetween(a: string, b: string): number {
	return Math.round((isoToDate(b).getTime() - isoToDate(a).getTime()) / 86400000);
}
/** 0 = Monday … 6 = Sunday for an ISO date. */
function weekdayIndex(iso: string): number {
	return (isoToDate(iso).getUTCDay() + 6) % 7;
}

/**
 * The share of the first calendar week (Monday to Sunday) that is left from the
 * start day. A plan that starts mid-week opens with a genuinely short week
 * instead of packing a whole week's load into the days remaining in the week the
 * runner started in: a Monday start is a whole week (1), a Thursday start leaves
 * four days (4/7), and a Sunday start leaves one (1/7).
 */
function firstWeekFraction(startWeekday: number): number {
	return (7 - startWeekday) / 7;
}

/**
 * A declared week is honoured only when it is exactly seven days, each with a
 * valid role, and it names at least one training day. Anything else is treated
 * as absent, so a malformed template falls back to the available days rather
 * than half-building a week.
 */
function normalizeWeekTemplate(template: WeekTemplate | undefined): WeekTemplate | undefined {
	if (!Array.isArray(template) || template.length !== 7) return undefined;
	const roles: DayRole[] = ['long', 'run', 'strength', 'rest', 'cross-train'];
	for (const day of template) {
		if (!day || !roles.includes(day.role)) return undefined;
	}
	return template.some((d) => d.role !== 'rest') ? template : undefined;
}

/** One-line, research-informed purpose per session archetype. */
const PURPOSE: Record<SessionArchetype, string> = {
	easy: 'Aerobic base: builds capillaries and mitochondria so faster running feels easier. You should feel conversational throughout.',
	recovery: 'Gentle blood flow to speed recovery between harder days. Keep it easy enough to chat.',
	long: 'Time on feet and fat oxidation, the single biggest driver of endurance. Stay relaxed and even.',
	tempo:
		'Raises lactate threshold so your goal pace feels easier to hold. You should feel "comfortably hard."',
	threshold:
		'Sustained work near threshold lifts the pace you can hold. Steady breathing, not gasping.',
	interval: 'Develops VO2max and top-end speed. Hard but controlled reps, full recovery between.',
	'race-pace':
		'Rehearsal at your goal pace. It makes race effort feel familiar, even and sustainable.',
	strides:
		'Short, fast, relaxed bursts that improve running economy and leg speed. Never straining.',
	hills: 'Strength-endurance: builds power and economy. Power up, control the descent.',
	fartlek: 'Unstructured speed play that teaches pace changes with less pressure.',
	race: 'Race day. Run your goal effort: controlled start, even middle, strong finish.',
	'machine-circuit': 'Builds the strength that protects joints and improves running economy.',
	'full-body-strength': 'Builds the strength that protects joints and improves running economy.',
	mobility: 'Range of motion and activation to keep the stride healthy.',
	'cross-train': 'Low-impact aerobic work that spares running legs while building fitness.',
};

const TITLE: Record<SessionArchetype, string> = {
	easy: 'Easy run',
	recovery: 'Recovery run',
	long: 'Long run',
	tempo: 'Tempo run',
	threshold: 'Threshold session',
	interval: 'Intervals',
	'race-pace': 'Goal-pace session',
	strides: 'Strides',
	hills: 'Hill reps',
	fartlek: 'Fartlek',
	race: 'Race',
	// Strength is labelled neutrally when no lean applies (a single strength
	// day, a favorite workout, or a session trimmed for a heavy sport week),
	// since a session can mix machines, free weights and bodyweight moves. A
	// leaned day takes its plain title from the focus ("Leg day"), and the
	// equipment wording lives in the summary and the load note, which are built
	// from the moves actually selected.
	'machine-circuit': 'Strength',
	'full-body-strength': 'Strength',
	mobility: 'Mobility',
	'cross-train': 'Cross-train',
};

/**
 * Per-equipment wording for the load note on a strength session. The session
 * archetype and noun are not here: they follow the moves actually selected, so a
 * machines-mode circuit that tops up with bodyweight never reads as machine-only.
 */
const MODE_COPY: Record<EquipmentPreference, { load: string }> = {
	machines: {
		load: 'Log weight per set; add load when you clear the top rep target.',
	},
	bodyweight: {
		load: 'Log reps. Make it harder with a slower lowering phase, a harder variation, or a longer hold.',
	},
	'bodyweight-dumbbells': {
		load: 'Log reps early, then weight once dumbbells enter. Progress with load or a slower lowering phase.',
	},
	dumbbells: {
		load: 'Log weight per set; add load when you clear the top reps with good form.',
	},
	barbell: {
		load: 'Log weight per set; add load when the top reps feel smooth and controlled.',
	},
	kettlebell: {
		load: 'Log weight per set; add load or reps while the swings stay crisp.',
	},
	bands: {
		load: 'Log reps; move to a harder band or slow the return when it gets easy.',
	},
	both: {
		load: 'Log weight per set on machines and reps on bodyweight moves.',
	},
	'full-gym': {
		load: 'Log weight per set; add load when you clear the top reps with good form.',
	},
};

const FOCUS: Record<string, string> = {
	base: 'Base: build aerobic volume',
	build: 'Build: add quality',
	peak: 'Peak: sharpen and rehearse goal pace',
	taper: 'Taper: freshen up, keep intensity',
	recovery: 'Recovery: easy running only',
};

/* ------------------------------- phases ---------------------------------- */

/**
 * The phase shape used when a profile ships no progression rules. A profile is
 * data, and a plan built from one that carries no rules should still have the
 * base, build, peak and taper arc the race profiles use, rather than a flat run
 * of base weeks that never tapers into the race. The week counts are
 * proportional, so the same shape scales to any plan length.
 */
const DEFAULT_PROGRESSION: PlanInput['profile']['progressionRules'] = [
	{ phase: 'base', weeks: 6, volumeStep: 0.08, deload: true },
	{ phase: 'build', weeks: 6, volumeStep: 0.08, deload: true },
	{ phase: 'peak', weeks: 3, volumeStep: 0.04, deload: false },
	{ phase: 'taper', weeks: 2, volumeStep: -0.25, deload: false },
];

function phaseSequence(
	rules: PlanInput['profile']['progressionRules'],
	totalWeeks: number,
): string[] {
	const effective = rules.length ? rules : DEFAULT_PROGRESSION;
	const sum = effective.reduce((s, r) => s + r.weeks, 0) || totalWeeks;
	const counts = effective.map((r) => Math.max(1, Math.floor((r.weeks / sum) * totalWeeks)));
	let assigned = counts.reduce((a, b) => a + b, 0);
	let i = 0;
	while (assigned < totalWeeks) {
		counts[i % Math.max(1, counts.length - 1)]!++;
		assigned++;
		i++;
	}
	for (let j = 0; j < counts.length - 1 && assigned > totalWeeks; j++) {
		while (counts[j]! > 1 && assigned > totalWeeks) {
			counts[j]!--;
			assigned--;
		}
	}
	const out: string[] = [];
	effective.forEach((r, idx) => {
		for (let k = 0; k < counts[idx]!; k++) out.push(r.phase);
	});
	return out.slice(0, totalWeeks);
}

/* ----------------------------- volume curve ------------------------------- */

/**
 * The volume the plan starts from, before the build preference scales it. A
 * runner's own reported weekly distance is the start, eased in by the preference,
 * so a beginner who already runs 23 km a week opens near that rather than being
 * pulled down to a novice default. The suggestion is a guard, not a ceiling: it
 * only replaces the report when the report is inconsistent with the stated
 * experience (above the next tier's suggestion), where the report is treated as
 * implausible and the plan opens at the experience figure instead. An honest low
 * report is respected, and the projection records the reported figure a guard
 * overrode (see planProjection). When no volume is reported, the suggestion is
 * the start.
 */
function baseWeeklyKm(input: PlanInput): number {
	const experience = input.baseline.experience;
	const profileSlug = input.profile.slug;
	const age = input.baseline.age;
	const suggested = suggestedWeeklyKm(experience, profileSlug, age);
	const reported = input.baseline.weeklyKm;
	if (typeof reported === 'number' && reported > 0) {
		const ceiling = plausibleVolumeCeilingKm(experience, profileSlug, age);
		if (ceiling !== undefined && reported > ceiling) return suggested;
		return reported;
	}
	return suggested;
}

/**
 * How the self-assessed build preference shapes the curve: the fraction of the
 * start volume the first week opens at, and a multiplier on the growth rate.
 * Ease-in opens lowest and climbs most gently, ambitious opens closest to the
 * current volume. The preference never moves the goal-derived peak, only where
 * the plan starts and how fast it closes the gap.
 */
const BUILD_PRESETS: Record<string, { step: number; start: number }> = {
	'ease-in': { step: 0.8, start: 0.7 },
	steady: { step: 1, start: 0.9 },
	ambitious: { step: 1.2, start: 0.95 },
};

function buildPreset(pref: string | undefined): { step: number; start: number } {
	return BUILD_PRESETS[pref ?? 'steady'] ?? BUILD_PRESETS.steady!;
}

/** How fast the plan builds: level, the build preference, and age, together. */
const LEVEL_STEP: Record<string, number> = { beginner: 0.85, intermediate: 1, advanced: 1.15 };

function buildLevelStep(input: PlanInput): number {
	const build = buildPreset(input.baseline.buildPreference);
	return (
		(LEVEL_STEP[input.baseline.experience ?? 'beginner'] ?? 1) *
		build.step *
		ageBuildFactor(input.baseline.age)
	);
}

/**
 * The smallest weekly running volume a plan may prescribe, from the goal and the
 * runner's experience rather than one flat number. A beginner on a short goal may
 * run a genuinely short week; a longer goal or a more experienced runner keeps a
 * real training week, so the floor rises with both. It never falls below
 * MIN_RUN_KM, so the week can always hold at least one real run rather than a
 * token jog, which the hard plan invariant forbids.
 */
function weekFloorKm(input: PlanInput): number {
	// Short goals need less of a week to be worth doing; a marathon needs a
	// genuine aerobic base even on its lightest week.
	const byGoal: Record<string, number> = {
		marathon: 6,
		'half-marathon': 5,
		'10k': 4,
		'5k': 3,
		'whole-fitness': 3,
	};
	const byExperience: Record<string, number> = { beginner: 0.6, intermediate: 1, advanced: 1.5 };
	const goal = byGoal[input.profile.slug] ?? 4;
	const level = byExperience[input.baseline.experience ?? 'beginner'] ?? 1;
	return Math.max(MIN_RUN_KM, round1(goal * level));
}

/** Default weekly reduction when a taper rule does not step volume down. */
const DEFAULT_TAPER_STEP = -0.2;
/** The lowest share of peak a taper week may fall to, so the last week is still real training. */
const TAPER_FLOOR = 0.4;

/**
 * A taper week's volume as a fraction of the peak. The rule's own negative
 * volumeStep sets how fast volume comes down, applied linearly against the peak
 * rather than compounding, so a three week taper does not collapse to a token
 * week. A rule that does not step down (zero or positive) is not a taper at
 * all, so a gentle default keeps it tapering, and a floor keeps the final week
 * a real week of training.
 */
function taperFraction(volumeStep: number, idx: number): number {
	const step = volumeStep < 0 ? volumeStep : DEFAULT_TAPER_STEP;
	return clamp(1 + step * (idx + 1), TAPER_FLOOR, 1);
}

/**
 * The week's volume across the plan.
 *
 * The shape comes from the profile's phase rules. When a `longFloorKm` is given,
 * a week that cannot hold its long run inside a sane share of itself is grown,
 * never past the weekly ceiling, and a deload week is left alone: its whole point
 * is to be lighter. The growth happens here, in the same pass as the taper, so a
 * taper is always computed from the peak the build actually reached.
 *
 * `growthStep` drives the bridge from the runner's first week to the plan's peak.
 * `bridgeCeiling` caps that step: the gentle BRIDGE_STEP_CEILING by default, or
 * the catch-up ceiling when the runner has to catch up to the goal.
 * `stepbacks` keeps the build-then-lighter rhythm; a catch-up passes false,
 * because a runner starting well below par builds continuously to reach par in
 * the weeks available rather than dipping every fourth week.
 */
function volumeCurve(
	input: PlanInput,
	phases: string[],
	longFloorKm?: number[],
	growthStep?: number,
	bridgeCeiling: number = BRIDGE_STEP_CEILING,
	stepbacks: boolean = true,
): number[] {
	const base = baseWeeklyKm(input);
	const rules = input.profile.progressionRules;
	const byPhase = new Map(rules.map((r) => [r.phase, r]));
	// Level sets how fast the plan builds. Beginners build more gently, advanced
	// runners a little faster. The self-assessed build preference leans the whole
	// curve one way or the other; age eases it too (see ageBuildFactor). No step
	// may exceed the ~10 percent weekly ceiling that keeps injury risk down, and a
	// stepback week still steps down in base as well as build, so the shape is
	// build three weeks, take a lighter one, rather than a straight climb.
	const levelStep = buildLevelStep(input);
	const startFactor = buildPreset(input.baseline.buildPreference).start;
	// The most a week may grow to hold its long run, eased for older runners the
	// same way their build rate is. Level and preference shape the normal ramp, not
	// this catch-up, so a gentle ease-in plan can still lift a week to hold the goal.
	const arcCeiling = WEEKLY_STEP_CEILING * ageBuildFactor(input.baseline.age);
	const out: number[] = [];
	// A plan that starts mid-week opens with a genuinely short week: week one's
	// volume is pro-rated by the days left in the calendar week the runner started
	// in, so a Thursday start is a 4/7 week rather than a full one crammed into the
	// days remaining. Every later week is whole, so the ramp resumes from there.
	const weekOneFactor = firstWeekFraction(weekdayIndex(input.startDate));
	const floorKm = weekFloorKm(input);
	let prev = base;
	let peak = base;
	const withinPhase = new Map<string, number>();
	// The bridge trend is the undipped line from the first week to the peak. A
	// stepback week dips below it and the next whole week resumes it, so the ramp
	// keeps its shape instead of sinking a little with every deload.
	let trend = base;
	for (let w = 0; w < phases.length; w++) {
		const phase = phases[w]!;
		const rule = byPhase.get(phase) ?? { phase, weeks: 1, volumeStep: 0.05, deload: false };
		const idx = withinPhase.get(phase) ?? 0;
		withinPhase.set(phase, idx + 1);
		const isDeload = stepbacks && Boolean(rule.deload) && (idx + 1) % 4 === 0;
		const isPartialFirstWeek = w === 0 && weekOneFactor < 1;
		let vol: number;
		if (w === 0) {
			// Ease in: the first week starts below the runner's current volume and
			// builds from there, so the plan never opens at a peak. A bolder build
			// opens closer to the current volume.
			vol = base * startFactor;
			trend = vol;
		} else if (phase === 'taper') {
			vol = peak * taperFraction(rule.volumeStep, idx);
		} else if (growthStep !== undefined) {
			// The runway sets the step: the plan's peak over the build weeks. The
			// trend advances every whole build week and a deload dips below it, so a
			// longer runway climbs more gently and a short one faster, never past the
			// ceiling. The step cap keeps the two-week rise (across a stepback) under
			// the progression ceiling the plan-quality backtest enforces.
			if (phase !== 'recovery') {
				trend = trend * (1 + clamp(growthStep, 0, bridgeCeiling));
			}
			vol = isDeload ? trend * STEPBACK_FACTOR : trend;
		} else if (isDeload) {
			vol = prev * STEPBACK_FACTOR;
		} else {
			const step = Math.min(Math.max(0, rule.volumeStep * levelStep), WEEKLY_STEP_CEILING);
			vol = prev * (1 + step);
		}
		// Grow a week that is too light to hold the long run the plan is building
		// to. Never on a deload or taper week and never past the safety ceiling. A
		// short first week is left light on purpose, but the normal curve it opens
		// is unchanged, so a mid-week start does not drag the whole ramp down. The
		// catch-up is eased for older runners the same way their build rate is, so
		// age still shows at the peak rather than being erased by the ceiling. The
		// bridge already sizes every week to hold its long run, so it is left alone.
		const floor = longFloorKm?.[w];
		if (
			growthStep === undefined &&
			floor !== undefined &&
			floor > 0 &&
			!isPartialFirstWeek &&
			!isDeload &&
			phase !== 'taper' &&
			phase !== 'recovery'
		) {
			const need = floor / LONG_RUN_SHARE_CEILING;
			const ceiling = w === 0 ? need : prev * (1 + arcCeiling);
			vol = Math.max(vol, Math.min(need, Math.max(ceiling, vol)));
		}
		const normal = clamp(round1(vol), floorKm, 160);
		// The first week of a mid-week start is delivered short, but `prev` and the
		// bridge trend chain on the normal curve, so the ramp resumes at its intended
		// level next week and a short first week does not drag the whole plan down.
		out.push(isPartialFirstWeek ? clamp(round1(vol * weekOneFactor), floorKm, 160) : normal);
		if (phase !== 'taper') peak = Math.max(peak, normal);
		prev = normal;
	}
	return out;
}

/** The peak long run a goal builds to, from the goal's own data. */
function peakLongKm(input: PlanInput): number | undefined {
	const longRun = input.profile.longRun;
	if (!longRun) return undefined;
	const raceKm = RACE_DISTANCE_KM[input.profile.slug];
	const fromRace =
		longRun.peakFractionOfRace !== undefined && raceKm
			? longRun.peakFractionOfRace * raceKm
			: undefined;
	const raw = longRun.peakKm ?? fromRace;
	if (raw === undefined) return undefined;
	return round1(clamp(raw, 3, longRun.maxKm));
}

/**
 * The per-week growth step that carries the plan from its first week to the
 * plan's peak across the build weeks. The runway sets it: the same start and
 * peak spread over more weeks gives a gentler step, and a short runway a faster
 * one. The caller still holds it under the two-week-safe bridge ceiling, so a
 * very short runway can fall short of the peak (and warn) rather than ramp
 * unsafely.
 */
function runwayStep(startVol: number, peakVol: number, rampEnd: number): number {
	if (rampEnd <= 0 || startVol <= 0 || peakVol <= startVol) return 0;
	return Math.pow(peakVol / startVol, 1 / rampEnd) - 1;
}

/**
 * The plan's volume and long-run targets, week by week.
 *
 * For a goal with a peak long run, the long run is the anchor: it ramps from the
 * plan's own first week to that peak at the last week before the taper, and the
 * week grows only as far as it must to hold the long run inside a sane share of
 * it. Both are held to the ~10 percent weekly ceiling. When the runner's base
 * cannot reach the peak inside that ceiling, the long run stops where it safely
 * can and a warning says so, instead of the plan quietly shipping a short one.
 *
 * A goal with no peak of its own keeps the plain share-of-the-week rule, and a
 * recovery week is easy at any rate.
 */
function planTargets(
	input: PlanInput,
	phases: string[],
): { volumes: number[]; longKm: number[]; warnings: string[]; catchUp: boolean } {
	const warnings: string[] = [];
	const buildWeeks = phases.filter((p) => p !== 'taper' && p !== 'recovery').length;
	const peak = peakLongKm(input);
	// The long run's share of the week falls as volume rises, so a light week is
	// still anchored by its long run and a heavy week spreads out around it.
	const shareOfWeek = (km: number) => round1(clamp(km * longRunShare(km), minLongRunKm(km), 38));
	// The plan's first week may be pro-rated for a mid-week start. Both the volume
	// ramp and the long-run arc are anchored on the runner's own weekly volume as
	// the ease-in sets it, not on that deliberately short delivery week, so a
	// mid-week start does not under-start the whole plan and the two ramps cannot
	// disagree. The pro-rated first week is a delivery detail: fewer or shorter
	// sessions, a genuinely short first week. Anchoring only the volume ramp on the
	// intended week would leave the long run far under the week's own share for its
	// first weeks, so those weeks would under-deliver and then jump when the
	// low-volume floor lifted the long run to fill the week.
	const weekOneFactor = firstWeekFraction(weekdayIndex(input.startDate));
	// The anchor both ramps build from: the runner's own ease-in week volume, the
	// first week before the partial-week pro-rate and the low-volume floor. Read
	// straight from the base and the build preference, the same value volumeCurve
	// opens its trend on, so a delivery week that a floor lifted or a mid-week
	// start pro-rated cannot shift the ramp's starting point.
	const easeInVol = baseWeeklyKm(input) * buildPreset(input.baseline.buildPreference).start;

	// The plain curve, which is also what a goal with no peak of its own keeps.
	const seedVolumes = volumeCurve(input, phases);
	if (peak === undefined || buildWeeks < 2) {
		const volumes = [...seedVolumes];
		const longKm = volumes.map((v, w) => (phases[w] === 'recovery' ? 0 : shareOfWeek(v)));
		// A short first week can only hold so much long run: keep it inside half of
		// the week the runner actually sees, even if that is under the usual floor.
		if (weekOneFactor < 1 && volumes[0] !== undefined && phases[0] !== 'recovery') {
			longKm[0] = round1(Math.min(longKm[0]!, volumes[0]! * longRunShareCeiling(volumes[0]!) - ROUND_EPSILON));
		}
		return { volumes, longKm, warnings, catchUp: false };
	}

	// The long run's arc: a geometric ramp from the plan's own first week to the
	// goal's peak at the last week before the taper, dipping on deload weeks and
	// never jumping over the weekly ceiling in use. It starts from the runner's
	// own first week, the same anchor the volume bridge uses, so the long run
	// keeps a steady share of the week it is delivered in rather than trailing
	// far under it.
	const rampEnd = buildWeeks - 1;
	const start = shareOfWeek(easeInVol);
	// The bridge starts from the runner's own ease-in volume (see easeInVol), not
	// from the pro-rated delivery week, so a mid-week start does not under-start
	// the whole plan. Week one still delivers its short share; week two is the
	// first full week at that intended level.
	const startVol = easeInVol;
	// Whether this plan needs a catch-up ramp. The runner is below par when their
	// first full week is lighter than the week the goal's own peak must sit inside
	// at the normal share ceiling (the volume a runner at par already holds), and
	// the runway is short when the gentle plan would fall short of the goal peak
	// across the build weeks. Only a runner who is both below par and short on
	// runway gets the steeper ramp; a runner at or above par, or one with the weeks
	// to build at the gentle rate, keeps the steady ramp and is never pushed.
	const goalWeekTarget = peak / LONG_RUN_SHARE_CEILING;
	const belowPar = startVol < goalWeekTarget;
	// The gentle plan's delivered reach, not a bare ten percent long-run climb.
	// The long run cannot outrun the week that carries it: the bridge grows at
	// most BRIDGE_STEP_CEILING a week, and the long run is capped at its share of
	// that week. So the gentle reach is the smaller of the long-run arc's own ten
	// percent climb and the week the eight percent bridge reaches, times the
	// week's long-run share ceiling. The goal is compared against this, so the
	// catch-up turns on exactly when the gentle plan would fall short of the goal
	// peak (the same fall-short the "close the gap" warning speaks to), not only
	// when the long-run arc alone cannot make it.
	const gentleArcLong = start * Math.pow(1 + WEEKLY_STEP_CEILING, rampEnd);
	const gentleWeekVol = startVol * Math.pow(1 + BRIDGE_STEP_CEILING, rampEnd);
	const gentleReach = Math.min(gentleArcLong, gentleWeekVol * longRunShareCeiling(gentleWeekVol));
	// Only a race goal catches up. Its long-run peak is a fraction of the race and
	// the goal the plan is judged against, which is the target the catch-up exists
	// to reach. A whole-fitness goal keeps its own gentle ramp.
	const catchUp =
		input.profile.longRun?.peakFractionOfRace !== undefined && belowPar && gentleReach < peak;
	const stepCeiling = catchUp ? CATCHUP_STEP_CEILING : WEEKLY_STEP_CEILING;
	const reachable = round1(Math.min(peak, start * Math.pow(1 + stepCeiling, rampEnd)));
	const ratio = Math.pow(reachable / start, 1 / rampEnd);
	const arc = seedVolumes.map((v) => shareOfWeek(v));
	let prev = start;
	for (let w = 0; w < buildWeeks; w++) {
		// A catch-up builds continuously, so its arc holds the line instead of
		// dipping on the plain curve's stepback weeks and having to climb back.
		const dip = !catchUp && w > 0 && seedVolumes[w]! < seedVolumes[w - 1]!;
		let want = start * Math.pow(ratio, w);
		if (dip) want *= 0.85;
		if (w > 0) want = Math.min(want, prev * (1 + stepCeiling));
		want = round1(clamp(Math.min(want, peak), minLongRunKm(seedVolumes[w]!), 38));
		arc[w] = want;
		prev = want;
	}

	// The week's peak is the goal's target: the volume that holds the goal's long
	// run inside the share ceiling. It is never below the profile's own phase-rule
	// curve, so a high-volume runner's longer weeks keep their shape (and the long
	// run keeps its falling share of the week as volume rises, research/wave-6
	// section 5). The bridge then spans the plan's own first week to that peak
	// across the build weeks, so a longer runway ramps more gently and a short one
	// faster. Above the goal suggestion the peak is set by the goal, not the
	// reported volume; below it the plan builds from the runner's honest base.
	const plainPeak = Math.max(...seedVolumes.slice(0, Math.max(1, buildWeeks)));
	const arcPeak = Math.max(...arc.slice(0, Math.max(1, buildWeeks)));
	const peakVol = round1(Math.max(plainPeak, arcPeak / LONG_RUN_SHARE_CEILING));
	const growthStep = runwayStep(startVol, peakVol, rampEnd);

	// Grow the weeks across the bridge, in the same pass as the taper, so the
	// taper follows the peak the build actually reached. The bridge uses the
	// catch-up ceiling only for a catch-up, and drops stepback weeks then, so a
	// gentle plan keeps its build-then-lighter shape untouched.
	const volumes = volumeCurve(
		input,
		phases,
		undefined,
		growthStep,
		catchUp ? CATCHUP_STEP_CEILING : BRIDGE_STEP_CEILING,
		!catchUp,
	);

	// The long run is the arc, held inside its week, but never less than the plain
	// share would give: an adequate plan is left as it was, and the arc only lifts
	// one that was falling short of its goal. It is capped at the goal's own peak,
	// so a big week can never push the long run past what the goal calls for.
	const longKm = phases.map((_, w) =>
		round1(
			clamp(
				Math.min(
					peak,
					Math.max(shareOfWeek(volumes[w]!), Math.min(arc[w]!, volumes[w]! * longRunShareCeiling(volumes[w]!) - ROUND_EPSILON)),
				),
				minLongRunKm(volumes[w]!),
				38,
			),
		),
	);

	// The short first week is held inside half of what the runner sees, even when
	// that puts it under the usual long-run floor, so no single run dominates it.
	if (weekOneFactor < 1 && volumes[0] !== undefined && phases[0] !== 'recovery') {
		longKm[0] = round1(Math.min(longKm[0]!, volumes[0]! * longRunShareCeiling(volumes[0]!) - ROUND_EPSILON));
	}

	// The long run never jumps past the weekly ceiling in use from one build week
	// to the next, even where a week's own share would allow it, so a rebound off
	// a stepback week cannot overshoot the rule the rest of the ramp holds to. A
	// short first week is compared at its full-week size, the anchor the arc uses,
	// so a mid-week start does not drag the whole arc down from a prorated day
	// count and clamp the weeks after it.
	let prevLong = weekOneFactor < 1 ? round1((longKm[0] ?? 0) / weekOneFactor) : (longKm[0] ?? 0);
	for (let w = 1; w < buildWeeks; w++) {
		const cur = longKm[w]!;
		if (cur > prevLong * (1 + stepCeiling)) {
			longKm[w] = round1(prevLong * (1 + stepCeiling));
		}
		prevLong = longKm[w]!;
	}

	// A taper week brings the long run down with the week, instead of holding the
	// peak flat into race week.
	const taperRule = input.profile.progressionRules.find((r) => r.phase === 'taper');
	const taperPeak = longKm[rampEnd]!;
	let taperIdx = 0;
	phases.forEach((phase, w) => {
		if (phase !== 'taper') return;
		longKm[w] = round1(
			clamp(
				Math.min(
					peak,
					shareOfWeek(volumes[w]!),
					taperPeak * taperFraction(taperRule?.volumeStep ?? 0, taperIdx),
				),
				minLongRunKm(volumes[w]!),
				38,
			),
		);
		taperIdx += 1;
	});
	// A recovery week carries no long run (its volume is set against the peak the
	// build actually reached, in generatePlan).
	phases.forEach((phase, w) => {
		if (phase === 'recovery') longKm[w] = 0;
	});

	// The "cannot reach the goal" warning is raised in generatePlan, from the long
	// runs the runner actually gets, so a week where the long run gave way to the
	// rest of the week is counted honestly rather than against the internal arc.
	return { volumes, longKm, warnings, catchUp };
}

/* --------------------------- session allocation --------------------------- */

function estDuration(distanceKm: number, paceSecPerKm: number): number {
	return Math.round((distanceKm * paceSecPerKm) / 60);
}

/* ----------------------- structured workout builders ---------------------- */

const WARMUP_KM = 1.5;
const COOLDOWN_KM = 1.0;

/** Fallback paces (sec/km) when there is no VDOT baseline, so steps still get durations. */
const DEFAULT_PACES: TrainingPaces = {
	easy: [360, 390],
	marathon: 345,
	threshold: 330,
	interval: 300,
	repetition: 290,
};

/** Seconds to cover a distance at a pace (sec/km). */
function secsForM(meters: number, paceSecPerKm: number): number {
	return Math.round((meters / 1000) * paceSecPerKm);
}

function warmupStep(paces: TrainingPaces | undefined, km = WARMUP_KM): WorkoutStep {
	const p = paces ?? DEFAULT_PACES;
	return {
		kind: 'warmup',
		label: 'Warm-up jog',
		distanceM: Math.round(km * 1000),
		durationSec: secsForM(km * 1000, p.easy[1]),
		targetPaceSecPerKm: paces?.easy,
		targetZone: 'Z1–Z2',
		targetRpe: [2, 3],
		note: 'Easy and conversational. Extend if you need time to reach your route or hill.',
	};
}

function cooldownStep(paces: TrainingPaces | undefined, km = COOLDOWN_KM): WorkoutStep {
	const p = paces ?? DEFAULT_PACES;
	return {
		kind: 'cooldown',
		label: 'Cool-down jog',
		distanceM: Math.round(km * 1000),
		durationSec: secsForM(km * 1000, p.easy[1]),
		targetPaceSecPerKm: paces?.easy,
		targetRpe: [1, 3],
	};
}

/**
 * Where a session sits in the plan, for the run drill rotation: the plan seed,
 * the week and an index. The engine passes it so a run's warm-up and cool-down
 * drills rotate the same deterministic way the mobility holds do. With none the
 * builders keep the fixed drills they always carried.
 */
interface DrillRotation {
	seed: number;
	week: number;
	index: number;
}

/** The warm-up drills for one run: the rotated pool, or the fixed set. */
function warmupDrills(rotation: DrillRotation | undefined, quality: boolean): Drill[] {
	if (rotation) {
		const durationSec = quality
			? QUALITY_WARMUP_DRILLS[0]!.durationSec
			: WARMUP_DRILLS[1]!.durationSec;
		return rotatedWarmup(rotation.seed, rotation.week, rotation.index, durationSec);
	}
	return quality ? QUALITY_WARMUP_DRILLS : WARMUP_DRILLS.slice(1);
}

/** The cool-down stretches for one run: the rotated pool, or the fixed set. */
function cooldownDrills(rotation: DrillRotation | undefined): Drill[] {
	return rotation
		? rotatedCooldown(rotation.seed, rotation.week, rotation.index)
		: COOLDOWN_STRETCHES;
}

/**
 * The run warm-up and cool-down for a quality session, scaled to the session so
 * a light week is not mostly warm-up. A short session gets short, easy bookends.
 */
function qualityWarmupCooldown(totalKm: number): { wu: number; cd: number } {
	const wu = clamp(round1(totalKm * 0.3), 0.6, 1.5);
	const cd = clamp(round1(totalKm * 0.2), 0.4, 1.0);
	return { wu, cd };
}

/** The raise: easy running that lifts heart rate before the drills. */
function raiseBlock(paces: TrainingPaces | undefined, km = WARMUP_KM): StepBlock {
	return { repeat: 1, label: 'Warm-up', steps: [warmupStep(paces, km)] };
}

/** Warm-up strides for a quality session: short accelerations with an easy jog back. */
const QUALITY_STRIDES = 3;

function stridesBlock(): StepBlock {
	const stride = STRIDES[0]!;
	const jogBack = STRIDES[1]!;
	return {
		repeat: QUALITY_STRIDES,
		label: 'Strides',
		steps: [
			{
				kind: 'warmup',
				label: stride.name,
				durationSec: stride.durationSec,
				targetRpe: [4, 5],
				note: stride.why,
			},
			{
				kind: 'recovery',
				label: jogBack.name,
				durationSec: jogBack.durationSec,
				targetRpe: [2, 3],
				note: jogBack.why,
			},
		],
	};
}

function singleRunWorkout(
	type: SessionArchetype,
	distanceKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	const p = paces ?? DEFAULT_PACES;
	return {
		blocks: [
			drillBlock('Dynamic warm-up', warmupDrills(rotation, false), 'warmup'),
			{
				repeat: 1,
				steps: [
					{
						kind: 'work',
						label: TITLE[type],
						distanceM: Math.round(distanceKm * 1000),
						durationSec: secsForM(distanceKm * 1000, p.easy[1]),
						targetPaceSecPerKm: paces?.easy,
						targetZone: 'Z2',
						targetRpe: type === 'long' ? [4, 5] : [3, 4],
						note:
							type === 'long'
								? 'Keep the first 10 minutes relaxed; settle into an even, easy rhythm.'
								: undefined,
					},
				],
			},
			drillBlock('Cool-down stretches', cooldownDrills(rotation), 'cooldown'),
		],
		totalDistanceKm: distanceKm,
	};
}

function tempoWorkout(
	workKm: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	const blocks: StepBlock[] = [
		raiseBlock(paces, wuKm),
		drillBlock('Dynamic warm-up', warmupDrills(rotation, true), 'warmup'),
		stridesBlock(),
		{
			repeat: 1,
			label: 'Set',
			steps: [
				{
					kind: 'work',
					label: 'Tempo',
					distanceM: Math.round(workKm * 1000),
					durationSec: secsForM(workKm * 1000, (paces ?? DEFAULT_PACES).threshold),
					targetPaceSecPerKm: paces ? [paces.threshold * 0.99, paces.threshold * 1.03] : undefined,
					targetZone: 'Z3–Z4',
					targetRpe: [6, 7],
					note: 'Comfortably hard, with steady breathing and not gasping.',
				},
			],
		},
		{ repeat: 1, steps: [cooldownStep(paces, cdKm)] },
		drillBlock('Cool-down stretches', cooldownDrills(rotation), 'cooldown'),
	];
	return {
		blocks,
		totalDistanceKm: round1(wuKm + workKm + cdKm),
	};
}

/** Easy / steady / hard band per session type (research/wave-4). */
function intensityFor(type: SessionArchetype): Intensity {
	switch (type) {
		case 'easy':
		case 'recovery':
		case 'mobility':
		case 'strides':
			return 'easy';
		case 'interval':
		case 'race-pace':
		case 'hills':
		case 'fartlek':
		case 'race':
			return 'hard';
		default:
			return 'steady';
	}
}

/** Goal race pace (sec/km) derived from the VDOT paces, per profile. */
function goalPaceFor(slug: string, paces: TrainingPaces): number {
	switch (slug) {
		case 'marathon':
			return paces.marathon;
		case 'half-marathon':
			return (paces.marathon + paces.threshold) / 2;
		case '10k':
			return paces.threshold;
		case '5k':
			return (paces.threshold + paces.interval) / 2;
		default:
			return paces.threshold;
	}
}

/** Race distance in km per goal profile, used to size the race session. */
const RACE_DISTANCE_KM: Record<string, number> = {
	marathon: 42.2,
	'half-marathon': 21.1,
	'10k': 10,
	'5k': 5,
};

/**
 * The share of a week the long run may take. Past this the week is one big run
 * and almost nothing else, so the plan grows the week instead of the long run.
 * It is deliberately at the loose end of the usual 25-35 percent, because a
 * runner whose base is light needs the long run to carry more of the week.
 */
const LONG_RUN_SHARE_CEILING = 0.5;

/** The most the long run, or the week that carries it, may grow in one step. */
const WEEKLY_STEP_CEILING = 0.1;

/**
 * A hair under the long-run share bound. round1 rounds a half up, so a value
 * that sits exactly on the share ceiling (say 7.35 against a 14.7 km week) would
 * round to 7.4 and land a tenth past it. Subtract this before rounding so the
 * share bound is never rounded up over.
 */
const ROUND_EPSILON = 1e-6;

/**
 * The most a bridge week may grow over the one before it, so that a two-week
 * window that spans a stepback week still lands under the thirty percent
 * progression ceiling the plan-quality backtest enforces: (1 + s)^2 / 0.9 stays
 * at or under 1.3. The plain phase-rule curve does not need this because it
 * compounds from the dipped week; the bridge holds a steady trend instead.
 */
const BRIDGE_STEP_CEILING = 0.08;

/**
 * The most the week bridge, or the long-run arc, may grow in one step when the
 * plan is catching up to a goal from well below par. The "10 percent rule" has
 * weak direct support (research/wave-1/1a): a systematic review found no
 * difference between a 10 and a 24 percent average weekly increase (Damsted et
 * al. 2018, doi:10.26603/ijspt20180931), and a half-marathon cohort found more
 * injury only when weekly distance rose 20 to 60 percent, not below (Damsted et
 * al. 2019, doi:10.2519/jospt.2019.8541), while increases over about 30 percent
 * across two weeks raised early risk in novice runners (Nielsen et al. 2014,
 * doi:10.2519/jospt.2014.5164). So about 20 percent is the defensible ceiling
 * for a genuine catch-up; every ramp that does not need to catch up keeps the
 * gentle roughly ten percent ceiling. Used only when the start is below par and
 * the runway is short (see planTargets).
 */
export const CATCHUP_STEP_CEILING = 0.2;

/**
 * How far a stepback week drops from the week before. The ramp builds for about
 * three weeks, then takes a lighter one, in base as well as build. It is a
 * stepback, not a collapse: a gentle drop that a next week can climb back from
 * keeps the plan moving forward while giving the body an easier week.
 */
const STEPBACK_FACTOR = 0.9;

/**
 * How much of the week one quality day takes, by goal. A 5K leans on quality, a
 * marathon on the long run instead. The long run's own share is not fixed here:
 * it falls as the week's volume rises (see longRunShare).
 */
const SESSION_SHAPE: Record<string, { quality: number }> = {
	marathon: { quality: 0.17 },
	'half-marathon': { quality: 0.19 },
	'10k': { quality: 0.24 },
	'5k': { quality: 0.26 },
	'whole-fitness': { quality: 0.12 },
	default: { quality: 0.16 },
};

/**
 * The long run's share of the week as volume rises. Research (wave-6, section 5)
 * found the share is not fixed: about 35 to 50 percent at low beginner volume,
 * about 25 to 30 percent at moderate to high volume, with a hard ceiling near 50
 * percent. So the share falls as the week grows. The ceiling itself stays
 * LONG_RUN_SHARE_CEILING below; this only sets the share a week starts from and
 * the floor it is held above, so at low volume the long run dominates as the
 * sources show and at high volume the week spreads out around it. The fall is a
 * smoothstep between the anchors, so the share moves gently with the week rather
 * than kinking at one volume, and both anchors sit inside the researched band.
 */
const LONG_SHARE_LOW_VOLUME_KM = 20;
const LONG_SHARE_HIGH_VOLUME_KM = 90;
const LONG_SHARE_AT_LOW_VOLUME = 0.45;
const LONG_SHARE_AT_HIGH_VOLUME = 0.28;

function longRunShare(volumeKm: number): number {
	const t = clamp(
		(volumeKm - LONG_SHARE_LOW_VOLUME_KM) /
			(LONG_SHARE_HIGH_VOLUME_KM - LONG_SHARE_LOW_VOLUME_KM),
		0,
		1,
	);
	// Smoothstep: zero slope at each end, so the share does not jump as a week
	// crosses an anchor and the delivered long run moves smoothly week to week.
	const eased = t * t * (3 - 2 * t);
	return LONG_SHARE_AT_LOW_VOLUME + eased * (LONG_SHARE_AT_HIGH_VOLUME - LONG_SHARE_AT_LOW_VOLUME);
}

/**
 * Below this weekly volume a week is genuinely short, and the arithmetical shape
 * of a short week differs from a normal one. A novice opening at a few km a week
 * lives here for its first weeks. Above it the familiar floors apply, so the
 * change touches only a small plan's opening weeks.
 */
const LOW_VOLUME_KM = 14;
/**
 * The shortest a delivered run may be in a low-volume week. At low volume this is
 * a real easy run (about eight minutes for a novice), and it lets the plan open
 * with two short easy runs instead of one run that swells to carry the whole
 * week. It is not a token jog: every run below it is dropped or merged.
 */
const MIN_LOW_RUN_KM = 1.2;
/**
 * The long-run share a low-volume week may reach. At low volume the long run
 * legitimately dominates the week, so the share ceiling rises above the usual
 * half and falls back to LONG_RUN_SHARE_CEILING as the week grows. Research
 * (wave-6, sections 4 and 5): the share is bigger on a light week, and a hard
 * ceiling near half is a training-shape rule that a genuinely short week cannot
 * honour without dropping its long run entirely.
 */
const LONG_RUN_SHARE_CEILING_LOW = 0.62;
/**
 * The smallest week that carries a quality session. Below it the week is easy
 * running, because a hard session would be most of what the runner sees. A
 * beginner opens below it and meets quality once the easy base has grown.
 */
const QUALITY_MIN_VOLUME_KM = 8;

/** The long-run share ceiling for a week: above half at low volume, half past it. */
export function longRunShareCeiling(volumeKm: number): number {
	const t = clamp(volumeKm / LOW_VOLUME_KM, 0, 1);
	const eased = t * t * (3 - 2 * t);
	return LONG_RUN_SHARE_CEILING_LOW + eased * (LONG_RUN_SHARE_CEILING - LONG_RUN_SHARE_CEILING_LOW);
}

/** The shortest a real run may be in a week of this volume. */
export function minRealRunKm(volumeKm: number): number {
	return volumeKm < LOW_VOLUME_KM ? MIN_LOW_RUN_KM : MIN_RUN_KM;
}

/** The shortest a long run may be in a week of this volume. */
function minLongRunKm(volumeKm: number): number {
	return volumeKm < LOW_VOLUME_KM ? MIN_LOW_RUN_KM : 3;
}

/**
 * Weekly volume (km) at which a midweek medium-long run earns its place.
 * Pfitzinger and Douglas (Advanced Marathoning) pair the long run with a
 * medium-long run of about 11 to 15 miles once weekly volume is high enough that
 * no single day should carry the week (research/wave-6, sections 4 and 5, item
 * 6). Below this the week is better left as one long run plus easy days. The
 * threshold is coaching convention, not a measured point, so it is set where a
 * medium-long run is a real aerobic session rather than a second long run.
 */
const MEDIUM_LONG_MIN_VOLUME_KM = 60;
/** The medium-long run's share of the week, kept clearly under the long run. */
const MEDIUM_LONG_SHARE = 0.2;
/** The shortest an easy or recovery run may be, so no token jog is ever planned. */
const MIN_EASY_KM = 3.5;
/**
 * The shortest a delivered run may be in a short week. A week too light to give
 * every planned run at least this much drops a day rather than shrinking a run
 * below a real length, which is why a genuinely short week opens with fewer,
 * real runs rather than the token jog the hard plan invariant forbids.
 */
const MIN_RUN_KM = 3;
const MEDIUM_LONG_TITLE = 'Medium-long run';

/**
 * Leave at least `minRest` true rest days in the week. The runner's available days
 * are a ceiling, not a target, so a runner who offers all seven still gets a rest
 * day. Research (wave-6, section 7): one to two rest days a week for most runners,
 * more for beginners, and no source schedules a zero-rest week. Days are dropped
 * from the middle so the long run at the week's end, and the recovery day after
 * it, stay put. Never drops below two running days.
 */
function withRestGap(days: number[], activeCross: number, minRest: number): number[] {
	const out = [...days];
	const limit = 7 - minRest;
	while (out.length + activeCross > limit && out.length > 2) {
		out.splice(Math.floor(out.length / 2), 1);
	}
	return out;
}

/**
 * The most hard sessions a set of days can hold while keeping two easy days
 * between each pair. Research (wave-6, section 1): hard sessions want two or
 * three easy days between them (Daniels: "2 or 3 E days between Q days"), so k
 * hard days need 3k-2 training days.
 */
function hardCapacity(dayCount: number): number {
	if (dayCount <= 0) return 0;
	return Math.floor((dayCount + 2) / 3);
}

/**
 * Choose a week's hard-session days from the non-long-run days. The set is spread
 * as widely as the week allows, keeping two easy days between hard sessions. The
 * day before the long run is avoided when the week still has room, since the long
 * run is already the heaviest single session (wave-6, section 3); when it does not,
 * the session is kept and stacked, which Higdon's Intermediate 1 does on purpose.
 * Returns at most hardCapacity(pool.length) days, so a short week holds fewer
 * hard sessions rather than crowding them together.
 */
function pickHardDays(pool: number[], count: number, longDay: number): number[] {
	const n = Math.min(count, hardCapacity(pool.length));
	if (n <= 0 || !pool.length) return [];
	// Prefer days that are not the day before the long run, when enough remain.
	const avoided = pool.filter((d) => d !== longDay - 1);
	const source = hardCapacity(avoided.length) >= n ? avoided : pool;
	if (n === 1) return [source[Math.floor((source.length - 1) / 2)]!];
	const out: number[] = [];
	for (let i = 0; i < n; i++) {
		out.push(source[Math.round((i * (source.length - 1)) / (n - 1))]!);
	}
	return [...new Set(out)];
}

/**
 * The goal race itself, on the race date: a short warm-up, the race at goal
 * pace, then a cool-down. This is the fixed event the whole plan points at, so
 * it is a session in its own right rather than a rehearsal in the last week.
 */
function raceSession(
	day: number,
	raceKm: number,
	goalPace: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): PlannedSession {
	const raceM = Math.round(raceKm * 1000);
	const workout: StructuredWorkout = {
		blocks: [
			raiseBlock(paces, 1),
			{
				repeat: 1,
				steps: [
					{
						kind: 'work',
						label: TITLE.race,
						distanceM: raceM,
						durationSec: secsForM(raceM, goalPace),
						targetPaceSecPerKm: [goalPace * 0.99, goalPace * 1.01],
						targetRpe: [8, 9],
						note: 'Hold your goal pace. Start controlled and finish strong.',
					},
				],
			},
			{ repeat: 1, steps: [cooldownStep(paces, 1)] },
			drillBlock('Cool-down stretches', cooldownDrills(rotation), 'cooldown'),
		],
		totalDistanceKm: raceKm,
	};
	return {
		day,
		slot: 'AM',
		modality: 'running',
		type: 'race',
		title: TITLE.race,
		purpose: PURPOSE.race,
		prescription: {
			summary: `Race day: ${round1(raceKm)} km at your goal pace.`,
			targetDistanceKm: raceKm,
			targetPaceSecPerKm: [goalPace * 0.99, goalPace * 1.01],
			targetZone: 'Race effort',
			targetRpe: [8, 9],
			notes: 'Start controlled, settle into goal pace, finish strong.',
			workout,
		},
		durationMin: estDuration(raceKm, goalPace),
	};
}

/** Race-pace rep shape per profile (metres per rep; reps by phase). */
const RACE_PACE_SHAPE: Record<string, { distanceM: number; build: number; peak: number }> = {
	marathon: { distanceM: 5000, build: 2, peak: 3 },
	'half-marathon': { distanceM: 3000, build: 2, peak: 3 },
	'10k': { distanceM: 2000, build: 3, peak: 4 },
	'5k': { distanceM: 1000, build: 4, peak: 6 },
};

/** A repeated-rep running workout (warm-up → N × [work + recovery] → cool-down → stretches). */
function repWorkout(opts: {
	reps: number;
	distanceM: number;
	wuKm: number;
	cdKm: number;
	pace?: [number, number];
	fallbackPace: number;
	label: string;
	note: string;
	recoveryM?: number;
	recoveryPace?: [number, number];
	paces?: TrainingPaces;
	rotation?: DrillRotation;
}): StructuredWorkout {
	const recoveryM = opts.recoveryM ?? opts.distanceM;
	const workPace = opts.pace ? (opts.pace[0] + opts.pace[1]) / 2 : opts.fallbackPace;
	const recoveryPace = opts.recoveryPace
		? (opts.recoveryPace[0] + opts.recoveryPace[1]) / 2
		: (opts.paces ?? DEFAULT_PACES).easy[1];
	const blocks: StepBlock[] = [
		raiseBlock(opts.paces, opts.wuKm),
		drillBlock('Dynamic warm-up', warmupDrills(opts.rotation, true), 'warmup'),
		stridesBlock(),
		{
			repeat: opts.reps,
			label: 'Set',
			steps: [
				{
					kind: 'work',
					label: opts.label,
					distanceM: opts.distanceM,
					durationSec: secsForM(opts.distanceM, workPace),
					targetPaceSecPerKm: opts.pace,
					targetRpe: [8, 9],
					note: opts.note,
				},
				{
					kind: 'recovery',
					label: 'Recovery jog',
					distanceM: recoveryM,
					durationSec: secsForM(recoveryM, recoveryPace),
					targetPaceSecPerKm: opts.recoveryPace,
					targetRpe: [2, 3],
					note: 'Jog easily, or walk if you need more recovery.',
				},
			],
		},
		{ repeat: 1, steps: [cooldownStep(opts.paces, opts.cdKm)] },
		drillBlock('Cool-down stretches', cooldownDrills(opts.rotation), 'cooldown'),
	];
	return {
		blocks,
		totalDistanceKm: round1(
			opts.wuKm + opts.reps * ((opts.distanceM + recoveryM) / 1000) + opts.cdKm,
		),
	};
}

/**
 * A rep count and rep distance that fit a rep session inside its work budget, so
 * a quality day never overtakes the long run. When even one nominal rep does not
 * fit, the recovery and the rep shrink to fill the budget.
 */
function sizeReps(
	workBudgetKm: number,
	repM: number,
	recM: number,
	maxReps: number,
): { reps: number; repM: number; recM: number } {
	const perRep = (repM + recM) / 1000;
	const fit = Math.floor(workBudgetKm / perRep);
	if (fit >= 1) return { reps: Math.min(fit, maxReps), repM, recM };
	const slotM = Math.max(200, Math.round(workBudgetKm * 1000));
	const rec = Math.min(recM, Math.round(slotM * 0.4));
	const work = Math.max(200, slotM - rec);
	return { reps: 1, repM: work, recM: rec };
}

function intervalWorkout(
	reps: number,
	repM: number,
	recM: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	return repWorkout({
		reps,
		distanceM: repM,
		wuKm,
		cdKm,
		pace: paces ? [paces.interval * 0.98, paces.interval * 1.02] : undefined,
		fallbackPace: (paces ?? DEFAULT_PACES).interval,
		label: 'Interval',
		note: 'Even, controlled reps. Stop the set if form breaks down.',
		recoveryM: recM,
		recoveryPace: paces?.easy,
		paces,
		rotation,
	});
}

function racePaceWorkout(
	profileSlug: string,
	reps: number,
	repM: number,
	recM: number,
	wuKm: number,
	cdKm: number,
	goalPace: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	return repWorkout({
		reps,
		distanceM: repM,
		wuKm,
		cdKm,
		pace: [goalPace * 0.99, goalPace * 1.01],
		fallbackPace: goalPace,
		label: 'Goal pace',
		note: 'At your goal pace, with even splits and relaxed effort. This is what race day should feel like.',
		recoveryM: recM,
		recoveryPace: paces?.easy,
		paces,
		rotation,
	});
}

function hillsWorkout(
	reps: number,
	repM: number,
	recM: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	return repWorkout({
		reps,
		distanceM: repM,
		wuKm,
		cdKm,
		pace: paces ? [paces.interval * 1.03, paces.interval * 1.12] : undefined,
		fallbackPace: (paces ?? DEFAULT_PACES).interval * 1.05,
		label: 'Hill rep',
		note: 'Power up with short, quick steps, then jog or walk down to recover.',
		recoveryM: recM,
		recoveryPace: paces?.easy,
		paces,
		rotation,
	});
}

/** A plain easy work step, for the segments of a characterized long run. */
function easyRunStep(label: string, km: number, paces?: TrainingPaces, note?: string): WorkoutStep {
	const p = paces ?? DEFAULT_PACES;
	return {
		kind: 'work',
		label,
		distanceM: Math.round(km * 1000),
		durationSec: secsForM(km * 1000, p.easy[1]),
		targetPaceSecPerKm: paces?.easy,
		targetZone: 'Z2',
		targetRpe: [4, 5],
		note,
	};
}

/** A goal-pace work step, for the race-pace blocks inside a long run. */
function goalPaceStep(km: number, goalPace: number): WorkoutStep {
	return {
		kind: 'work',
		label: 'Goal pace',
		distanceM: Math.round(km * 1000),
		durationSec: secsForM(km * 1000, goalPace),
		targetPaceSecPerKm: [goalPace * 0.99, goalPace * 1.01],
		targetZone: 'Z4',
		targetRpe: [7, 8],
		note: 'Hold goal pace, then ease back to an easy float.',
	};
}

/**
 * The long run, with a character rather than always plain easy
 * (research/wave-15, section 7.1). Unstructured is the plain even run a long run
 * always was; progressive lifts the pace through the back half; race-pace tucks a
 * couple of goal-pace blocks inside an easy run. The distance is the long run's
 * own, so the week's shape is untouched: only what fills it changes.
 */
function longRunWorkout(
	character: LongRunCharacter,
	km: number,
	goalPace: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	if (character === 'unstructured') return singleRunWorkout('long', km, paces, rotation);
	const warmup = drillBlock('Dynamic warm-up', warmupDrills(rotation, false), 'warmup');
	const cooldown = drillBlock('Cool-down stretches', cooldownDrills(rotation), 'cooldown');
	if (character === 'progressive') {
		const firstKm = round1(km * 0.55);
		const secondKm = round1(km - firstKm);
		return {
			blocks: [
				warmup,
				{
					repeat: 1,
					label: 'Progressive',
					steps: [
						easyRunStep('Steady start', firstKm, paces, 'Settle into easy, even running.'),
						{
							kind: 'work',
							label: 'Progressive finish',
							distanceM: Math.round(secondKm * 1000),
							durationSec: secsForM(secondKm * 1000, (paces ?? DEFAULT_PACES).marathon),
							targetPaceSecPerKm: paces
								? [paces.marathon * 0.99, paces.marathon * 1.03]
								: undefined,
							targetZone: 'Z3',
							targetRpe: [5, 6],
							note: 'Ease the pace down through the back half. Still controlled, never racing.',
						},
					],
				},
				cooldown,
			],
			totalDistanceKm: km,
		};
	}
	// Race-pace long run: an easy run with a couple of goal-pace blocks inside.
	const goalKm = round1(km * 0.16);
	const floatKm = round1(km * 0.06);
	const leadKm = round1((km - 2 * (goalKm + floatKm)) / 2);
	const tailKm = round1(km - leadKm - 2 * (goalKm + floatKm));
	return {
		blocks: [
			warmup,
			{ repeat: 1, label: 'Lead-in', steps: [easyRunStep('Easy lead-in', leadKm, paces)] },
			{
				repeat: 2,
				label: 'Race pace',
				steps: [goalPaceStep(goalKm, goalPace), easyRunStep('Easy float', floatKm, paces)],
			},
			{ repeat: 1, label: 'Finish', steps: [easyRunStep('Easy finish', tailKm, paces)] },
			cooldown,
		],
		totalDistanceKm: km,
	};
}

/**
 * A time-based rep session (warm-up, N timed reps with timed recoveries,
 * cool-down), so a cruise interval reads as "4 x 6 min" the way research/wave-15
 * section 7.2 names it. Distances are derived from the pace so the length
 * estimate stays honest.
 */
function durationRepWorkout(opts: {
	reps: number;
	workSec: number;
	recSec: number;
	wuKm: number;
	cdKm: number;
	/** Easy running to add before the set, so a time-based set still fills the budget. */
	fillKm?: number;
	pace?: [number, number];
	fallbackPace: number;
	label: string;
	note: string;
	recLabel?: string;
	recNote?: string;
	targetRpe?: [number, number];
	recPace?: [number, number];
	paces?: TrainingPaces;
	rotation?: DrillRotation;
}): StructuredWorkout {
	const workPace = opts.pace ? (opts.pace[0] + opts.pace[1]) / 2 : opts.fallbackPace;
	const recPace = opts.recPace ?? (opts.paces ?? DEFAULT_PACES).easy;
	const recPaceAvg = (recPace[0] + recPace[1]) / 2;
	const workM = Math.round((opts.workSec / workPace) * 1000);
	const recM = Math.round((opts.recSec / recPaceAvg) * 1000);
	const fillKm = opts.fillKm && opts.fillKm > 0.05 ? round1(opts.fillKm) : 0;
	const blocks: StepBlock[] = [
		raiseBlock(opts.paces, opts.wuKm),
		drillBlock('Dynamic warm-up', warmupDrills(opts.rotation, true), 'warmup'),
		stridesBlock(),
	];
	if (fillKm > 0) {
		blocks.push({
			repeat: 1,
			label: 'Steady',
			steps: [easyRunStep('Steady running', fillKm, opts.paces)],
		});
	}
	blocks.push(
		{
			repeat: opts.reps,
			label: 'Set',
			steps: [
				{
					kind: 'work',
					label: opts.label,
					durationSec: opts.workSec,
					distanceM: workM,
					targetPaceSecPerKm: opts.pace,
					targetRpe: opts.targetRpe ?? [7, 8],
					note: opts.note,
				},
				{
					kind: 'recovery',
					label: opts.recLabel ?? 'Recovery',
					durationSec: opts.recSec,
					distanceM: recM,
					targetPaceSecPerKm: opts.recPace,
					targetRpe: [2, 3],
					note: opts.recNote ?? 'Float or jog easily; keep it moving.',
				},
			],
		},
		{ repeat: 1, steps: [cooldownStep(opts.paces, opts.cdKm)] },
		drillBlock('Cool-down stretches', cooldownDrills(opts.rotation), 'cooldown'),
	);
	return {
		blocks,
		totalDistanceKm: round1(
			opts.wuKm + fillKm + opts.reps * ((workM + recM) / 1000) + opts.cdKm,
		),
	};
}

/**
 * Tempo run in reps with short recoveries: the cruise-interval form of tempo
 * work (research/wave-15, section 7.1). Sized to the work budget so the session
 * never overtakes the long run.
 */
function cruiseWorkout(
	workKm: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): { workout: StructuredWorkout; reps: number; repSec: number } {
	const threshold = (paces ?? DEFAULT_PACES).threshold;
	const easyPaceSec = (paces ?? DEFAULT_PACES).easy[1];
	const recSec = 60;
	let repSec = 360;
	const perRepKm = (sec: number) => sec / threshold + recSec / easyPaceSec;
	let reps = Math.floor(workKm / perRepKm(repSec));
	if (reps > 5) {
		// Too many short reps: use five longer ones so the set fills the budget
		// rather than falling short of it.
		reps = 5;
		repSec = Math.max(
			240,
			Math.round(((workKm / reps - recSec / easyPaceSec) * threshold) / 30) * 30,
		);
	} else if (reps < 2) {
		// Too small a budget for two reps: one rep, shortened to fit.
		reps = 1;
		repSec = Math.max(120, Math.round((workKm * threshold - recSec) / 30) * 30);
	}
	const workout = durationRepWorkout({
		reps,
		workSec: repSec,
		recSec,
		wuKm,
		cdKm,
		pace: paces ? [threshold * 0.99, threshold * 1.03] : undefined,
		fallbackPace: threshold,
		label: 'Tempo rep',
		note: 'Comfortably hard, steady breathing, not gasping. Hold form through every rep.',
		paces,
		rotation,
	});
	return { workout, reps, repSec };
}

/**
 * Fartlek: surges by feel inside one run, each a hard push with an easy float
 * (research/wave-15, section 7.1). Time-based, so the effort leads and the pace
 * follows.
 */
function fartlekWorkout(
	workKm: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): { workout: StructuredWorkout; reps: number; repSec: number } {
	const interval = (paces ?? DEFAULT_PACES).interval;
	const easyPaceSec = (paces ?? DEFAULT_PACES).easy[1];
	const surgeSec = 60;
	const floatSec = 60;
	const perRepKm = surgeSec / interval + floatSec / easyPaceSec;
	let reps = Math.floor(workKm / perRepKm);
	if (reps > 10) reps = 10;
	if (reps < 2) reps = 2;
	// A fartlek is an easy run with surges, so easy running fills the rest of the
	// budget and the session keeps its size.
	const fillKm = round1(Math.max(0, workKm - reps * perRepKm));
	const workout = durationRepWorkout({
		reps,
		workSec: surgeSec,
		recSec: floatSec,
		wuKm,
		cdKm,
		fillKm,
		pace: paces ? [interval * 0.98, interval * 1.1] : undefined,
		fallbackPace: interval * 1.02,
		label: 'Surge',
		note: 'Surge hard by feel, then float easy. The pace is the point, not a number.',
		recLabel: 'Float',
		recNote: 'Ease back to a steady float, never a full stop.',
		targetRpe: [7, 8],
		paces,
		rotation,
	});
	return { workout, reps, repSec: surgeSec };
}

/**
 * Threshold intervals: reps at threshold pace with an easy recovery, the longer,
 * controlled form of interval work (research/wave-15, section 7.1). Named by its
 * structure, never "threshold", which is the physiology behind it, not the
 * session.
 */
function thresholdIntervalWorkout(
	reps: number,
	repM: number,
	recM: number,
	wuKm: number,
	cdKm: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): StructuredWorkout {
	return repWorkout({
		reps,
		distanceM: repM,
		wuKm,
		cdKm,
		pace: paces ? [paces.threshold * 0.99, paces.threshold * 1.03] : undefined,
		fallbackPace: (paces ?? DEFAULT_PACES).threshold,
		label: 'Interval rep',
		note: 'Even, controlled reps at a comfortably hard effort. Stop if form breaks down.',
		recoveryM: recM,
		recoveryPace: paces?.easy,
		paces,
		rotation,
	});
}

/** A solo benchmark effort: warm-up, the distance at goal pace, cool-down. The
 * effort is capped at 5 km and easy running fills any larger budget, so the
 * session keeps its size and the distance it names is the distance it runs. */
function timeTrialWorkout(
	workKm: number,
	wuKm: number,
	cdKm: number,
	goalPace: number,
	paces?: TrainingPaces,
	rotation?: DrillRotation,
): { workout: StructuredWorkout; ttKm: number } {
	const ttKm = Math.max(1, round1(Math.min(5, workKm)));
	const fillKm = round1(Math.max(0, workKm - ttKm));
	const blocks: StepBlock[] = [
		raiseBlock(paces, wuKm),
		drillBlock('Dynamic warm-up', warmupDrills(rotation, true), 'warmup'),
		stridesBlock(),
	];
	if (fillKm > 0.05) {
		blocks.push({
			repeat: 1,
			label: 'Steady',
			steps: [easyRunStep('Steady running', fillKm, paces)],
		});
	}
	blocks.push(
		{
			repeat: 1,
			label: 'Time trial',
			steps: [
				{
					kind: 'work',
					label: 'Time trial',
					distanceM: Math.round(ttKm * 1000),
					durationSec: secsForM(ttKm * 1000, goalPace),
					targetPaceSecPerKm: [goalPace * 0.97, goalPace * 1.03],
					targetZone: 'Race effort',
					targetRpe: [8, 9],
					note: 'A solo benchmark effort. Even pacing, start controlled and finish strong, no sprint.',
				},
			],
		},
		{ repeat: 1, steps: [cooldownStep(paces, cdKm)] },
		drillBlock('Cool-down stretches', cooldownDrills(rotation), 'cooldown'),
	);
	return { workout: { blocks, totalDistanceKm: round1(wuKm + workKm + cdKm) }, ttKm };
}

/** A strides set: short, relaxed accelerations with an easy jog back, run after
 * an easy run (research/wave-15, section 7.1: 4 to 6 x 15 to 20 seconds). */
function stridesStepBlock(reps: number, sec: number): StepBlock {
	return {
		repeat: reps,
		label: 'Strides',
		steps: [
			{
				kind: 'work',
				label: 'Stride',
				durationSec: sec,
				targetRpe: [6, 7],
				note: 'Fast and relaxed, building to about 90 percent effort. Stay tall.',
			},
			{
				kind: 'recovery',
				label: 'Easy jog back',
				durationSec: 45,
				targetRpe: [2, 3],
				note: 'Jog back easily so each stride stays sharp.',
			},
		],
	};
}

/** Add a strides set to an easy run, before the cool-down. */
function withStrides(workout: StructuredWorkout, reps: number, sec: number): StructuredWorkout {
	const blocks = [...workout.blocks];
	const at = Math.max(1, blocks.length - 1);
	blocks.splice(at, 0, stridesStepBlock(reps, sec));
	return { ...workout, blocks };
}

/** A controlled strength set runs about four seconds a rep plus a little setup,
 * which the length estimate uses for the work itself. */
function setWorkSec(reps: number): number {
	return Math.round(reps * 4 + 10);
}

/**
 * The guided sequence for a strength session: the warm-up drills, then each
 * move's sets with an explicit rest card after every set, then the cool-down.
 * The rest after a move's final set serves as the pause before the next move,
 * so there is no separate transition card, and the final set of the final move
 * runs straight into the cool-down, which is rest-free. The length estimate is
 * the sum of its parts: work plus rest, never shrunk to fit a time budget.
 */
function strengthWorkout(
	circuit: MachineExercise[],
	reps: number,
	sets: number,
	level: string,
	phase: string,
	rpe: [number, number],
): StructuredWorkout {
	const warmup = drillBlock('Warm-up', WARMUP_DRILLS, 'warmup');
	const cooldown = drillBlock('Cool-down', COOLDOWN_STRETCHES, 'cooldown');
	const steps: WorkoutStep[] = [];
	let restTotal = 0;
	circuit.forEach((m, mi) => {
		const rest = strengthRestForMove(m.pattern, level, phase);
		const lastMove = mi === circuit.length - 1;
		for (let k = 0; k < sets; k++) {
			steps.push({
				kind: 'work',
				label: m.name,
				machine: m.name,
				sets: 1,
				reps,
				targetRpe: rpe,
				note:
					m.pattern === 'plyometric'
						? `Explosive: stop the set when your speed drops. ${m.muscles.join(', ')}.`
						: `Feel it in the ${m.muscles.join(', ')}.`,
			});
			if (!(k === sets - 1 && lastMove)) {
				steps.push({
					kind: 'rest',
					label: 'Rest',
					durationSec: rest,
					note: m.pattern === 'plyometric' ? PLYO_REST_CARD_NOTE : REST_CARD_NOTE,
				});
				restTotal += rest;
			}
		}
	});
	const drillSec = (b: StepBlock) => b.steps.reduce((s, x) => s + (x.durationSec ?? 0), 0);
	const totalSec = drillSec(warmup) + circuit.length * sets * setWorkSec(reps) + restTotal + drillSec(cooldown);
	return {
		blocks: [warmup, { repeat: 1, label: 'Circuit', steps }, cooldown],
		estimatedDurationMin: Math.round(totalSec / 60),
	};
}

/* ------------------------------- engine ---------------------------------- */

/** The runner's own name for a sport or activity, e.g. "bike" becomes "Bike". */
function activityLabel(slug: string): string {
	return slug.charAt(0).toUpperCase() + slug.slice(1);
}

/**
 * The runner's first favorite library workout of a modality, in the order they
 * listed them, so a favorite only applies where it fits the slot. A favorite of
 * another modality is not suitable and the engine keeps its own pick.
 */
function favoriteWorkout(
	input: PlanInput,
	modality: LibraryWorkout['modality'],
): LibraryWorkout | undefined {
	if (!input.favoriteWorkouts?.length) return undefined;
	for (const id of input.favoriteWorkouts) {
		const workout = WORKOUT_LIBRARY.find((w) => w.id === id);
		if (workout && workout.modality === modality) return workout;
	}
	return undefined;
}

/** A favorite library workout of a modality and a type, so a run or cross-train
 * session only borrows a favorite that matches what the slot is for. */
function favoriteWorkoutFor(
	input: PlanInput,
	modality: LibraryWorkout['modality'],
	type: string,
): LibraryWorkout | undefined {
	if (!input.favoriteWorkouts?.length) return undefined;
	for (const id of input.favoriteWorkouts) {
		const workout = WORKOUT_LIBRARY.find((w) => w.id === id);
		if (workout && workout.modality === modality && workout.type === type) return workout;
	}
	return undefined;
}

/**
 * Use the runner's favorite library workout for a run or cross-train session
 * when one matches the session's type, so favorites reach those sessions too and
 * not only strength and mobility. The session's own distance and pace targets
 * stay with the plan; only the shape, title and summary come from the favorite.
 */
function withFavoriteWorkout(session: PlannedSession, input: PlanInput): PlannedSession {
	const isRun = session.modality === 'running';
	const isCross = session.modality === 'recovery' && session.type === 'cross-train';
	if (!isRun && !isCross) return session;
	const favorite = favoriteWorkoutFor(input, session.modality, session.type);
	if (!favorite) return session;
	return {
		...session,
		title: favorite.title,
		purpose: favorite.purpose,
		durationMin: favorite.durationMin,
		prescription: {
			...session.prescription,
			summary: favorite.summary,
			targetRpe: favorite.targetRpe ?? session.prescription.targetRpe,
			workout: favorite.workout,
		},
	};
}

/**
 * The moves of a favorite strength workout, when the runner has one and every
 * move fits their kit. Undefined means the favorite is missing or not suitable,
 * so the caller falls back to the generated circuit.
 */
function favoriteStrengthMoves(input: PlanInput): MachineExercise[] | undefined {
	const favorite = favoriteWorkout(input, 'strength');
	if (!favorite) return undefined;
	const names = favorite.workout.blocks
		.flatMap((b) => b.steps)
		.filter((s) => s.kind === 'work')
		.map((s) => s.label);
	const seen = new Set<string>();
	const moves: MachineExercise[] = [];
	for (const name of names) {
		if (seen.has(name)) continue;
		const move = findMove(name);
		if (!move || !moveAvailable(move, input.equipment, input.machines)) return undefined;
		seen.add(name);
		moves.push(move);
	}
	return moves.length ? moves : undefined;
}

export function generatePlan(input: PlanInput): PlanDraft {
	// The runner's declared week, when there is one: a role per weekday the engine
	// honours. Absent on an older plan, which falls back to availableDays and the
	// engine's own placement, so nothing changes for a plan that never had one.
	const template = normalizeWeekTemplate(input.baseline.weekTemplate);
	const templateRole = (d: number): DayRole | undefined => template?.[d]?.role;
	// A day the template marks rest or cross-train carries no run and no strength,
	// so the training days are the rest: the run, long and strength days.
	const templateTrainingDays = template
		? [0, 1, 2, 3, 4, 5, 6].filter((d) => {
				const r = templateRole(d);
				return r !== undefined && r !== 'rest' && r !== 'cross-train';
			})
		: [];
	const templateCrossDays = template
		? [0, 1, 2, 3, 4, 5, 6].filter((d) => templateRole(d) === 'cross-train')
		: [];
	const templateRunDays = template
		? templateTrainingDays.filter(
				(d) => templateRole(d) === 'run' || templateRole(d) === 'long',
			)
		: [];
	const templateStrengthDays = template
		? templateTrainingDays.filter((d) => templateRole(d) === 'strength')
		: [];
	const templateLongDay = template
		? [0, 1, 2, 3, 4, 5, 6].find((d) => templateRole(d) === 'long')
		: undefined;
	// The runner's available training days, 0 = Monday. Sorted and deduped, with a
	// sensible Mon/Wed/Fri default when none are given. A template's training days
	// stand in for the available days when one is declared.
	const allDays = template
		? [...templateTrainingDays]
		: ([...new Set(input.availableDays)].length ? [...new Set(input.availableDays)] : [0, 2, 4]).sort(
				(a, b) => a - b,
			);
	const startWeekday = weekdayIndex(input.startDate);
	// Week one begins on the start day and every later week follows it, so a
	// Wednesday start reads Wednesday to Tuesday. A session carries a day offset
	// from its week's first day, mapped once from the runner's weekday choices at
	// the end, so the same weekday lands on the same real weekday in every week
	// whatever day the plan starts on.
	const toOffset = (weekday: number) => (weekday - startWeekday + 7) % 7;
	// A mid-week start opens with a genuinely short week, pro-rated to the days
	// left in the calendar week the runner started in. The engine's week one still
	// spans seven days from the start date, but its target and its sessions are
	// scaled to the part of the starting week that is actually left, so a Thursday
	// start does not cram a full week into four days.
	const weekOneFactor = firstWeekFraction(startWeekday);
	const weekFloor = weekFloorKm(input);

	// The race date drives the length: the final week's last day lands on or after
	// it, so the last week always covers race day. Without a race the profile's
	// default length applies. Below four weeks the plan is still extended to four,
	// and past thirty it is cut to thirty; both surface a warning rather than
	// changing length silently.
	const warnings: string[] = [];
	let buildWeeks: number;
	let raceWeekIndex: number | undefined;
	if (input.targetDate) {
		const spanDays = daysBetween(input.startDate, input.targetDate);
		const rawWeeks = Math.ceil((spanDays + 1) / 7);
		// A short run-in keeps its own length rather than being padded out before
		// the race, because padding there would put the taper after the finish. A
		// very long run-in is cut at thirty weeks, and the race falls past the plan.
		buildWeeks = clamp(rawWeeks, 1, 30);
		raceWeekIndex = Math.floor(spanDays / 7);
		if (rawWeeks < 4) {
			// No total is claimed: the easy weeks that follow the race depend on the
			// goal profile, so a count here would be wrong for most of them.
			warnings.push(
				'Your race is under four weeks away, so this plan keeps the training short and adds easy weeks after the race. Treat it as a sharpening block more than a build.',
			);
		} else if (rawWeeks > 30) {
			warnings.push(
				'Your race is over thirty weeks away, so this plan stops at thirty. The final weeks before race day are not covered.',
			);
		}
	} else {
		buildWeeks = clamp(input.profile.defaultWeeks, 4, 30);
	}
	// The build ends at the race. The easy weeks the goal asks for follow it, so the
	// plan does not stop dead at the finish line. They are added only when the plan
	// actually covers the race, and a short run-in gets its padding to four weeks as
	// easy weeks too, not as training before the start.
	const raceCovered =
		raceWeekIndex !== undefined && raceWeekIndex >= 0 && raceWeekIndex < buildWeeks;
	const recoveryWeeks =
		input.targetDate && raceCovered
			? (input.profile.recoveryWeeks ?? 0) + Math.max(0, 4 - buildWeeks)
			: 0;
	const totalWeeks = buildWeeks + recoveryWeeks;
	const phases = [
		...phaseSequence(input.profile.progressionRules, buildWeeks),
		...Array.from({ length: recoveryWeeks }, () => 'recovery'),
	];
	const { volumes, longKm: longTargets, warnings: shapeWarnings, catchUp } = planTargets(input, phases);
	warnings.push(...shapeWarnings);

	// Spacing notes for a declared week. The template is the runner's own shape,
	// so the engine keeps it and says plainly when it puts hard work where the
	// research flags, rather than silently rearranging the week. The notes are
	// gathered here and deduped into one line each.
	const templateNotes = new Set<string>();
	if (template) {
		// No source schedules a zero-rest week (research/wave-6, section 7).
		const restCount = template.filter((d) => d.role === 'rest').length;
		if (restCount === 0) {
			templateNotes.add(
				'Your week has no rest day. Most runners do best with one or two, so leave a day as rest if you can.',
			);
		}
	}

	// The strength rotation is seeded by (plan seed, week, day, slot). A fixed
	// default keeps a plan stable while still varying week to week and day to
	// day; a caller can pass its own seed to reproduce or compare plans.
	const planSeed = input.seed ?? 1;
	// How long each phase runs and where each week sits inside it, so the reps
	// and RPE can ramp across a phase rather than step only at its boundary.
	const phaseLengths = new Map<string, number>();
	for (const p of phases) phaseLengths.set(p, (phaseLengths.get(p) ?? 0) + 1);
	const weekInPhase: number[] = [];
	{
		let run = '';
		let n = 0;
		for (const p of phases) {
			if (p === run) n++;
			else {
				run = p;
				n = 0;
			}
			weekInPhase.push(n);
		}
	}
	// The moves of the last few strength sessions, deprioritized by the builder
	// so nothing repeats inside that window while the pools allow.
	const recentStrengthSessions: string[][] = [];
	// The walking cursor per pattern, kept for the whole plan, so each pattern
	// slot walks its own stable order rather than returning to the same move every
	// few weeks. The order is seeded once per plan, so the same seed replays it.
	const strengthCursors = new Map<MovePattern, number>();

	// A given race time is the most trustworthy anchor. Failing that, an effective
	// VDOT read from the runner's own logged hard efforts, so paces follow what
	// they have actually been running.
	const measured = vdotFromBaseline(input.baseline.recentTimes);
	const derived = input.baseline.effectiveVdot;
	const vdot =
		measured ??
		(typeof derived === 'number' && derived >= VDOT_MIN && derived <= VDOT_MAX
			? derived
			: undefined);
	const paces: TrainingPaces | undefined = vdot ? pacesFromVdot(vdot) : undefined;
	const easyPace = paces ? (paces.easy[0] + paces.easy[1]) / 2 : 360; // ~6:00/km fallback

	// Each sport or activity on its own days: the running keeps off them, and a
	// named cross-training session takes their place.
	const crossPairs: { day: number; activity: string }[] = [];
	for (const entry of input.baseline.crossTrainingSchedule ?? []) {
		for (const d of entry.days ?? []) {
			if (allDays.includes(d)) crossPairs.push({ day: d, activity: entry.activity });
		}
	}
	const crossDays = [
		...new Set([...crossPairs.map((p) => p.day), ...templateCrossDays]),
	].sort((a, b) => a - b);
	const runDays = allDays.filter((d) => !crossDays.includes(d));
	const rawDays = template ? allDays : runDays.length >= 2 ? runDays : allDays;
	// Keep at least one true rest day, and two for beginners (research/wave-6,
	// section 7: no source schedules a zero-rest week). A declared template is the
	// runner's own shape, so it is honoured rather than trimmed; the rest-day and
	// spacing rules below become validation on it instead of the chooser.
	const minRestDays = (input.baseline.experience ?? 'beginner') === 'beginner' ? 2 : 1;
	const days = template ? rawDays : withRestGap(rawDays, crossDays.length, minRestDays);
	// The long run's day. With a template it is the runner's chosen day, and it
	// holds there unless they asked the long run to move (moveLongRun); without one
	// it is the engine's walking anchor over the offered days, the older behaviour
	// the owner asked for. The anchor moves across the run days only, so a strength
	// or cross day is never taken. The anchor walks one calendar day at a time,
	// seeded so the same plan replays, so consecutive long runs stay six to eight
	// days apart and the roughly weekly cadence holds.
	const canonicalLongDay =
		template && templateLongDay !== undefined ? templateLongDay : days[days.length - 1]!;
	const walkDays = template ? (templateRunDays.length ? templateRunDays : days) : days;
	const rotateLongRun = template ? Boolean(input.baseline.moveLongRun) : true;
	let longWalkDay = canonicalLongDay;
	let longWalkDir = hashSeed(planSeed, 'long-walk-dir') % 2 === 0 ? 1 : -1;
	const advanceLongWalk = (): void => {
		const forward = longWalkDay + longWalkDir;
		if (walkDays.includes(forward)) {
			longWalkDay = forward;
		} else {
			longWalkDir = -longWalkDir;
			const back = longWalkDay + longWalkDir;
			if (walkDays.includes(back)) longWalkDay = back;
		}
	};

	const requestedStrength = input.baseline.strengthDays;
	// A template's strength days are the count (reduced by the phase arc in the
	// week loop); without one the runner's habit or the profile's default applies.
	const strengthCount = template
		? clamp(templateStrengthDays.length, 0, 3)
		: requestedStrength && requestedStrength > 0
			? clamp(Math.round(requestedStrength), 1, 3)
			: input.profile.slug === 'whole-fitness'
				? Math.min(3, Math.max(1, Math.floor(days.length / 2)))
				: 2;
	// How the strength days are aimed, when a template is present: the runner's
	// choice, defaulting to running-focused for a race goal and full-body for whole
	// fitness. Absent without a template, so the older lean rotation still applies.
	const strengthFocusChoice: StrengthFocusChoice | undefined = template
		? (input.baseline.strengthFocus ??
			(input.profile.slug === 'whole-fitness' ? 'full-body' : 'running'))
		: undefined;
	// How many taper weeks the plan runs, so the strength arc can tell the first
	// taper week (one short session) from the final days (none), and how fast the
	// taper rule steps down, so the weeks come down from the built peak.
	const taperWeeks = phases.filter((p) => p === 'taper').length;
	const taperStep =
		input.profile.progressionRules.find((r) => r.phase === 'taper')?.volumeStep ??
		DEFAULT_TAPER_STEP;

	// Goal race pace, and the weekday the race falls on, shared by every week's
	// quality picks and by the race session itself.
	const goalPace = goalPaceFor(input.profile.slug, paces ?? DEFAULT_PACES);
	const raceDay = input.targetDate ? weekdayIndex(input.targetDate) : undefined;

	// The quality families this profile may draw from, read once from its allowed
	// session types and the runner's terrain (research/wave-15, section 7.1). The
	// rotation only changes which family fills a quality slot; the number of
	// quality days and their frequency are left exactly as they were.
	const qualityFamilies = allowedQualityFamilies(input.profile.sessionTypes, input.baseline.terrain);
	// The plan's one 5K time trial lands on its first peak week, when the profile
	// allows one. It is a benchmark, held once so it never becomes routine.
	const timeTrialWeekIndex = qualityFamilies.includes('time-trial') ? phases.indexOf('peak') : -1;

	// The days right after a race are race recovery, not training, scaled by race
	// distance (research/wave-11/race-recovery.md). The race is a fixed calendar
	// event, so the windows are measured in absolute days from the race rather
	// than within one week: a race on a week's last day pushes the window into
	// the first recovery week, and a race on its first day leaves the whole week
	// as tail. Two windows come from the profile: the run-free days, and the
	// within them the days that also carry no lower-body strength. Both are the
	// owner's spec, deliberately more conservative than the evidence
	// (docs/decisions.md).
	const raceNoRunDays = input.profile.raceRecovery?.noRunDays ?? 0;
	const raceNoLowerBodyDays = Math.min(
		input.profile.raceRecovery?.noLowerBodyStrengthDays ?? 0,
		raceNoRunDays,
	);
	const raceAbsoluteDay =
		raceCovered &&
		raceWeekIndex !== undefined &&
		raceDay !== undefined &&
		input.profile.sessionTypes.includes('race') &&
		RACE_DISTANCE_KM[input.profile.slug] !== undefined
			? raceWeekIndex * 7 + toOffset(raceDay)
			: undefined;
	// The days after the race in absolute days, or undefined when there is no
	// covered race to measure from. The day after the race is day one.
	const daysAfterRace = (week: number, day: number): number | undefined =>
		raceAbsoluteDay === undefined ? undefined : week * 7 + toOffset(day) - raceAbsoluteDay;
	// True for the run-free days after the race: rest, mobility or upper-body
	// strength only, never a run.
	const inNoRunWindow = (week: number, day: number): boolean => {
		if (raceNoRunDays <= 0) return false;
		const daysAfter = daysAfterRace(week, day);
		return daysAfter !== undefined && daysAfter > 0 && daysAfter <= raceNoRunDays;
	};
	// True inside the run-free window for the days that also carry no lower-body
	// strength: stretching, mobility and upper-body strength only.
	const inNoLowerBodyWindow = (week: number, day: number): boolean => {
		if (raceNoLowerBodyDays <= 0) return false;
		const daysAfter = daysAfterRace(week, day);
		return daysAfter !== undefined && daysAfter > 0 && daysAfter <= raceNoLowerBodyDays;
	};

	// The runner's mobility plan, read once: the recovery window below uses it to
	// know whether the runner already gets stretching in a given week, and the
	// week loop reuses it for the normal placement.
	const flex = input.baseline.flexibility;
	const flexGap = flex ? Math.max(0, flex.goal - flex.current) : 0;
	const mobility = mobilityPrescription(flexGap, input.baseline);

	const weeks: PlannedWeek[] = [];
	// The roaming stretch rotates by the count of composed mobility sessions so
	// far in the plan, which keeps the routine moving across weeks as well as
	// across the sessions of one week.
	let mobilityRotation = 0;
	// The count of mobility sessions emitted so far in the whole plan. A favorite
	// takes every other session, and that alternation carries across weeks, so a
	// sparse week still alternates the favorite with a composed variant.
	let mobilityEmitted = 0;
	// The count of composed mobility sessions so far in the whole plan, so the
	// part-based anchor rotation and its second-part coverage carry across weeks
	// rather than restarting each week.
	let mobilityComposed = 0;
	// The biggest long run the build reaches, so a week can say where its long
	// run sits on the plan's arc. The taper is left out of the peak.
	const buildPeakLongKm = Math.max(...longTargets.slice(0, Math.max(1, buildWeeks)));
	let prevVolumeKm: number | undefined;
	// The delivered target volume per week, so a catch-up can hold its ceiling
	// against what the runner actually gets, not the internal curve.
	const deliveredVolume: number[] = [];
	for (let w = 0; w < totalWeeks; w++) {
		const phase = phases[w]!;
		const isRecovery = phase === 'recovery';
		// The week that holds the race. Its days after the race are race recovery,
		// not training: no quality and no long run, and a run-free window whose
		// length is set by race distance (research/wave-11/race-recovery.md).
		const isRaceWeek =
			raceWeekIndex === w &&
			raceDay !== undefined &&
			input.profile.sessionTypes.includes('race') &&
			RACE_DISTANCE_KM[input.profile.slug] !== undefined;
		// The race's offset inside its own week, so a day after the race is any
		// day whose offset in that week is past it.
		const raceOffset = isRaceWeek ? toOffset(raceDay!) : -1;
		const afterRace = (day: number): boolean => isRaceWeek && toOffset(day) > raceOffset;
		// A run's warm-up and cool-down drills rotate from the plan seed, the week
		// and the session's day, so two runs in a week and the same run across weeks
		// carry different drills while the blocks keep their count and their total
		// time.
		const runRotation = (day: number): DrillRotation => ({ seed: planSeed, week: w, index: day });
		// Which taper week this is, 0 for the first, so the volume and the strength
		// arc can tell the early taper from the final days.
		const taperIdx = phases.slice(0, w).filter((p) => p === 'taper').length;
		// The first week is partial only when the plan starts after Monday: its
		// target is pro-rated, and it drops runs rather than shrinking them below a
		// real length, so a short week is one or two real runs, never a token jog.
		const isPartialFirstWeek = w === 0 && weekOneFactor < 1;
		// The model may hold or ease a single week (a coach-like microcycle). The
		// numbers stay deterministic: an intent only scales or holds the plan's own
		// curve, never sets a distance, and a taper or recovery week is left alone.
		const intent = input.weekShapes?.[w]?.volumeIntent;
		// The model may lean the week's strength and mobility in the same bounded
		// way. Each only nudges the engine's own plan for that modality: strength
		// moves its sets by one notch and mobility its frequency by one session, and
		// neither touches a running distance or the week's structure.
		const strengthIntent = input.weekShapes?.[w]?.strengthIntent;
		const mobilityIntent = input.weekShapes?.[w]?.mobilityIntent;
		const shaped = phase !== 'taper' && !isRecovery;
		let volume = volumes[w]!;
		if (shaped && intent === 'ease') volume = volume * 0.9;
		else if (shaped && intent === 'hold') {
			volume = Math.min(volumes[w - 1] ?? volume, volume);
		}
		// On a catch-up ramp the bridge trend keeps climbing through an eased or
		// held week, so without this the week after one can jump back past the
		// catch-up ceiling. Hold each delivered catch-up week to that ceiling, over
		// the week before and over the week two before, measured on the delivered
		// volumes, so an ease or hold is kept and its rebound stays inside the
		// ceiling. Week one is a pro-rated delivery week, deliberately short and
		// exempt from the ceiling, so the windows that reach back to it are skipped
		// (as everywhere else), or a mid-week start would drag the whole ramp down.
		// A gentle plan keeps its own build-then-lighter shape, so this only
		// touches a catch-up.
		if (shaped && catchUp && w >= 2) {
			const prev = deliveredVolume[w - 1];
			if (prev !== undefined) volume = Math.min(volume, prev * (1 + CATCHUP_STEP_CEILING));
			if (w >= 3) {
				const prev2 = deliveredVolume[w - 2];
				if (prev2 !== undefined) {
					volume = Math.min(volume, prev2 * Math.pow(1 + CATCHUP_STEP_CEILING, 2));
				}
			}
		}
		if (isRecovery) {
			// The easy weeks that follow the race come down from the peak the
			// build actually reached, not the internal curve. When the prescribed
			// weeks run lighter than the curve, the curve peak would make a
			// recovery week heavier than any real week. The first is the lightest
			// and none is heavier than the plan's own best week.
			const buildPeak = Math.max(
				5,
				...weeks
					.filter(
						(wk) => wk.phase === 'base' || wk.phase === 'build' || wk.phase === 'peak',
					)
					.map((wk) => wk.targetVolumeKm),
			);
			const recoveryIdx = phases.slice(0, w).filter((p) => p === 'recovery').length;
			volume = clamp(round1(buildPeak * (0.3 + 0.15 * recoveryIdx)), 5, buildPeak);
		}
		if (phase === 'taper') {
			// The taper comes down from the peak the build actually reached, not the
			// internal curve: a build that spends days on strength cannot express its
			// whole curve in sessions, and a first taper week with one fewer
			// strength day then builds more running than any build week did. The
			// same fraction, applied to the built peak, keeps the taper a real step
			// down (the same correction the recovery weeks apply).
			const builtPeak = Math.max(
				5,
				...weeks
					.filter((wk) => wk.phase === 'base' || wk.phase === 'build' || wk.phase === 'peak')
					.map((wk) => wk.targetVolumeKm),
			);
			volume = round1(builtPeak * taperFraction(taperStep, taperIdx));
			// The race week is half race recovery. Hold it at the first recovery
			// week's scale, so the tail is a real recovery block and not the taper
			// volume relabelled (research/wave-11/race-recovery.md).
			if (isRaceWeek) volume = Math.min(volume, round1(builtPeak * 0.3));
		}
		// The race week is half race recovery: with the long run gone from its
		// tail, its easy runs alone must not deliver more than the week before it.
		// Cap the volume at the previous taper week's delivered distance, a margin
		// under it so per-run rounding cannot round the race week back over it, so
		// the taper still comes down into the race.
		if (isRaceWeek) {
			const prevWeek = weeks[weeks.length - 1]?.targetVolumeKm;
			if (prevWeek !== undefined) volume = Math.min(volume, prevWeek - 0.5);
		}
		volume = clamp(round1(volume), weekFloor, 160);
		deliveredVolume[w] = volume;
		// Each week is seven days from the start day: week one runs from the chosen
		// start date, and every later week follows it, so the stored dates roll with
		// the start day rather than snapping to a Monday.
		const weekStart = addDays(input.startDate, w * 7);
		const weekEnd = addDays(weekStart, 6);
		// The strength phase arc (research/wave-7/17a): the full count in base, a
		// maintenance dose through a race build and peak (at most two sessions,
		// with the sets cut below), one short session in the first taper week and
		// none in the final days before the race. A single-week taper is all final
		// days, so it carries none. A profile with no taper has no race build to
		// maintain through, so it keeps its full count; post-race recovery weeks
		// carry none, as before.
		// A declared week keeps the runner's own strength days through base, build
		// and peak: the two-a-week cap in a tapered build is the engine's own
		// inference, which a template replaces, so the marked count is honoured
		// exactly. The taper and post-race recovery still unload, since removing
		// work is what those phases do.
		const strengthArc = template
			? phase === 'base' || phase === 'build' || phase === 'peak'
				? strengthCount
				: taperWeeks > 1 && taperIdx === 0
					? Math.min(1, strengthCount)
					: 0
			: phase === 'base'
				? strengthCount
				: phase === 'build' || phase === 'peak'
					? taperWeeks > 0
						? Math.min(strengthCount, 2)
						: strengthCount
					: taperWeeks > 1 && taperIdx === 0
						? 1
						: 0;
		let strengthLeft = strengthArc;

		// A profile with no hard session types (general fitness) never gets a
		// quality day. Every other profile keeps a constant number of quality slots
		// across the whole plan, so the week's run days never change shape: in base
		// and taper one slot runs hard (the rest stay easy), and the first week eases
		// in with every slot easy. A constant shape means the week's volume follows
		// the plan curve instead of jumping the week quality starts.
		const hasQuality = input.profile.sessionTypes.some((t) =>
			['tempo', 'interval', 'hills', 'race-pace', 'threshold', 'strides', 'fartlek'].includes(t),
		);
		// Beginners get at most one hard session a week, everyone else up to two:
		// the research ceiling for 5K and 10K and for intermediate runners
		// (research/wave-6, section 1 and the constants list). A week too light to
		// carry a hard session (QUALITY_MIN_VOLUME_KM) gets none: at low volume the
		// quality day would be most of what the runner sees, so a genuinely short
		// week is easy running, and a beginner meets quality once the easy base has
		// grown.
		const experience = input.baseline.experience ?? 'beginner';
		// A race week keeps its single sharpener even when the taper has taken its
		// volume under the floor: the week is short by design and the tune-up is
		// the point, the same reason the taper is left out of the "easy only week"
		// rule below. Without this an eased build can nudge the week under the
		// floor, drop the sharpener and hand its volume to easy running instead.
		const qualityCap =
			hasQuality && (volume >= QUALITY_MIN_VOLUME_KM || isRaceWeek)
				? experience === 'beginner'
					? 1
					: 2
				: 0;
		// A genuinely short week (fewer than two real runs fit in it) is easy
		// running: a quality session or a long run would be most of the week on its
		// own, so neither is worth prescribing. The taper keeps its intensity, so it
		// is left out of this.
		const easyOnlyWeek = !isRecovery && phase !== 'taper' && volume < minRealRunKm(volume) * 2;
		// An ease-in plan holds the long run out of the first week, so the runner
		// opens with easy running and the first long run lands in week two. Every
		// other week keeps the long run, and a recovery week never has one.
		const easeInWeekOne = w === 0 && (input.baseline.buildPreference ?? 'steady') === 'ease-in';
		// The week's long-run day. With a template it is the runner's chosen day,
		// held in place unless they asked the long run to move; without one it is
		// the walking anchor (see advanceLongWalk above), which is the engine's own
		// inference and is left off for a declared week.
		const longDay =
			template && !rotateLongRun && templateLongDay !== undefined
				? templateLongDay
				: longWalkDay;
		if (rotateLongRun) advanceLongWalk();
		const rest = days.filter((d) => d !== longDay);
		// A template with no long day asks for no long run.
		const templateHasLong = !template || templateLongDay !== undefined;
		const hasLongRun =
			templateHasLong && !isRecovery && !easeInWeekOne && !(isRaceWeek && afterRace(longDay));
		// The day after the long run is kept off the hard work (research/wave-6,
		// sections 2 and 3: the day after a long run is rest, easy or cross-training,
		// not a hard session). The recovery day is the engine's own convention after
		// a weekend long run; a template declares its own rest days, so the engine
		// does not add one there.
		const afterLongDay = (longDay + 1) % 7;
		const recoveryDay =
			!template && hasLongRun && longDay === 6 && days.includes(0) ? 0 : undefined;
		// The long run is its own arc: the goal-aware target the plan worked out for
		// this week, held inside a sane share of the week so a light week is never
		// one long run and little else. A recovery week carries no long run. An eased
		// week dips it too, the way a deload does, so easing a week lowers what it
		// prescribes rather than leaving the long run at the plan's full arc.
		const longEase = shaped && intent === 'ease' ? 0.9 : 1;
		// A short first week may hold a long run under the usual floor, since half
		// of a genuinely short week can be under the standard minimum length. Every
		// other week keeps the floor, which is lower at low volume so a short week
		// can still carry a real long run.
		const longMinKm = isPartialFirstWeek ? 0 : minLongRunKm(volume);
		// A low-volume week fits only a run or two, so the long run takes the rest
		// of the week up to its share ceiling, rather than leaving the week short of
		// its own target because a single easy run may not reach it. One real run's
		// worth is always left for the easy day, so the week still holds two runs.
		const lowFill =
			volume < LOW_VOLUME_KM && !isPartialFirstWeek
				? Math.max(0, volume - minRealRunKm(volume))
				: 0;
		let longKm = hasLongRun
			? round1(
					clamp(
						Math.min(
							Math.max(longTargets[w]! * longEase, lowFill),
							volume * longRunShareCeiling(volume),
						),
						longMinKm,
						38,
					),
				)
			: 0;

		// The week's days. With a template the roles are honoured: quality is chosen
		// among the declared run days, strength lands on the declared strength days,
		// and rest stays rest. Without one the engine places the hard sessions, the
		// strength days and the easy runs itself, exactly as it always has.
		let qualityDays: number[];
		let easyDays: number[];
		let strengthDays: number[];
		if (template) {
			// Quality is chosen among the template's run days, spaced as far apart as
			// the days allow. The template fixes the run days, not which one is hard.
			const runPool = (templateRunDays.length ? templateRunDays : days).filter(
				(d) => d !== longDay,
			);
			const hardPool = runPool.filter((d) => !afterRace(d));
			const qualitySlots = Math.min(qualityCap, hardCapacity(hardPool.length));
			const hardCount =
				isRecovery || w === 0 || easyOnlyWeek
					? 0
					: phase === 'base' || phase === 'taper'
						? Math.min(1, qualitySlots)
						: Math.min(2, qualitySlots);
			const slotDays = pickHardDays(hardPool, qualitySlots, longDay);
			qualityDays = slotDays.slice(0, hardCount);
			const softDays = slotDays.filter((d) => !qualityDays.includes(d));
			const easyRunDays = runPool.filter((d) => !slotDays.includes(d));
			easyDays = [
				...softDays,
				...(easeInWeekOne && templateHasLong ? [longDay] : []),
				...easyRunDays,
			];
			// Strength lands on the declared strength days, reduced by the phase arc
			// (a maintenance phase keeps fewer, the taper keeps one, recovery none).
			// The runner's marked days are honoured exactly in base, build and peak:
			// no run-sharing heuristic trims one here, so the count they chose is the
			// count they get. The long run's share of the week is bounded by the
			// clamp above instead.
			const wantStrength = isRecovery
				? 0
				: Math.min(strengthLeft, templateStrengthDays.length);
			strengthDays = templateStrengthDays.slice(0, wantStrength);
		} else {
			// Hard sessions are chosen from the non-long-run days, keeping two easy
			// days between them and staying off the recovery day and the day after the
			// long run.
			const hardPool = rest.filter(
				(d) => d !== recoveryDay && d !== afterLongDay && !afterRace(d),
			);
			const qualitySlots = Math.min(qualityCap, hardCapacity(hardPool.length));
			const hardCount =
				isRecovery || w === 0 || easyOnlyWeek
					? 0
					: phase === 'base' || phase === 'taper'
						? Math.min(1, qualitySlots)
						: Math.min(2, qualitySlots);
			const slotDays = pickHardDays(hardPool, qualitySlots, longDay);
			qualityDays = slotDays.slice(0, hardCount);
			const softDays = slotDays.filter((d) => !qualityDays.includes(d));
			// A recovery week carries no long run, so the long-run day is not reserved:
			// it can take an easy run, so the easy runs cover the whole week rather than
			// leaving that day empty. An ease-in first week has no long run either, but
			// its long-run day is reserved for the easy run that replaces it, so
			// strength never takes that day and then shares it with a run. Otherwise the
			// long run, the quality slots and the recovery day are reserved for running,
			// so strength never takes them.
			const reservedRunDays = hasLongRun
				? [longDay, ...slotDays, ...(recoveryDay !== undefined ? [recoveryDay] : [])]
				: easeInWeekOne
					? [longDay, ...slotDays]
					: [...slotDays];
			const usedForRun = new Set(reservedRunDays);
			const runFree = days.filter((d) => !usedForRun.has(d));

			// Strength gets its own days, never sharing with a run, and takes them
			// before the remaining days become easy runs. A week with a long run still
			// needs an easy run to hold the other half of it: when the quality slots
			// are the only other runs, the long run would be well over half of what the
			// runner sees, so a strength day yields to an easy run instead.
			const wantStrength = isRecovery ? 0 : Math.min(strengthLeft, runFree.length);
			strengthDays = runFree.slice(0, wantStrength);
			// The run-free days beyond the runner's strength habit stay easy runs, in
			// every phase, and the days that carry strength in the fullest week (the
			// first run-free days) go quiet when a phase asks for fewer sessions: a
			// maintenance phase leaves the dropped strength day a rest day, and the
			// taper removes work rather than moving it to more running. This keeps the
			// week's running days the same from the first week to the last
			// (research/wave-7/17a).
			const habitDays = isRecovery ? wantStrength : Math.min(strengthCount, runFree.length);
			easyDays = [
				...softDays,
				...(recoveryDay !== undefined ? [recoveryDay] : []),
				...(easeInWeekOne ? [longDay] : []),
				...runFree.slice(habitDays),
			];
			const nonLongRuns =
				qualityDays.length +
				softDays.length +
				(recoveryDay !== undefined ? 1 : 0) +
				(runFree.length - habitDays);
			// A week with a long run needs another run to hold the long run's half of
			// what the runner sees. A quiet day, one the strength habit covers but this
			// phase leaves unfilled, takes the easy run at the place the habit's last
			// strength day would sit, so the phase keeps its own strength session and
			// the week's running days hold their shape. With no quiet day, a strength
			// day yields to an easy run instead, as before. Both paths read the same
			// allocation the arc produced, so they agree in every phase.
			if (longKm > 0 && nonLongRuns <= 1) {
				const quiet = runFree.slice(wantStrength, habitDays);
				if (quiet.length) {
					easyDays = [
						...softDays,
						...(recoveryDay !== undefined ? [recoveryDay] : []),
						...quiet.slice(-1),
						...runFree.slice(habitDays),
					];
				} else if (strengthDays.length >= 1 && (hasQuality || strengthDays.length >= 2)) {
					strengthDays = strengthDays.slice(0, -1);
					easyDays = [
						...softDays,
						...(recoveryDay !== undefined ? [recoveryDay] : []),
						...runFree.slice(strengthDays.length),
					];
				}
			}
		}
		// No hard strength on the days after the race either; they are recovery
		// days even in the rare short plan whose race lands outside a taper week.
		if (isRaceWeek) strengthDays = strengthDays.filter((d) => !afterRace(d));
		strengthLeft -= strengthDays.length;

		// The declared week's spacing, checked rather than rearranged. The engine
		// keeps the runner's shape and adds one plain note when it puts hard work
		// where the research flags.
		if (template) {
			const beforeLong = (longDay + 6) % 7;
			const afterLong = (longDay + 1) % 7;
			const hardDays = [...qualityDays];
			// A quality session the day before the long run (research/wave-6, section
			// 3; research/wave-13, section 1): most systems avoid it because the long
			// run is already the heaviest session, though Higdon stacks it on purpose.
			if (hasLongRun && hardDays.includes(beforeLong)) {
				templateNotes.add(
					'A hard session sits the day before your long run. Most plans keep that day easy, since the long run is already the heaviest session. Move one if you would rather space them out.',
				);
			}
			// Two hard sessions back to back (research/wave-6, section 1: Daniels asks
			// for two or three easy days between quality days). The long run is the
			// heaviest single session, so a hard day right after it counts too.
			const sortedHard = [...hardDays].sort((a, b) => a - b);
			const adjacent = sortedHard.some((d, i) => i > 0 && d - sortedHard[i - 1]! === 1);
			if (adjacent || (hasLongRun && hardDays.includes(afterLong))) {
				templateNotes.add(
					'Two hard sessions land on back-to-back days. Hard work usually wants two or three easy days between sessions. Swap one for an easy run if it feels like too much.',
				);
			}
			// Runs on consecutive days. A hard run followed by an easy run is the
			// intended hard-easy alternation, and two easy runs back to back are not
			// shown to be harmful (research/wave-13, section 2; research/wave-6,
			// section 4), so this is a plain heads-up, not a fault: the day after the
			// long run is the one to keep short and easy.
			const runDaysThisWeek = [
				...new Set([...qualityDays, ...easyDays, ...(hasLongRun ? [longDay] : [])]),
			].sort((a, b) => a - b);
			if (runDaysThisWeek.some((d, i) => i > 0 && d - runDaysThisWeek[i - 1]! === 1)) {
				templateNotes.add(
					'Your week has runs on back-to-back days. That is fine when the second one is easy, and we keep the day after your long run short. Mark a day rest if you would rather recover.',
				);
			}
		}

		// In the race week the runner's tail days become easy runs, so the first
		// week back is easy running rather than idle, and the run-free days are
		// left out. This is added before the light-week cap below, so the cap can
		// still drop a day rather than shrink one into a token jog.
		if (isRaceWeek) {
			for (const d of days) {
				if (!afterRace(d) || inNoRunWindow(w, d)) continue;
				if (!easyDays.includes(d)) easyDays.push(d);
			}
		}

		// A week too light to give every planned run a real length drops an easy day
		// rather than shrinking a run into a token jog, which the hard plan
		// invariant forbids. This is what lets a genuinely short week (the pro-rated
		// first week of a mid-week start, or a very light plan) open with one or two
		// real runs. When fewer than two real runs fit, the week becomes a single
		// short easy run of its own volume, so no session is most of a week that is
		// barely a week and nothing collapses into a token jog.
		let skipLongRun = easyOnlyWeek;
		if (easyOnlyWeek) {
			easyDays = [longDay];
			longKm = 0;
		} else {
			// A week too light to give every planned run a real length drops a day
			// rather than shrinking one into a token jog. A recovery week is held to
			// the same rule, so an easy post-race week with many available days fits
			// its light target instead of sitting above the peak on a floor per day.
			const maxRuns = Math.max(1, Math.floor(volume / minRealRunKm(volume)));
			const plannedRuns = (longKm > 0 ? 1 : 0) + qualityDays.length + easyDays.length;
			if (plannedRuns > maxRuns) {
				const keepEasy = Math.max(0, maxRuns - (longKm > 0 ? 1 : 0) - qualityDays.length);
				easyDays = easyDays.slice(0, keepEasy);
			}
			if (qualityDays.length === 0 && easyDays.length === 0) {
				easyDays = [longDay];
				skipLongRun = true;
				longKm = 0;
			}
		}

		// The days after the race are race recovery, scaled by race distance. The
		// first days carry no run at all (rest, mobility or upper-body strength),
		// and the quality and long-run days in the race week's tail become easy
		// runs, the same way a recovery week drops to easy running. The run-free
		// window is applied in every week, because a race on a week's last day
		// reaches into the first recovery week (research/wave-11/race-recovery.md).
		if (raceAbsoluteDay !== undefined) {
			easyDays = easyDays.filter((d) => !inNoRunWindow(w, d));
		}

		const load = sportLoad(input);
		const qualityShare = SESSION_SHAPE[input.profile.slug]?.quality ?? SESSION_SHAPE.default!.quality;
		// One quality day's whole distance, held under the long run so the long run
		// is always the longest run and a light week is not one giant quality day.
		// Never below the shortest real run either, so a light week does not turn
		// its one hard session into a token jog (the plan invariant forbids those).
		const qualityRaw = clamp(volume * qualityShare, minRealRunKm(volume), 16);
		// A week with a long run holds its quality day under it. A race week whose
		// long run falls after the race has none, so there the quality day is held
		// to its own size instead of collapsing against a missing long run.
		const qualityDayKm = round1(
			longKm > 0 ? Math.min(qualityRaw, longKm * 0.85) : qualityRaw,
		);
		// A very heavy sport week takes a slice off the quality work. The long run
		// is left whole, since endurance is the point.
		const qualityKm = round1(load.veryHeavy ? qualityDayKm * 0.85 : qualityDayKm);
		const qualityWhy = load.veryHeavy
			? `Shortened by about 15 percent. In the last week you logged ${load.describe}, and the long run stays whole.`
			: undefined;
		// At higher volume a midweek medium-long run spreads the aerobic work so no
		// single day carries the week. Pfitzinger and Douglas pair it with the long
		// run once weekly volume is high enough that the week should not be one big
		// day and easy leftovers (research/wave-6, sections 4 and 5, item 6; the
		// threshold is MEDIUM_LONG_MIN_VOLUME_KM); below that the week stays one long
		// run plus easy days, and the day after the long run is kept light.
		const mediumLongCandidates = easyDays.filter(
			(d) =>
				d !== recoveryDay &&
				d !== afterLongDay &&
				d !== longDay - 1 &&
				d !== longDay &&
				!afterRace(d),
		);
		const mediumLongDay =
			hasLongRun && volume >= MEDIUM_LONG_MIN_VOLUME_KM && mediumLongCandidates.length
				? mediumLongCandidates[mediumLongCandidates.length - 1]
				: undefined;
		const mediumLongKm =
			mediumLongDay !== undefined
				? round1(clamp(volume * MEDIUM_LONG_SHARE, 8, Math.min(longKm - 0.5, 24)))
				: 0;
		// A week with no long run (a recovery week, or an ease-in first week) lets
		// its easy runs take the whole week. Otherwise an easy run may reach just
		// under the long run, so a week with few other runs (a short week, or a
		// cross-heavy one) can still hold the long run to half of what the runner
		// sees. The long run stays the longest. A short first week with no long run
		// lets its single easy run take the whole (small) week, so the run is real
		// rather than a token jog.
		const easyCap = !hasLongRun || skipLongRun ? Math.max(1, round1(volume)) : Math.max(1, round1(longKm - 0.1));
		const otherEasyDays = easyDays.filter((d) => d !== mediumLongDay);
		// The day after the long run, when a declared week runs there, carries a
		// short recovery run, clearly below the long run and the plain easy runs
		// (research/wave-6, section 2; research/wave-13, section 1). A legacy plan
		// keeps its own recovery day and even split, so nothing changes for it.
		const afterLongEasyDay =
			template && hasLongRun && otherEasyDays.includes(afterLongDay) ? afterLongDay : undefined;
		// Quality bookends scale with the session, and the reps fill what is left.
		const { wu: qWu, cd: qCd } = qualityWarmupCooldown(qualityKm);
		const qualityWorkKm = Math.max(0.6, round1(qualityKm - qWu - qCd));

		const sessions: PlannedSession[] = [];

		// long run
		if (hasLongRun && !skipLongRun) {
			// The long run carries a character rather than always being plain easy
			// (research/wave-15, section 7.1): unstructured, a progression through
			// the back half, or goal-pace blocks inside an easy run. Its distance is
			// untouched, so the week's shape is the same.
			const longCharacter = longRunCharacterFor({
				phase,
				weekInPhase: weekInPhase[w]!,
				raceRehearsalWeek: phase === 'taper' && taperIdx === 0 && taperWeeks > 1,
			});
			sessions.push({
				day: longDay,
				slot: 'AM',
				modality: 'running',
				type: 'long',
				title: TITLE.long,
				purpose: PURPOSE.long,
				prescription: {
					summary:
						longCharacter === 'progressive'
							? 'Long run that builds the pace through the back half.'
							: longCharacter === 'race-pace'
								? 'Easy long run with goal-pace blocks inside.'
								: 'Long run, easy and even.',
					targetDistanceKm: longKm,
					targetPaceSecPerKm: paces ? paces.easy : undefined,
					targetZone:
						longCharacter === 'race-pace'
							? 'Z2 with Z4 blocks'
							: longCharacter === 'progressive'
								? 'Z2–Z3'
								: 'Z2',
					targetRpe: [4, 5],
					workout: longRunWorkout(longCharacter, longKm, goalPace, paces, runRotation(longDay)),
					variety: {
						family: 'long',
						character: longCharacter,
						phase,
						terrain: input.baseline.terrain,
					},
				},
				durationMin: estDuration(longKm, paces ? paces.easy[1] : easyPace + 15),
			});
		}

		// quality sessions
		qualityDays.forEach((day, qi) => {
			const shaped = input.weekShapes?.[w]?.qualityKind;
			// The family for this slot: the model's shaped kind when the profile
			// allows it, else the phase's own rotation (research/wave-15, section 7.1).
			let family: RunFamily =
				shaped && input.profile.sessionTypes.includes(shaped)
					? familyForArchetype(shaped)
					: qualityFamilyFor({
							phase,
							slot: qi,
							weekInPhase: weekInPhase[w]!,
							allowed: qualityFamilies,
							timeTrialWeek: w === timeTrialWeekIndex && qi === 0,
						});

			// A gentle nudge from the runner's own feedback: if the family the engine
			// landed on is one they rated down, and one they rated up is allowed here,
			// prefer the liked kind. The model's choice, when it made one, stands.
			if (!shaped && input.baseline.dislikedTypes?.includes(qualityArchetype(family))) {
				const liked = (['tempo', 'hills', 'interval', 'race-pace'] as const).find(
					(k) => input.profile.sessionTypes.includes(k) && input.baseline.likedTypes?.includes(k),
				);
				if (liked) family = familyForArchetype(liked);
			}

			// The family's own facts, recorded so the name can be derived at render
			// rather than stored (research/wave-15, section 7.2).
			const variety = (extra: Partial<RunVariety> = {}): RunVariety => ({
				family,
				phase,
				terrain: input.baseline.terrain,
				...extra,
			});

			if (family === 'race-pace') {
				const rpShape = RACE_PACE_SHAPE[input.profile.slug] ?? RACE_PACE_SHAPE['half-marathon']!;
				const maxReps = phase === 'peak' ? rpShape.peak : rpShape.build;
				const { reps, repM, recM } = sizeReps(
					qualityWorkKm,
					rpShape.distanceM,
					Math.min(800, rpShape.distanceM),
					maxReps,
				);
				const workout = racePaceWorkout(
					input.profile.slug,
					reps,
					repM,
					recM,
					qWu,
					qCd,
					goalPace,
					paces,
					runRotation(day),
				);
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'race-pace',
					title: TITLE['race-pace'],
					purpose: PURPOSE['race-pace'],
					prescription: {
						summary: 'Goal-pace reps at your target pace.',
						targetDistanceKm: total,
						targetPaceSecPerKm: [goalPace * 0.99, goalPace * 1.01],
						targetRpe: [7, 8],
						notes: 'Even splits at goal pace. Rehearsal for race day.',
						workout,
						variety: variety({ reps, repM }),
						why: qualityWhy,
					},
					durationMin: Math.round((total * goalPace) / 60),
				});
			} else if (family === 'interval' || family === 'reps') {
				// Threshold intervals are the longer, controlled rep; the short VO2
				// rep is faster and shorter. Both are named by structure, never by the
				// physiological word "threshold".
				const isVo2 = family === 'reps';
				const { reps, repM, recM } = isVo2
					? sizeReps(qualityWorkKm, 400, 400, 12)
					: sizeReps(qualityWorkKm, 1000, 400, 12);
				const workout = isVo2
					? intervalWorkout(reps, repM, recM, qWu, qCd, paces, runRotation(day))
					: thresholdIntervalWorkout(reps, repM, recM, qWu, qCd, paces, runRotation(day));
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'interval',
					title: TITLE.interval,
					purpose: PURPOSE.interval,
					prescription: {
						summary: isVo2
							? 'Short, fast reps at interval pace, with easy recovery between.'
							: 'Steady reps at a comfortably hard pace, with easy recovery between.',
						targetDistanceKm: total,
						targetPaceSecPerKm: isVo2
							? paces
								? [paces.interval * 0.98, paces.interval * 1.02]
								: undefined
							: paces
								? [paces.threshold * 0.99, paces.threshold * 1.03]
								: undefined,
						targetRpe: isVo2 ? [8, 9] : [7, 8],
						notes: 'Even reps; stop the set if form breaks down.',
						workout,
						variety: variety({ reps, repM }),
						why: qualityWhy,
					},
					durationMin:
						estDuration(
							total,
							isVo2
								? paces
									? paces.interval
									: easyPace - 60
								: paces
									? paces.threshold
									: easyPace - 30,
						) + 10,
				});
			} else if (family === 'hills') {
				const { reps, repM, recM } = sizeReps(qualityWorkKm, 400, 400, 16);
				const workout = hillsWorkout(reps, repM, recM, qWu, qCd, paces, runRotation(day));
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'hills',
					title: TITLE.hills,
					purpose: PURPOSE.hills,
					prescription: {
						summary: 'Hill reps at hard effort, jog or walk down to recover.',
						targetDistanceKm: total,
						targetRpe: [8, 9],
						notes: 'Power up with short, quick steps. Relax on the way down.',
						workout,
						variety: variety({ reps, repM }),
						why: qualityWhy,
					},
					durationMin: estDuration(total, paces ? paces.interval : easyPace - 60) + 10,
				});
			} else if (family === 'cruise') {
				const { workout, reps, repSec } = cruiseWorkout(
					qualityWorkKm,
					qWu,
					qCd,
					paces,
					runRotation(day),
				);
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'tempo',
					title: TITLE.tempo,
					purpose: PURPOSE.tempo,
					prescription: {
						summary: 'Tempo work in reps, with short recoveries between.',
						targetDistanceKm: total,
						targetPaceSecPerKm: paces
							? [paces.threshold * 0.99, paces.threshold * 1.03]
							: undefined,
						targetZone: 'Z3–Z4',
						targetRpe: [6, 7],
						workout,
						variety: variety({ reps, repSec }),
						why: qualityWhy,
					},
					durationMin: estDuration(total, paces ? paces.threshold : easyPace - 30),
				});
			} else if (family === 'fartlek') {
				const { workout, reps, repSec } = fartlekWorkout(
					qualityWorkKm,
					qWu,
					qCd,
					paces,
					runRotation(day),
				);
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'fartlek',
					title: TITLE.fartlek,
					purpose: PURPOSE.fartlek,
					prescription: {
						summary: 'Surges by feel, with an easy float between.',
						targetDistanceKm: total,
						targetRpe: [7, 8],
						notes: 'A surge is a hard push by feel; the float is easy, never a stop.',
						workout,
						variety: variety({ reps, repSec }),
						why: qualityWhy,
					},
					durationMin: estDuration(total, paces ? paces.interval : easyPace - 60) + 10,
				});
			} else if (family === 'time-trial') {
				const { workout, ttKm } = timeTrialWorkout(
					qualityWorkKm,
					qWu,
					qCd,
					goalPace,
					paces,
					runRotation(day),
				);
				const total = workout.totalDistanceKm ?? qualityKm;
				const ttM = Math.round(ttKm * 1000);
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'interval',
					title: 'Time trial',
					purpose: PURPOSE.interval,
					prescription: {
						summary: `A solo ${timeTrialLabel(ttM)} benchmark effort.`,
						targetDistanceKm: total,
						targetPaceSecPerKm: [goalPace * 0.97, goalPace * 1.03],
						targetZone: 'Race effort',
						targetRpe: [8, 9],
						notes: 'Even pacing. Start controlled, hold on, finish strong.',
						workout,
						variety: variety({ repM: ttM }),
						why: qualityWhy,
					},
					durationMin: estDuration(total, goalPace) + 10,
				});
			} else {
				// Continuous tempo: one sustained sub-threshold block.
				const workout = tempoWorkout(qualityWorkKm, qWu, qCd, paces, runRotation(day));
				const total = workout.totalDistanceKm ?? qualityKm;
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'tempo',
					title: TITLE.tempo,
					purpose: PURPOSE.tempo,
					prescription: {
						summary: 'Continuous work at threshold pace.',
						targetDistanceKm: total,
						targetPaceSecPerKm: paces
							? [paces.threshold * 0.99, paces.threshold * 1.03]
							: undefined,
						targetZone: 'Z3–Z4',
						targetRpe: [6, 7],
						workout,
						variety: variety({ repM: Math.round(qualityWorkKm * 1000) }),
						why: qualityWhy,
					},
					durationMin: estDuration(total, paces ? paces.threshold : easyPace - 30),
				});
			}
		});

		// Easy runs take what is left, never a token jog: the shortest is a real
		// recovery run of about MIN_EASY_KM, and the day after the long run is one
		// of these (research/wave-6, section 2). Sizing from the quality work that
		// was actually built, not its target, keeps the long run at or under its
		// share of the week the runner sees. A low-volume week takes the shorter
		// floor, so its opening easy runs stay real at one to two km each.
		const qualitySum = round1(
			sessions
				.filter((s) => s.modality === 'running' && s.type !== 'long')
				.reduce((sum, s) => sum + (s.prescription.targetDistanceKm ?? 0), 0),
		);
		const leftover = Math.max(0, round1(volume - longKm - qualitySum - mediumLongKm));
		const easyFloor = Math.min(volume < LOW_VOLUME_KM ? MIN_LOW_RUN_KM : MIN_EASY_KM, easyCap);
		// The recovery day takes a short share, clearly below the long run and the
		// plain easy runs; the rest spreads over the plain easy days. The day after
		// the long run stays short even when it is the only easy day, so the runner
		// never gets a big run the day after the long one; the week then delivers
		// what the shape allows rather than swelling that run. Without a declared
		// week the split is the older even one.
		const plainEasyDays =
			afterLongEasyDay !== undefined
				? otherEasyDays.filter((d) => d !== afterLongEasyDay)
				: otherEasyDays;
		const recoveryKm =
			afterLongEasyDay !== undefined
				? round1(clamp(Math.min(volume * 0.15, 8, easyCap), easyFloor, easyCap))
				: 0;
		const easyPer =
			plainEasyDays.length && leftover - recoveryKm > 0
				? round1(clamp((leftover - recoveryKm) / plainEasyDays.length, easyFloor, easyCap))
				: 0;

		// easy runs: the midweek medium-long run at higher volume, the short recovery
		// run the day after the long run, and the rest as plain easy runs.
		// A couple of them carry strides: short, relaxed accelerations, one or two
		// sets a week, which sharpen the legs with no real cost (research/wave-15,
		// section 7.1). The count is held so the week never gets more than two.
		let easyStridesGiven = 0;
		easyDays.forEach((day) => {
			if (day === mediumLongDay && mediumLongKm > 0) {
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'easy',
					title: MEDIUM_LONG_TITLE,
					purpose: PURPOSE.long,
					prescription: {
						summary: 'A longer midweek easy run, steady and comfortable.',
						targetDistanceKm: mediumLongKm,
						targetPaceSecPerKm: paces ? paces.easy : undefined,
						targetZone: 'Z2',
						targetRpe: [4, 5],
						workout: singleRunWorkout('easy', mediumLongKm, paces, runRotation(day)),
					},
					durationMin: estDuration(mediumLongKm, easyPace),
				});
				return;
			}
			if (afterLongEasyDay !== undefined && day === afterLongEasyDay && recoveryKm > 0) {
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'easy',
					title: TITLE.easy,
					purpose: PURPOSE.easy,
					prescription: {
						summary: 'Easy recovery run, short and very easy.',
						targetDistanceKm: recoveryKm,
						targetPaceSecPerKm: paces ? paces.easy : undefined,
						targetZone: 'Z2',
						targetRpe: [3, 4],
						notes:
							'The day after your long run. Keep it short and easy, or rest or cross-train for 30 to 60 minutes if you are sore.',
						workout: singleRunWorkout('easy', recoveryKm, paces, runRotation(day)),
					},
					durationMin: estDuration(recoveryKm, easyPace),
				});
				return;
			}
			if (easyPer > 0) {
				const afterLongRun = day === recoveryDay;
				// Strides land on the first two real easy runs of the week, six then
				// four reps of twenty seconds, so the structure is real, not a label.
				// Recovery is left out: not a recovery week, not the day after the
				// long run (the legacy recovery day or the declared one), and not a
				// day after a race, where the run is easy on purpose
				// (research/wave-15, section 7.1; research/wave-11).
				const recoveryish =
					phase === 'recovery' ||
					day === afterLongDay ||
					afterLongRun ||
					(afterLongEasyDay !== undefined && day === afterLongEasyDay) ||
					afterRace(day);
				const stridesHere = easyPer >= 3 && easyStridesGiven < 2 && !recoveryish;
				const strideReps = easyStridesGiven === 0 ? 6 : 4;
				const baseWorkout = singleRunWorkout('easy', easyPer, paces, runRotation(day));
				sessions.push({
					day,
					slot: 'AM',
					modality: 'running',
					type: 'easy',
					title: TITLE.easy,
					purpose: PURPOSE.easy,
					prescription: {
						summary: afterLongRun
							? 'Easy recovery run, short and very easy.'
							: stridesHere
								? 'Easy run, conversational, then a few relaxed strides.'
								: 'Easy run, conversational.',
						targetDistanceKm: easyPer,
						targetPaceSecPerKm: paces ? paces.easy : undefined,
						targetZone: 'Z2',
						targetRpe: [3, 4],
						notes: afterLongRun
							? 'The day after your long run. If you are sore, rest or cross-train easily for 30 to 60 minutes instead.'
							: stridesHere
								? `Finish with ${strideReps} strides: about twenty seconds fast and relaxed, then an easy jog back.`
								: undefined,
						workout: stridesHere ? withStrides(baseWorkout, strideReps, 20) : baseWorkout,
						variety: stridesHere
							? { family: 'easy', strides: true, phase, terrain: input.baseline.terrain }
							: undefined,
					},
					durationMin: estDuration(easyPer, easyPace) + (stridesHere ? 7 : 0),
				});
				if (stridesHere) easyStridesGiven++;
			}
		});

		// The run-free window after a race is recovery, not training: its days
		// carry recovery strength and mobility, never a run. The strength sits on
		// the last run-free days, so the strength or stretch day comes as the
		// window closes and the first easy runs are about to begin, which is the
		// owner's "the third day is strength or stretching" for a 5k or a 10k.
		// Nothing in the window is hard, and inside the no-lower-body window the
		// strength is upper body and core only (research/wave-11/race-recovery.md,
		// docs/decisions.md).
		if (raceAbsoluteDay !== undefined && raceNoRunDays > 0) {
			const windowDays = days.filter((d) => inNoRunWindow(w, d));
			if (windowDays.length) {
				const recoveryStrengthDays = new Set(
					windowDays.slice(-Math.min(strengthCount, windowDays.length)),
				);
				windowDays.forEach((d, i) => {
					if (!recoveryStrengthDays.has(d)) return;
					sessions.push(
						recoveryStrengthSession(d, 'AM', input, !inNoLowerBodyWindow(w, d), {
							week: w,
							index: i,
							seed: planSeed,
						}),
					);
				});
			}
		}

		// Strength on its own days, in the morning. Every session runs the
		// full-body lower spine with the day's lean, so the index and the count
		// go into the session, along with the week and phase position that seed
		// the rotation.
		strengthDays.forEach((day, i) => {
			// A declared week pins or assigns each strength day's focus, so the card
			// names the day ("Leg day", "Upper body lift"). Without one the engine's
			// own lean rotation applies, unchanged.
			const focusOverride = template
				? resolveStrengthFocus(template[day]?.focus, strengthFocusChoice, i, strengthDays.length)
				: undefined;
			const session = strengthSession(day, 'AM', phase, input, strengthIntent, i, strengthDays.length, {
				week: w,
				weekInPhase: weekInPhase[w]!,
				phaseWeeks: phaseLengths.get(phase) ?? 1,
				seed: planSeed,
				cursors: strengthCursors,
				recent: recentStrengthSessions.slice(-STRENGTH_RECENT_SESSIONS).flat(),
				focusOverride,
			});
			sessions.push(session);
			recentStrengthSessions.push(
				(session.prescription.blocks ?? []).flatMap((b) => (b.machine ? [b.machine] : [])),
			);
			if (recentStrengthSessions.length > STRENGTH_RECENT_SESSIONS) recentStrengthSessions.shift();
		});

		// Cross-training: when the user has it and the profile allows it, swap the
		// last easy run for a low-impact session, sparing the running legs.
		if (
			!crossDays.length &&
			input.baseline.crossTraining?.length &&
			input.profile.sessionTypes.includes('cross-train')
		) {
			const idx = [...sessions]
				.reverse()
				.findIndex((s) => s.type === 'easy' && s.title !== MEDIUM_LONG_TITLE);
			if (idx >= 0) {
				const realIdx = sessions.length - 1 - idx;
				const easy = sessions[realIdx]!;
				// Name the sport the runner actually picked, so the added session
				// reads as their workout rather than the bare type label.
				const title = activityLabel(input.baseline.crossTraining[0]!);
				sessions[realIdx] = {
					...easy,
					modality: 'recovery',
					type: 'cross-train',
					title,
					purpose: PURPOSE['cross-train'],
					prescription: {
						summary: 'Low-impact aerobic work: bike, pool or rower, easy and continuous.',
						intensity: 'easy',
						targetRpe: [3, 4],
						notes: `Use what you have (${input.baseline.crossTraining.join(', ')}). Keep it easy.`,
					},
				};
			}
		}

		// Mobility / stretching on a rest day, when the user asked for it there.
		// The sport itself, on its day, named.
		for (const { day: d, activity } of crossPairs) {
			const title = activityLabel(activity);
			sessions.push({
				day: d,
				slot: 'AM',
				modality: 'recovery',
				type: 'cross-train',
				title,
				purpose: PURPOSE['cross-train'],
				prescription: {
					summary: 'The sport you play, as part of the week.',
					intensity: 'steady',
					targetRpe: [4, 7],
					notes: `Play as you normally would. We keep the running off ${title} day so it does not stack.`,
				},
				durationMin: 45,
			});
		}

		// A declared week can put a cross-train day on any weekday. Name the
		// runner's own sport when they picked one, else keep it plain, and keep the
		// running off that day so nothing stacks. A day already carrying a named
		// sport from the schedule is left alone.
		if (template) {
			const namedCrossDays = new Set(crossPairs.map((p) => p.day));
			for (const d of templateCrossDays) {
				if (namedCrossDays.has(d)) continue;
				const title = input.baseline.crossTraining?.length
					? activityLabel(input.baseline.crossTraining[0]!)
					: 'Cross-training';
				sessions.push({
					day: d,
					slot: 'AM',
					modality: 'recovery',
					type: 'cross-train',
					title,
					purpose: PURPOSE['cross-train'],
					prescription: {
						summary: 'Low-impact aerobic work: bike, pool or rower, easy and continuous.',
						intensity: 'easy',
						targetRpe: [3, 4],
						notes: 'Keep it easy. We keep the running off this day so it does not stack.',
					},
					durationMin: 45,
				});
			}
		}

		// Mobility follows the flexibility gap. The gap sets how often and how much
		// (one short session for a small gap, a session every day for the biggest).
		// When the runner selected stretch parts in onboarding, the anchor rotates
		// across those parts so each anchors its own session across the week, the
		// roaming stretch covers the parts not anchored that day, and the session
		// runs longer when it covers a second part. With no selection the older
		// vote-driven focus anchors every session, so an existing plan does not
		// change. The dose rules and the routine data live in mobility-plan.ts.
		if (mobility && phase !== 'taper') {
			// The gap sets how often the runner stretches; the model may lean that
			// frequency by one session either way, kept inside the week.
			const perWeek = clamp(
				mobility.perWeek + (mobilityIntent === 'build' ? 1 : mobilityIntent === 'ease' ? -1 : 0),
				0,
				7,
			);
			// A favorite mobility workout weights the rotation rather than overriding
			// it: it takes every second session of the plan, and the composed
			// variants still cycle through the weeks it does not take. The weekly
			// counts below read the same plan-wide alternation the loop will.
			const favorite = favoriteWorkout(input, 'mobility');
			let favoriteCount = 0;
			if (favorite) {
				for (let i = 0; i < perWeek; i++) if ((mobilityEmitted + i) % 2 === 0) favoriteCount++;
			}
			const composedCount = perWeek - favoriteCount;
			// The week's dose ledger, in seconds per target muscle. The anchor holds
			// and the favorite are committed up front, because they run no matter
			// what, so every roaming pick projects the whole week and never plans
			// minutes on top of a muscle the week is already covering to the plateau.
			const dose = new Map<string, number>();
			const selected = selectedStretchParts(input.baseline);
			// The composed session builder for this week: the part-based one when the
			// runner selected parts, else the vote-driven focus one. Both commit
			// their anchor dose first and pick a roaming stretch against the ledger.
			// The set ramp for the week (17b): start at one set and build to two and
			// then three as the phase advances, capped so no target passes the weekly
			// plateau and no session runs past its own ceiling.
			const phaseRounds = plannedHoldRounds(phase);
			// Mobility pairs with a day that already has a session, easing onto an
			// easy or strength day first, so a rest day is the fallback. The day each
			// composed session lands on is worked out up front, so the long form can
			// follow the rest days rather than a fixed alternation (17b): a rest day
			// has room for the longer session, a post-run day stays short.
			const rank = (d: number) => {
				const types = sessions.filter((s) => s.day === d).map((s) => s.type);
				if (types.some((t) => t === 'easy')) return 0;
				if (types.some((t) => t === 'machine-circuit' || t === 'full-body-strength')) return 1;
				if (types.length) return 2;
				return 3;
			};
			const candidates = [2, 4, 1, 3, 0, 5, 6].sort((a, b) => rank(a) - rank(b));
			const isRestDay = (d: number) => rank(d) === 3;
			// The week's slots, in placement order: a favorite takes every second
			// slot of the plan, and the composed sessions take the rest. Working the
			// days out here lets the composed builder size a rest day for the long
			// form before the anchor dose is committed, and the placement loop below
			// consumes the same slots, so the two can never disagree.
			const slots: { day: number; favorite: boolean }[] = [];
			{
				let emitted = mobilityEmitted;
				let placed = 0;
				for (const d of candidates) {
					if (placed >= perWeek) break;
					slots.push({ day: d, favorite: Boolean(favorite && emitted % 2 === 0) });
					emitted++;
					placed++;
				}
			}
			const composedDays = slots.filter((s) => !s.favorite).map((s) => s.day);
			let buildSession: (day: number, slot: string, index: number) => PlannedSession;
			if (selected) {
				const order = orderStretchParts(selected, input.baseline);
				// The parts each composed session covers this week, in the plan-wide
				// rotation so coverage carries across weeks. A session covering more
				// parts runs longer; the rest day carries the longer form and a week
				// with few sessions spreads the selection across longer sessions (17b).
				const covers: StretchPart[][] = [];
				for (let k = 0; k < composedCount; k++) {
					const day = composedDays[k];
					covers.push(
						sessionCoverage(
							order,
							mobilityComposed + k,
							composedCount,
							day !== undefined && isRestDay(day),
						),
					);
				}
				// The week's per-target time at one round, from every anchor instance, so
				// the set ramp is capped by the weekly plateau before any session is
				// built. A part's two anchors share no target, so a part that anchors
				// every session splits its dose across two muscles (17b).
				const perTarget = new Map<string, number>();
				for (const covered of covers) holdSecondsByTarget(perTarget, partAnchorNames(covered));
				const weekRounds = roundsWithinBudget(perTarget.values(), phaseRounds);
				const sessionRounds = covers.map((covered) =>
					Math.min(weekRounds, roundsWithinSession(holdSecondsAtOneRound(covered), phaseRounds)),
				);
				// Every anchor hold is committed up front at its session's set count, so
				// a roam never lands on a muscle the week already fills, and the anchor's
				// dose is never trimmed to make room for the roam.
				for (let k = 0; k < composedCount; k++) {
					const rounds = sessionRounds[k]!;
					for (const name of partAnchorNames(covers[k]!)) {
						addHoldDose(dose, name, holdDurationSec(name) * rounds);
					}
				}
				let emit = 0;
				buildSession = (day, slot) => {
					const covered = covers[emit] ?? [];
					const rounds = sessionRounds[emit] ?? weekRounds;
					const anchor = covered[0]!;
					const blocked = partAnchorNames(covered);
					const picked = pickRoamingIndexFrom(blocked, dose, mobilityRotation, covered, rounds);
					const roaming = picked >= 0 ? ROAMING_ORDER[picked] : undefined;
					const routine = partSessionRoutine(anchor, covered, roaming, rounds);
					const roamHold = roaming ? routine.at(-1) : undefined;
					if (roamHold) addHoldDose(dose, roamHold.name, roamHold.durationSec * rounds);
					mobilityRotation = picked >= 0 ? picked + 1 : mobilityRotation + 1;
					mobilityComposed++;
					emit++;
					return composedPartMobilitySession(day, slot, covered, roaming, routine);
				};
			} else {
				const { primary, secondary } = mobilityAnchorFocuses(input.baseline);
				// The swap to the runner-up area runs only when at least three composed
				// sessions carry the anchor, so the stated focus keeps at least two of
				// them and a clear majority after one swaps.
				const swapToSecondary = perWeek >= 3 && composedCount >= 3;
				// The session's anchor pair: the focus's signature hold, then the second
				// hold rotated by the plan seed, the week and the session index. The swap
				// session anchors on the runner-up area. Precomputing every pair keeps the
				// ledger honest, so a roam never lands on top of a hold the week will run.
				const sessionFocus = (i: number): StretchFocus =>
					swapToSecondary && i === 0 ? secondary : primary;
				const sessionAnchors = (i: number): [string, string] =>
					anchorHolds(sessionFocus(i), planSeed, w, i);
				// The week's per-target time at one round, from every anchor instance, so
				// the set ramp is capped by the weekly plateau before any session is built.
				const perTarget = new Map<string, number>();
				for (let i = 0; i < composedCount; i++)
					holdSecondsByTarget(perTarget, sessionAnchors(i));
				const rounds = roundsWithinBudget(perTarget.values(), phaseRounds);
				for (let i = 0; i < composedCount; i++) {
					for (const hold of mobilitySessionRoutine(
						sessionFocus(i),
						undefined,
						sessionAnchors(i),
						rounds,
					).slice(2)) {
						addHoldDose(dose, hold.name, hold.durationSec * rounds);
					}
				}
				buildSession = (day, slot, i) => {
					const anchor = sessionFocus(i);
					const anchors = sessionAnchors(i);
					const picked = pickRoamingIndex(anchor, dose, mobilityRotation, anchors, rounds);
					const roaming = picked >= 0 ? ROAMING_ORDER[picked] : undefined;
					const routine = mobilitySessionRoutine(anchor, roaming, anchors, rounds);
					const roamHold = roaming ? routine.slice(2).at(-1) : undefined;
					if (roamHold) addHoldDose(dose, roamHold.name, roamHold.durationSec * rounds);
					// The cursor moves past the stretch this session took, skips
					// included, so no stretch roams twice before the order has cycled.
					mobilityRotation = picked >= 0 ? picked + 1 : mobilityRotation + 1;
					return composedMobilitySession(day, slot, anchor, roaming, routine);
				};
			}
			if (favorite) {
				for (const step of favorite.workout.blocks.flatMap((b) => b.steps)) {
					if (step.kind === 'cooldown') {
						// A hold step carries its rounds as `sets`, so the dose is the
						// step's length times those rounds, as before.
						addHoldDose(
							dose,
							step.label,
							(step.durationSec ?? 0) * (step.sets ?? 1) * favoriteCount,
						);
					}
				}
			}
			let composed = 0;
			for (const { day: d, favorite: isFavorite } of slots) {
				const slot = sessions.some((s) => s.day === d) ? 'PM' : 'AM';
				if (isFavorite) {
					sessions.push(mobilitySession(d, favorite!.id, slot));
				} else {
					sessions.push(buildSession(d, slot, composed));
					composed++;
				}
				mobilityEmitted++;
			}
		}

		// The goal race itself, on the target weekday of the week that holds it.
		// The race is a fixed calendar event, so it sits on that weekday even when
		// it is not one of the runner's usual training days, and any session that
		// would otherwise land on race day steps aside.
		if (
			raceWeekIndex !== undefined &&
			raceWeekIndex >= 0 &&
			raceDay !== undefined &&
			w === raceWeekIndex &&
			input.profile.sessionTypes.includes('race')
		) {
			const raceKm = RACE_DISTANCE_KM[input.profile.slug];
			if (raceKm) {
				for (let i = sessions.length - 1; i >= 0; i--) {
					if (sessions[i]!.day === raceDay) sessions.splice(i, 1);
				}
				sessions.push(raceSession(raceDay, raceKm, goalPace, paces, runRotation(raceDay)));
			}
		}

		// The long run is held to its share of the week, but the race can push a
		// training session off its day, leaving the long run most of a lighter
		// week. On that week the long run gives way to whatever runs are left, so
		// it is never more than the week's share ceiling of what the runner sees.
		// The ceiling is higher at low volume, where the long run legitimately
		// dominates a short week, so a low week keeps its long run.
		if (longKm > 0) {
			const otherRunKm = round1(
				sessions
					.filter((s) => s.modality === 'running' && s.type !== 'long' && s.type !== 'race')
					.reduce((sum, s) => sum + (s.prescription.targetDistanceKm ?? 0), 0),
			);
			const longCeiling = longRunShareCeiling(volume);
			if (longKm > (longKm + otherRunKm) * longCeiling + 0.1) {
				const longIdx = sessions.findIndex((s) => s.type === 'long');
				// The longest run that keeps the long run at its share ceiling of the
				// week the runner sees: with the other runs summing to `otherRunKm`, a
				// long run of `otherRunKm * ceiling / (1 - ceiling)` leaves the long
				// run exactly `ceiling` of the week.
				const cappedLong = round1(
					(otherRunKm * longCeiling) / (1 - longCeiling),
				);
				// A run left under the week's shortest real run is a token jog, not a
				// long run, so the week simply carries none.
				if (longIdx >= 0 && cappedLong >= minLongRunKm(volume)) {
					const long = sessions[longIdx]!;
					long.prescription.targetDistanceKm = cappedLong;
					long.prescription.workout = singleRunWorkout(
						'long',
						cappedLong,
						paces,
						runRotation(long.day),
					);
					long.durationMin = estDuration(cappedLong, paces ? paces.easy[1] : easyPace + 15);
					longKm = cappedLong;
				} else if (longIdx >= 0) {
					sessions.splice(longIdx, 1);
					longKm = 0;
				} else {
					longKm = cappedLong;
				}
			}
		}

		// Store each session as an offset from its week's first day, so the same
		// offset names the same date and the week rolls with the start day. The
		// declared template already put each session on its day, so nothing moves
		// it here.
		const withIntensity = sessions.map((s) => {
			const withFavorite = withFavoriteWorkout(s, input);
			return {
				...withFavorite,
				day: toOffset(withFavorite.day),
				prescription: {
					...withFavorite.prescription,
					intensity: withFavorite.prescription.intensity ?? intensityFor(withFavorite.type),
				},
			};
		});

		// Explain each session from what the plan actually decided. The composition
		// is pure (see why.ts): it reads the phase and week focus, the goal and how
		// far the race is, where the week sits on the long-run arc, the week's volume
		// intent and the sessions on the days either side. It never changes a
		// distance, a day or a start time.
		const weekWhy: SessionWeekContext = {
			weekNumber: w + 1,
			totalWeeks,
			phase,
			focus: FOCUS[phase] ?? phase,
			volumeKm: volume,
			prevVolumeKm,
			longKm,
			peakLongKm: buildPeakLongKm,
			longRunDips: w > 0 && longTargets[w]! < longTargets[w - 1]!,
			volumeIntent: input.weekShapes?.[w]?.volumeIntent,
			loadNote: input.weekShapes?.[w]?.loadNote,
		};
		const explained = withIntensity.map((s) => {
			const whyStructured = composeSessionWhy({
				session: s,
				weekSessions: withIntensity,
				week: weekWhy,
			});
			return whyStructured ? { ...s, prescription: { ...s.prescription, whyStructured } } : s;
		});
		prevVolumeKm = volume;

		weeks.push({
			weekNumber: w + 1,
			phase,
			focus: FOCUS[phase] ?? phase,
			startDate: weekStart,
			endDate: weekEnd,
			// The week's training distance, summed from the sessions as planned. The
			// race is the goal, not training load, so it is left out of the number.
			targetVolumeKm: round1(
				explained
					.filter((s) => s.modality === 'running' && s.type !== 'race')
					.reduce((sum, s) => sum + (s.prescription.targetDistanceKm ?? 0), 0),
			),
			sessions: explained.sort((a, b) => a.day - b.day || a.slot.localeCompare(b.slot)),
		});
	}

	warnings.push(...templateNotes);

	// A race goal whose weekly base cannot reach the goal long run in the weeks
	// available says so, instead of quietly shipping a short one. The check reads
	// the long runs the runner actually gets, so a week where the long run gave
	// way to the rest of the week counts for what it delivered.
	const goalLongPeak = peakLongKm(input);
	if (
		input.profile.longRun?.peakFractionOfRace !== undefined &&
		goalLongPeak !== undefined &&
		goalLongPeak > 0
	) {
		const builtLong = Math.max(
			0,
			...weeks
				.filter((wk) => wk.phase === 'base' || wk.phase === 'build' || wk.phase === 'peak')
				.map(
					(wk) =>
						wk.sessions.find((s) => s.type === 'long')?.prescription.targetDistanceKm ?? 0,
				),
		);
		if (builtLong < goalLongPeak * 0.9) {
			// Unit-free on purpose: a distance here would be wrong for a mile reader.
			warnings.push(
				`Your plan builds to about ${Math.round((builtLong / goalLongPeak) * 100)}% of the long run a ${input.profile.name} wants in the weeks you have. A longer plan, or a few weeks of easy running before you start, would close the gap.`,
			);
		}
	}

	return {
		profileSlug: input.profile.slug,
		weeks,
		meta: {
			totalWeeks,
			startDate: input.startDate,
			targetDate: input.targetDate,
			vdot,
			baseWeeklyKm: baseWeeklyKm(input),
			...(catchUp ? { catchUp: true } : {}),
			...(warnings.length ? { warnings } : {}),
		},
	};
}

/**
 * The sets a strength session runs, from the runner's level, nudged one notch by
 * the model's week emphasis. The model only names an intent; the engine owns the
 * count and keeps it in a sane band, so a shaped week never writes a number.
 * The runner dose is two to three sets, the range the 2026 ACSM position stand
 * finds trains strength without added returns past it (two sets beat one, gains
 * plateau past about two to three, research/wave-14/18a). Base carries the full
 * dose; build and peak cut a set for the maintenance dose with the load kept;
 * the taper's single session is short (research/wave-7/17a).
 */
function strengthSetCount(level: string, phase: string, intent?: StrengthIntent): number {
	const base = level === 'beginner' ? 2 : 3;
	const anchor = phase === 'base' ? base : phase === 'taper' ? 2 : Math.max(2, base - 1);
	const delta = intent === 'build' ? 1 : intent === 'ease' ? -1 : 0;
	return clamp(anchor + delta, 2, 3);
}

/**
 * The rep band for a phase, set in the heavy range running economy responds to.
 * Meta-analyses find loads at or above about 80 percent of one rep max drive
 * running economy while light submaximal work does not, and the clearest gains
 * sit at near maximal loads, so base opens moderate and heavy (about 8 to 10
 * reps), build sits at 6 to 8, and peak drops to the heaviest effort at 4 to 6
 * (research/wave-14/18a, 18b). A phase change resets with its drop, and reps then
 * climb from the low to the high end across the phase's own weeks
 * (research/wave-9, wave-14/18a).
 */
const REP_BANDS: Record<string, [number, number]> = {
	base: [8, 10],
	build: [6, 8],
	peak: [4, 6],
	taper: [6, 8],
	recovery: [8, 10],
};

/** The strength session context: where the week sits, and the seed and recent moves. */
interface StrengthContext {
	week: number;
	weekInPhase: number;
	phaseWeeks: number;
	seed: number;
	/** The walking cursor per pattern, advanced as each pattern is used. */
	cursors: Map<MovePattern, number>;
	recent: string[];
	/**
	 * The day's focus, when a declared week pinned or assigned one. `undefined`
	 * keeps the engine's own lean rotation (an older plan); `null` means the day
	 * carries no lean.
	 */
	focusOverride?: StrengthFocus | null;
}

function strengthSession(
	day: number,
	slot: string,
	phase: string,
	input: PlanInput,
	strengthIntent?: StrengthIntent,
	index = 0,
	count = 1,
	ctx: StrengthContext = {
		week: 0,
		weekInPhase: 0,
		phaseWeeks: 1,
		seed: 1,
		cursors: new Map(),
		recent: [],
	},
): PlannedSession {
	const mode = input.baseline.equipment ?? 'machines';
	const level = input.baseline.experience ?? 'beginner';
	const load = sportLoad(input);
	const heavySport = load.heavy;
	const loaded = phase !== 'base';
	// A declared focus (pinned on the day or assigned by the runner's aim) wins;
	// otherwise the engine's own lean rotation applies, so an older plan is
	// unchanged.
	const focus =
		ctx.focusOverride !== undefined ? ctx.focusOverride : focusFor(index, count);
	// The session's own seed, from the plan seed, week, day and slot, so the
	// accessory order differs day to day and week to week; the move each pattern
	// slot picks comes from the plan-seeded walking cursor below, so a slot does
	// not return to a move until its order has been walked.
	const slotSeed = hashSeed(ctx.seed, ctx.week, day, slot, index);
	// A favorite strength workout wins when the runner has one and it fits, since
	// it is their own choice of session; it carries no lean of ours, so the why
	// stays neutral below. Otherwise the seeded builder picks the day's circuit:
	// the lower-body spine in its fixed pattern order, the accessories shuffled
	// by the session seed, and each pattern walked through its own stable order
	// with the last few sessions' moves skipped.
	const own = favoriteStrengthMoves(input);
	const fullCircuit =
		own ??
		buildStrengthCircuit({
			mode,
			minutes: input.baseline.sessionMinutes,
			items: input.equipment,
			loaded,
			level,
			machines: input.machines,
			favorites: input.favoriteMachines,
			focus,
			seed: ctx.seed,
			sessionSeed: slotSeed,
			cursors: ctx.cursors,
			recent: ctx.recent,
		});
	// A heavy sport week already carries load, so the circuit comes down a size.
	// The lower-body spine sits at the front of every sequence, so the trim keeps
	// the leg patterns and drops the accessories: an upper-body accessory never
	// displaces a lower-body pattern (research/wave-7/17a).
	const circuit = heavySport ? fullCircuit.slice(0, 4) : fullCircuit;
	// Reps climb across the phase's weeks, so a base block runs 8 then 9 then 10;
	// the phase change resets with its drop to build's 6 and peak's 4. RPE drifts
	// up a point across the phase as the reps climb.
	const band = REP_BANDS[phase] ?? [8, 10];
	const progress = ctx.phaseWeeks > 1 ? ctx.weekInPhase / (ctx.phaseWeeks - 1) : 0;
	const reps = Math.round(band[0] + (band[1] - band[0]) * progress);
	const rpeLow = 6 + Math.round(progress);
	const rpe: [number, number] = [rpeLow, rpeLow + 1];
	// Level sets the volume, the phase cuts it to a maintenance dose through
	// build and peak and shortens the taper session, and the model's week
	// emphasis may lean it one notch up or down inside the band.
	const setCount = strengthSetCount(level, phase, strengthIntent);
	const sets = circuit.map((m) => ({
		machine: m.name,
		sets: Array.from({ length: setCount }, () => ({ reps, weightKg: 0 })),
	}));
	const copy = MODE_COPY[mode];
	// The label and noun follow the moves actually selected, not the equipment
	// mode, so a machine session that tops up with bodyweight reads honestly.
	const shape = strengthShape(circuit);
	const type: SessionArchetype = shape === 'machines' ? 'machine-circuit' : 'full-body-strength';
	const noun = shape === 'machines' ? 'machines' : 'moves';
	// A favorite workout or a circuit trimmed for a heavy sport week carries no
	// lean of ours, so neither the title nor the pill names one.
	const leaned = !own && !heavySport;
	// A declared focus names the day in plain words ("Upper body lift", "Leg
	// day"); otherwise the title reads the composition, so it can never claim an
	// equipment tier the moves do not hold, and the lean becomes a pill below.
	const title =
		leaned && ctx.focusOverride ? ctx.focusOverride.title : compositionTitle(circuit);
	// The lean names the day in plain words and the why states the lean, the
	// two-thirds working-set heuristic and how the week spreads the work.
	const focusLabel = leaned ? leanFocusLabel(focus?.id, circuit) : undefined;
	const why = heavySport
		? `Trimmed to ${circuit.length} ${noun}. In the last week you logged ${load.describe}, which already counts as training.`
		: leaned && focus
			? leanWhy(focus, count, circuit)
			: undefined;
	const workout = strengthWorkout(circuit, reps, setCount, level, phase, rpe);
	return {
		day,
		slot,
		modality: 'strength',
		type,
		title,
		purpose: PURPOSE[type],
		prescription: {
			summary: `${sets.length} ${noun} · ${setCount} × ${reps}, control the lowering phase.`,
			blocks: sets,
			targetRpe: rpe,
			repBand: band,
			...(focusLabel ? { focus: focusLabel } : {}),
			notes: copy.load,
			why,
			workout,
		},
		// The reserved time is the session's real length, work plus rest, so the
		// length shown accounts for the rest cards.
		durationMin: workout.estimatedDurationMin ?? input.baseline.sessionMinutes ?? 45,
	};
}

/**
 * The recovery window's strength: upper body and core lead, with no heavy
 * lower-body work at all inside the no-lower-body window and only one light
 * hinge outside it. A program strength day keeps a lower-body spine by design
 * (research/wave-7/17a); this session deliberately does not, because the days
 * after a race are recovery, not training (research/wave-11/race-recovery.md).
 */
const RECOVERY_UPPER_FOCUS: StrengthFocus = {
	id: 'recovery-upper',
	label: 'upper body and core',
	title: 'Recovery strength',
	// Upper-body and core patterns only, repeated so a long circuit stays
	// upper-body led.
	patterns: ['push', 'pull', 'core', 'push', 'core', 'pull', 'core', 'push'],
};
const RECOVERY_UPPER_LIGHT_LEGS_FOCUS: StrengthFocus = {
	...RECOVERY_UPPER_FOCUS,
	// One light hip hinge joins the upper-body and core work once the
	// no-lower-body window has passed, so the window has some lower-body work
	// but never a heavy dose.
	patterns: ['push', 'pull', 'core', 'hinge', 'core', 'push', 'core', 'pull'],
};

/**
 * A recovery-strength session for the run-free window after a race. Upper body
 * and core lead and the effort is easy, with no hard lower-body work and no
 * loading, so the session keeps the habit without asking the running muscles to
 * repair and adapt at the same time. `includeLightLower` adds the single light
 * hinge once the no-lower-body window has passed (research/wave-11/race-recovery.md).
 */
function recoveryStrengthSession(
	day: number,
	slot: string,
	input: PlanInput,
	includeLightLower: boolean,
	ctx: { week: number; index: number; seed: number },
): PlannedSession {
	const mode = input.baseline.equipment ?? 'machines';
	const level = input.baseline.experience ?? 'beginner';
	const focus = includeLightLower ? RECOVERY_UPPER_LIGHT_LEGS_FOCUS : RECOVERY_UPPER_FOCUS;
	const slotSeed = hashSeed(ctx.seed, ctx.week, day, slot, ctx.index);
	const circuit = buildStrengthCircuit({
		mode,
		minutes: input.baseline.sessionMinutes,
		items: input.equipment,
		loaded: false,
		level,
		machines: input.machines,
		favorites: input.favoriteMachines,
		focus,
		seed: ctx.seed,
		sessionSeed: slotSeed,
		cursors: new Map(),
		recent: [],
	});
	const reps = 10;
	const setCount = 2;
	const rpe: [number, number] = [3, 4];
	const workout = strengthWorkout(circuit, reps, setCount, level, 'recovery', rpe);
	const shape = strengthShape(circuit);
	const type: SessionArchetype = shape === 'machines' ? 'machine-circuit' : 'full-body-strength';
	const noun = shape === 'machines' ? 'machines' : 'moves';
	return {
		day,
		slot,
		modality: 'strength',
		type,
		title: 'Recovery strength',
		purpose:
			'Gentle upper-body and core strength while the legs recover. Keeps the habit without loading the running muscles.',
		prescription: {
			summary: `${circuit.length} ${noun} · ${setCount} × ${reps}, easy effort.`,
			intensity: 'easy',
			blocks: circuit.map((m) => ({
				machine: m.name,
				sets: Array.from({ length: setCount }, () => ({ reps, weightKg: 0 })),
			})),
			targetRpe: rpe,
			repBand: [reps, reps],
			// The parts the circuit leans on, in the same vocabulary the program
			// strength pill uses, so the card reads honestly for the window.
			focus: leanFocusLabel(focus.id, circuit),
			notes: 'Keep it easy. This is recovery, not a training dose: stop well short of failure.',
			workout,
		},
		durationMin: workout.estimatedDurationMin ?? 30,
	};
}

/**
 * The lean's reason, in plain body-part words: what today leans on, the
 * two-thirds working-set heuristic, and how the week spreads the work. The
 * coverage line is read from the circuit that was actually built, so a short
 * session never claims work it has no room for
 * (research/wave-7/17a).
 */
function leanWhy(focus: StrengthFocus, count: number, circuit: MachineExercise[]): string {
	const upper = circuit.some((m) => m.pattern === 'push' || m.pattern === 'pull');
	const core = circuit.some((m) => m.pattern === 'core');
	const accessory =
		upper && core
			? 'The upper-body and core moves are a small accessory dose.'
			: upper
				? 'The upper-body moves are a small accessory dose.'
				: core
					? 'The core work is a small accessory dose.'
					: 'No upper-body or core move fits at this length, so the leg patterns take the session.';
	const spread =
		count === 2
			? 'Both strength days this week lean legs, so your legs get worked twice.'
			: 'The week runs two leg-leaning strength days and one that leans upper body and core.';
	if (focus.id === 'legs') {
		return `Legs and hips lead today: the leg patterns come first and about two thirds or more of the working sets are lower body. ${accessory} ${spread}`;
	}
	const opener = upper
		? core
			? 'Upper body and core get the lean today'
			: 'The upper-body work gets the lean today'
		: core
			? 'Core gets the lean today'
			: 'Today trains the whole body';
	return `${opener}, and the legs still lead: about two thirds of the working sets stay lower body. ${accessory} ${spread}`;
}

/** Cross-training load tiers, from the last seven days of logged sports. */
function sportLoad(input: PlanInput): {
	sessions: number;
	minutes: number;
	hard: number;
	heavy: boolean;
	veryHeavy: boolean;
	describe: string;
} {
	const l = input.crossLoad;
	const sessions = l?.sessions ?? 0;
	const minutes = l?.minutes ?? 0;
	const hard = l?.highEffort ?? 0;
	const describe =
		`${sessions} sports session${sessions === 1 ? '' : 's'}` +
		(minutes ? ` and ${minutes} minutes of sport` : '');
	return {
		sessions,
		minutes,
		hard,
		heavy: sessions >= 3 || minutes >= 180 || hard >= 2,
		veryHeavy: sessions >= 4 || minutes >= 240 || hard >= 3,
		describe,
	};
}

function mobilitySession(day: number, libraryId: string, slot = 'AM'): PlannedSession {
	// The routine the runner gets is a library workout, chosen in mobility-plan
	// from their flexibility gap and answers, so a generated session names a
	// workout that also exists in the picker.
	const workout = WORKOUT_LIBRARY.find((w) => w.id === libraryId);
	if (!workout) throw new Error(`mobility workout missing from library: ${libraryId}`);
	// The session is named "Mobility" on every surface and carries its area as a
	// badge, read back from the library workout's own area title. The general
	// routines name no area, so they carry no badge.
	const focusBadge = (Object.entries(FOCUS_AREA_TITLE) as [StretchFocus, string][]).find(
		([focus, area]) => focus !== 'general' && area === workout.title,
	)?.[1];
	return {
		day,
		slot,
		modality: 'mobility',
		type: 'mobility',
		title: TITLE.mobility,
		purpose: workout.purpose,
		prescription: {
			summary: workout.summary,
			intensity: workout.intensity,
			targetRpe: workout.targetRpe,
			...(focusBadge ? { focus: focusBadge } : {}),
			workout: workout.workout,
			libraryId: workout.id,
			// The engine's own session, not one the runner added, so the rebuild
			// does not treat it as an added workout to repeat.
			added: false,
		},
		durationMin: workout.durationMin,
	};
}

/** The plain phrase for a hold's set count, e.g. "one set each" (17b). */
function setCountPhrase(rounds: number | undefined): string {
	const n = rounds ?? 2;
	const word = n === 1 ? 'one' : n === 3 ? 'three' : 'two';
	return `${word} sets each`;
}

/**
 * A composed mobility session: the anchor holds for the runner's stated tight
 * area at the week's set count, plus the roaming stretch when there is one. The
 * set count ramps with the plan phase, so the session grows across the plan
 * (17b). Built from the drill data rather than one library workout, so the
 * routine can vary per session while the anchor's dose stays fixed within it.
 */
function composedMobilitySession(
	day: number,
	slot: string,
	focus: StretchFocus,
	roaming: string | undefined,
	routine: Drill[],
): PlannedSession {
	// Each hold carries its own length in the drill data and its own set count, so
	// the session length follows the ramp and the phase.
	const totalSec = routine.reduce((sum, d) => sum + d.durationSec * (d.rounds ?? 1), 0);
	const minutes = Math.max(1, Math.round(totalSec / 60));
	// Name the two anchor holds in the summary, so a run of same-focus sessions
	// reads as different sessions: the first hold is the focus's signature and the
	// second rotates within the focus (17b). The title stays the stated focus.
	const holds = routine.slice(2);
	const anchorNames = holds.slice(0, 2).map((d) => d.name);
	const anchorLine =
		anchorNames.length === 2
			? `${anchorNames[0]} and ${anchorNames[1]}`
			: `Two holds for ${FOCUS_AREA_PHRASE[focus]}`;
	const doseLine = setCountPhrase(holds[0]?.rounds);
	// The session is named "Mobility" and carries the focus area as a badge, so
	// the title stays the type and the pill names the area the anchor works. The
	// general routine names no area, so it carries no badge.
	const focusBadge = focus === 'general' ? undefined : FOCUS_AREA_TITLE[focus];
	return {
		day,
		slot,
		modality: 'mobility',
		type: 'mobility',
		title: TITLE.mobility,
		purpose:
			focus === 'general'
				? 'Range of motion across the areas running tightens, on the same area every session, with one stretch that covers another area.'
				: 'Range of motion for the area you said is tight, on that area every session, with one stretch that covers another area.',
		prescription: {
			summary: roaming
				? `${anchorLine} for ${FOCUS_AREA_PHRASE[focus]}, ${doseLine}, plus one stretch that changes each session.`
				: `${anchorLine} for ${FOCUS_AREA_PHRASE[focus]}, ${doseLine}, every session.`,
			intensity: 'easy',
			targetRpe: [1, 3],
			// The focus area the anchor works, as a badge, so the card and the detail
			// name the area while the title stays the plain "Mobility".
			...(focusBadge ? { focus: focusBadge } : {}),
			workout: { ...mobilityWorkout(routine), estimatedDurationMin: minutes },
			notes: roaming
				? 'The first hold never changes. The second keeps the same area, and the last one moves around the body from session to session.'
				: 'Both holds keep your tight area every session, so it gets its full dose.',
			// The engine's own session, not one the runner added, so the rebuild
			// does not treat it as an added workout to repeat.
			added: false,
		},
		durationMin: minutes,
	};
}

/**
 * A composed mobility session built from the runner's selected stretch parts:
 * the anchor part's holds at the week's set count, plus the holds of every other
 * part the session covers, plus the roaming stretch. The title is the plain
 * "Mobility", so a roaming stretch from another part never makes it a lie, and
 * the parts the session covers become a badge (the anchor part first). The
 * summary names the parts in prose, so a run of sessions reads as different work
 * even on the same area. Built from the drill data, so the parts, the set count
 * and the length can vary per session while each covered part keeps its full 17b
 * dose.
 */
function composedPartMobilitySession(
	day: number,
	slot: string,
	covered: StretchPart[],
	roaming: string | undefined,
	routine: Drill[],
): PlannedSession {
	const anchor = covered[0]!;
	// Each hold carries its own length and set count, so a session that covers more
	// parts, or sits in a later phase, runs longer than one that does not.
	const totalSec = routine.reduce((sum, d) => sum + d.durationSec * (d.rounds ?? 1), 0);
	const minutes = Math.max(1, Math.round(totalSec / 60));
	const holds = routine.slice(2);
	const anchorNames = holds.slice(0, 2).map((d) => d.name);
	const anchorLine =
		anchorNames.length === 2
			? `${anchorNames[0]} and ${anchorNames[1]}`
			: `Two holds for ${STRETCH_PART_PHRASE[anchor]}`;
	const doseLine = setCountPhrase(holds[0]?.rounds);
	const extra = covered.slice(1).map((part) => STRETCH_PART_PHRASE[part]);
	const extraLine = extra.length > 0 ? `, plus holds for ${extra.join(' and ')}` : '';
	return {
		day,
		slot,
		modality: 'mobility',
		type: 'mobility',
		title: TITLE.mobility,
		purpose: `Range of motion for ${STRETCH_PART_PHRASE[anchor]}, with the other areas you chose covered across the week.`,
		prescription: {
			summary: roaming
				? `${anchorLine} for ${STRETCH_PART_PHRASE[anchor]}, ${doseLine}${extraLine}, and one stretch that changes each session.`
				: `${anchorLine} for ${STRETCH_PART_PHRASE[anchor]}, ${doseLine}${extraLine}.`,
			intensity: 'easy',
			targetRpe: [1, 3],
			// The parts the session's holds cover, as a badge, so the card and the
			// detail name them without the title claiming one part the roam leaves.
			focus: stretchPartsBadge(covered),
			workout: { ...mobilityWorkout(routine), estimatedDurationMin: minutes },
			notes: roaming
				? 'The anchor holds keep the area you chose. The last stretch moves around the body from session to session.'
				: 'The holds keep the areas you chose, so each gets its full dose.',
			// The engine's own session, not one the runner added, so the rebuild
			// does not treat it as an added workout to repeat.
			added: false,
		},
		durationMin: minutes,
	};
}
