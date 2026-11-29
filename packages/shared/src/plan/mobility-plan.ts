/**
 * Mobility planning: how much dedicated stretching a runner earns from the
 * flexibility gap, and which stretches they get, chosen from their own answers.
 *
 * Evidence behind the rules (citations in the PR):
 * - Stretch training for two weeks or more raises range of motion, and static or
 *   PNF holds do it better than dynamic or ballistic work (Konrad et al. 2023).
 * - The weekly frequency and volume of stretching did not clearly change how
 *   much range a general population gained, so we scale frequency with the goal
 *   and only go daily for the biggest one instead of chasing maximum minutes.
 * - A single long static hold before running can cost a little power, so the
 *   dedicated sessions are scheduled away from the hard running (Konrad 2021).
 * - Range is specific to the muscles and positions you stretch, so a real goal
 *   aims the work at the areas the runner told us about: terrain, niggles and
 *   the sports they play.
 *
 * Pure: it reads types and drill data only, with no runtime imports.
 */

import type { Baseline, TerrainPreference } from '../types';
import { COOLDOWN_STRETCHES, EXTRA_STRETCHES, WARMUP_DRILLS, type Drill } from './mobility';
import { DYNAMIC_DRILLS, findDrill } from './stretches';
import { STRETCH_PARTS, stretchPartsForTerms, type StretchPart } from './workout-filters';

/** The area a stretch session can bias toward. */
export type StretchFocus =
	'general' | 'hips-glutes' | 'hamstrings-calves' | 'ankles' | 'upper-back';

/** Every focus, in the order used to break ties. */
export const STRETCH_FOCUSES: StretchFocus[] = [
	'hips-glutes',
	'hamstrings-calves',
	'ankles',
	'upper-back',
	'general',
];

/** A dose of dedicated mobility, keyed by the flexibility gap. */
export interface MobilityLevelRule {
	/** Smallest gap (goal minus current, both 1 to 5) that earns this dose. */
	minGap: number;
	/** Dedicated mobility sessions a week. */
	perWeek: number;
	/** Library workout the engine names when the focus is general. */
	libraryId: string;
}

/**
 * The gap decides the frequency, from one short session up to a session every
 * day. Above the ACSM floor of two to three days a week, frequency did not
 * clearly add range in general populations, so a bigger goal is met with a
 * longer routine and a steadier habit rather than more minutes piled on.
 */
export const MOBILITY_LEVELS: MobilityLevelRule[] = [
	{ minGap: 4, perWeek: 7, libraryId: 'mobility-build-general' },
	{ minGap: 3, perWeek: 3, libraryId: 'mobility-build-general' },
	{ minGap: 2, perWeek: 2, libraryId: 'mobility-stretch-12' },
	{ minGap: 1, perWeek: 1, libraryId: 'mobility-stretch-8' },
];

/** The thorough library workout for each focus, used once the gap is worth aiming. */
export const FOCUS_LIBRARY_ID: Record<StretchFocus, string> = {
	general: 'mobility-build-general',
	'hips-glutes': 'mobility-build-hips-glutes',
	'hamstrings-calves': 'mobility-build-hamstrings-calves',
	ankles: 'mobility-build-ankles',
	'upper-back': 'mobility-build-upper-back',
};

/** Terrain the runner mostly runs on points at the area that takes the load. */
export const TERRAIN_FOCUS: Record<TerrainPreference, StretchFocus> = {
	hilly: 'hamstrings-calves',
	flat: 'ankles',
	mixed: 'hips-glutes',
};

/**
 * Niggle keywords, matched in the runner's own words. A named niggle is the
 * strongest signal, so each match carries the most weight.
 */
export const NIGGLE_FOCUS: { keyword: string; focus: StretchFocus }[] = [
	{ keyword: 'knee', focus: 'hips-glutes' },
	{ keyword: 'itb', focus: 'hips-glutes' },
	{ keyword: 'iliotibial', focus: 'hips-glutes' },
	{ keyword: 'hip', focus: 'hips-glutes' },
	{ keyword: 'glute', focus: 'hips-glutes' },
	{ keyword: 'piriformis', focus: 'hips-glutes' },
	{ keyword: 'groin', focus: 'hips-glutes' },
	{ keyword: 'hamstring', focus: 'hamstrings-calves' },
	{ keyword: 'calf', focus: 'hamstrings-calves' },
	{ keyword: 'calves', focus: 'hamstrings-calves' },
	{ keyword: 'achilles', focus: 'hamstrings-calves' },
	{ keyword: 'quad', focus: 'hamstrings-calves' },
	{ keyword: 'ankle', focus: 'ankles' },
	{ keyword: 'foot', focus: 'ankles' },
	{ keyword: 'plantar', focus: 'ankles' },
	{ keyword: 'shin', focus: 'ankles' },
	{ keyword: 'back', focus: 'upper-back' },
	{ keyword: 'neck', focus: 'upper-back' },
	{ keyword: 'shoulder', focus: 'upper-back' },
	{ keyword: 'posture', focus: 'upper-back' },
];

/** Sports and cross-training the runner does, a lighter signal than a niggle. */
export const ACTIVITY_FOCUS: { keyword: string; focus: StretchFocus }[] = [
	{ keyword: 'bike', focus: 'hips-glutes' },
	{ keyword: 'cycle', focus: 'hips-glutes' },
	{ keyword: 'soccer', focus: 'hamstrings-calves' },
	{ keyword: 'football', focus: 'hamstrings-calves' },
	{ keyword: 'rugby', focus: 'hamstrings-calves' },
	{ keyword: 'run', focus: 'hamstrings-calves' },
	{ keyword: 'swim', focus: 'upper-back' },
	{ keyword: 'row', focus: 'upper-back' },
	{ keyword: 'tennis', focus: 'upper-back' },
	{ keyword: 'climb', focus: 'upper-back' },
];

/**
 * Pick the area to work on from the runner's answers. A named niggle counts for
 * three, the terrain for two and each sport for one, so a niggle wins unless the
 * runner has clearly stacked another signal against it. Values are added per
 * focus and the highest wins, with ties broken by STRETCH_FOCUSES order.
 */
function mobilityVotes(baseline: Baseline): Map<StretchFocus, number> {
	const votes = new Map<StretchFocus, number>();
	const add = (focus: StretchFocus, weight: number) =>
		votes.set(focus, (votes.get(focus) ?? 0) + weight);

	const niggles = (baseline.niggles ?? '').toLowerCase();
	for (const { keyword, focus } of NIGGLE_FOCUS) if (niggles.includes(keyword)) add(focus, 3);

	if (baseline.terrain) add(TERRAIN_FOCUS[baseline.terrain], 2);

	const activities = [
		...(baseline.crossTraining ?? []),
		...(baseline.crossTrainingSchedule ?? []).map((s) => s.activity),
		baseline.customActivity ?? '',
	]
		.join(' ')
		.toLowerCase();
	for (const { keyword, focus } of ACTIVITY_FOCUS) if (activities.includes(keyword)) add(focus, 1);

	return votes;
}

/**
 * Pick the area to work on from the runner's answers: the focus with the most
 * votes, ties broken by STRETCH_FOCUSES order, and general when nothing was
 * named.
 */
export function mobilityFocus(baseline: Baseline): StretchFocus {
	const votes = mobilityVotes(baseline);
	let best: StretchFocus = 'general';
	let bestScore = 0;
	for (const focus of STRETCH_FOCUSES) {
		const score = votes.get(focus) ?? 0;
		if (score > bestScore) {
			best = focus;
			bestScore = score;
		}
	}
	return best;
}

export interface MobilityPrescription {
	/** Dedicated sessions a week. */
	perWeek: number;
	/** Library workout the engine names for the session. */
	libraryId: string;
	/** The area the stretches target. */
	focus: StretchFocus;
}

/**
 * The dedicated mobility a runner earns from the flexibility gap: none when the
 * goal is already met, one short session for a small gap, up to a session every
 * day for the biggest. The focus comes from the runner's answers whenever they
 * named an area, at any gap, because the dose pays where they are tight (17b);
 * with nothing named it stays general.
 */
export function mobilityPrescription(
	gap: number,
	baseline: Baseline,
): MobilityPrescription | undefined {
	if (gap <= 0) return undefined;
	const level = MOBILITY_LEVELS.find((l) => gap >= l.minGap);
	if (!level) return undefined;
	const focus = mobilityFocus(baseline);
	return {
		perWeek: level.perWeek,
		libraryId: focus === 'general' ? level.libraryId : FOCUS_LIBRARY_ID[focus],
		focus,
	};
}

/** Two dynamic loosen-up drills per focus, run before the holds. */
export const FOCUS_DYNAMIC: Record<StretchFocus, string[]> = {
	general: ['Leg swings (front to back)', 'Hip circles'],
	'hips-glutes': ['Walking hip openers', 'Hip circles'],
	'hamstrings-calves': ['Ankling', 'Straight-leg runs'],
	ankles: ['Ankle rocks', 'Ankling'],
	'upper-back': ['Cat-cow', 'Arm circles'],
};

/**
 * The static holds per focus, in order. The thorough routine runs all of them
 * for two short rounds each, which meets the total time under stretch without a
 * single hold long enough to cost power (Konrad 2021).
 */
export const FOCUS_STRETCHES: Record<StretchFocus, string[]> = {
	general: [
		'Standing straight-knee calf stretch',
		'Standing hamstring stretch',
		'Kneeling hip flexor stretch',
		'Seated glute figure-4 stretch',
		'Open book thoracic rotation',
		'Doorway chest stretch',
		'Standing quad stretch',
		'Seated butterfly adductor stretch',
	],
	'hips-glutes': [
		'Seated glute figure-4 stretch',
		'Supine figure-4 piriformis stretch',
		'Seated pigeon-style hip stretch',
		'Kneeling hip flexor stretch',
		'Standing cross-over abductor stretch',
		'Seated butterfly adductor stretch',
		'Standing quad stretch',
		'Side lunge adductor rock',
	],
	'hamstrings-calves': [
		'Standing straight-knee calf stretch',
		'Bent-knee calf stretch (soleus)',
		'Standing hamstring stretch',
		'Supine hamstring stretch with strap',
		'Standing quad stretch',
		'Knee-to-wall ankle rock',
		'Seated butterfly adductor stretch',
		'Side lunge adductor rock',
	],
	ankles: [
		'Knee-to-wall ankle rock',
		'Standing straight-knee calf stretch',
		'Bent-knee calf stretch (soleus)',
		'Ankle circles and alphabet',
		'Seated butterfly adductor stretch',
		'Standing hamstring stretch',
		'Standing quad stretch',
		"World's greatest stretch",
	],
	'upper-back': [
		'Open book thoracic rotation',
		'Cat-cow thoracic mobility',
		'Kneeling lat stretch',
		'Doorway chest stretch',
		'Cross-body shoulder stretch',
		'Neck side bend (upper trapezius stretch)',
		'Sleeper shoulder internal rotation stretch',
		"World's greatest stretch",
	],
};

/**
 * The thorough routine for a focus: two dynamic drills, then every hold twice.
 * The first two entries are the dynamic block, the rest are the static holds,
 * matching mobilityWorkout's split.
 */
export function focusRoutine(focus: StretchFocus): Drill[] {
	const dynamic = FOCUS_DYNAMIC[focus]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.slice(0, 2);
	const holds = FOCUS_STRETCHES[focus]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.map((d) => ({ ...d, rounds: 2 }));
	return [...dynamic, ...holds];
}

/* ------------- anchor, roaming and dose (research/wave-7/17b) ------------- */

/** The area name a session title carries, matching the library's own wording. */
export const FOCUS_AREA_TITLE: Record<StretchFocus, string> = {
	general: 'Mobility and stretching',
	'hips-glutes': 'Hips and glutes',
	'hamstrings-calves': 'Hamstrings and calves',
	ankles: 'Ankles and feet',
	'upper-back': 'Upper back and shoulders',
};

/** The same areas, phrased to sit inside a sentence. */
export const FOCUS_AREA_PHRASE: Record<StretchFocus, string> = {
	general: 'the areas running tightens most',
	'hips-glutes': 'hips and glutes',
	'hamstrings-calves': 'hamstrings and calves',
	ankles: 'ankles and feet',
	'upper-back': 'the upper back and shoulders',
};

/**
 * The anchor: two static holds per focus that repeat unchanged at every session
 * (17b). Each pair is chosen so no target muscle appears in both, which keeps a
 * daily anchor at about nine minutes a week per muscle, just under the
 * ten-minute static plateau, so rotation never has to shorten the anchor to
 * respect it. The ankles pair uses the seated calf hold with the adductor hold,
 * both in the ankles routine list, so the two rocking and circling drills stay
 * in the dynamic portion instead of being timed as static holds.
 */
export const ANCHOR_STRETCHES: Record<StretchFocus, string[]> = {
	general: ['Standing straight-knee calf stretch', 'Kneeling hip flexor stretch'],
	'hips-glutes': ['Seated glute figure-4 stretch', 'Kneeling hip flexor stretch'],
	'hamstrings-calves': ['Standing straight-knee calf stretch', 'Standing hamstring stretch'],
	ankles: ['Bent-knee calf stretch (soleus)', 'Seated butterfly adductor stretch'],
	'upper-back': ['Open book thoracic rotation', 'Cross-body shoulder stretch'],
};

/**
 * The 17b set progression: how many sets a hold runs by plan phase. A stretch
 * starts at one set and builds to two and then three as the phase advances, so
 * the session length grows with the plan the way running volume does. The
 * consensus recipe is two to three sets of 30 to 45 seconds, and the weekly
 * plateau caps the useful volume, so three is the top of the ramp
 * (research/wave-7/17b; Warneke 2025, Ingram 2025).
 */
export const HOLD_ROUNDS_BY_PHASE: Record<string, number> = {
	base: 1,
	build: 2,
	peak: 3,
	recovery: 1,
};

/** The 17b prescription at its middle: two sets of 30 to 45 seconds per hold. */
export const HOLD_ROUNDS = 2;

/** The top of the 17b set progression. */
export const HOLD_ROUNDS_MAX = 3;

/** The static plateau: about ten minutes a week per target muscle (17b). */
export const WEEKLY_STRETCH_PLATEAU_SEC = 600;

/** The roaming stretch's own length, held back when a session is sized (17b). */
export const ROAM_HOLD_SEC = 40;

/**
 * The ceiling on a single session's holds, about fifteen minutes. A three or
 * four part session can reach this; a wider one runs fewer sets rather than run
 * long (17b).
 */
export const MOBILITY_HOLD_CEILING_SEC = 840;

/** The rounds a phase plans for a hold, before the weekly budget caps them. */
export function plannedHoldRounds(phase: string | undefined): number {
	return HOLD_ROUNDS_BY_PHASE[phase ?? ''] ?? HOLD_ROUNDS;
}

/**
 * The rounds a week may run so no target muscle passes the static plateau.
 * `perTargetSeconds` is the total time the week's holds spend on each target at
 * one round; the phase's rounds are used unless that would take a target past
 * the plateau, in which case the whole week drops to fit, so the plateau is
 * never passed and the distribution is left free (17b).
 */
export function roundsWithinBudget(
	perTargetSeconds: Iterable<number>,
	phaseRounds: number,
): number {
	let rounds = Math.min(HOLD_ROUNDS_MAX, Math.max(1, phaseRounds));
	for (const seconds of perTargetSeconds) {
		if (seconds <= 0) continue;
		rounds = Math.min(rounds, Math.floor(WEEKLY_STRETCH_PLATEAU_SEC / seconds));
	}
	return Math.max(1, rounds);
}

/**
 * The rounds a single session may run so its holds stay inside the session
 * ceiling. A narrow session is not capped; a wide one runs fewer sets instead of
 * running long (17b).
 */
export function roundsWithinSession(
	holdSecondsAtOneRound: number,
	phaseRounds: number,
): number {
	const want = Math.min(HOLD_ROUNDS_MAX, Math.max(1, phaseRounds));
	if (holdSecondsAtOneRound <= 0) return want;
	return Math.max(1, Math.min(want, Math.floor(MOBILITY_HOLD_CEILING_SEC / holdSecondsAtOneRound)));
}

/**
 * Routines list a few drills that are movements, not holds: a rocking or
 * circling drill belongs in the dynamic warm-up, so giving it hold rounds does
 * not make it a static stretch and it must never count toward the static dose
 * (17b measures static stretch time).
 */
export const MOVEMENT_DRILLS: string[] = [
	'Knee-to-wall ankle rock',
	'Ankle circles and alphabet',
	'Side lunge adductor rock',
	"World's greatest stretch",
	'Cat-cow thoracic mobility',
];

const MOVEMENT_SET = new Set(MOVEMENT_DRILLS);

/**
 * Every static common-area hold in one order, the backing list for the roaming
 * rotation. The pool is the whole mobility library: every static hold in the
 * focus routines plus the extra and cool-down holds the library carries, so the
 * roaming stretch covers all of it before it repeats. A session's candidates
 * are this list minus its own anchors, and the cursor walks the one order across
 * every session and every anchor, so a stretch never roams twice before the
 * whole list has cycled, even where a different anchor changes what a session
 * may pick.
 */
export const ROAMING_ORDER: string[] = (() => {
	const seen = new Set<string>();
	const order: string[] = [];
	const push = (name: string) => {
		if (MOVEMENT_SET.has(name) || seen.has(name) || !findDrill(name)) return;
		seen.add(name);
		order.push(name);
	};
	for (const focus of STRETCH_FOCUSES) for (const name of FOCUS_STRETCHES[focus]) push(name);
	// The extra and cool-down holds in the library widen the pool, so the
	// roaming stretch reaches the whole library before it repeats.
	for (const drill of [...COOLDOWN_STRETCHES, ...EXTRA_STRETCHES]) push(drill.name);
	return order;
})();

/**
 * One canonical key per muscle or structure. The stretch library names some
 * targets more precisely than the cool-down and extra holds do ('Achilles
 * tendon' beside 'Achilles', 'gastrocnemius' beside 'calves'), and the weekly
 * plateau is counted per target, so the aliases fold to one key before any dose
 * is counted. Without this a hold could read zero against a muscle the week has
 * already filled and slip past the plateau on an alias.
 */
const TARGET_ALIASES: Record<string, string> = {
	calves: 'gastrocnemius',
	calf: 'gastrocnemius',
	Achilles: 'Achilles tendon',
	'Achilles area': 'Achilles tendon',
	glutes: 'gluteus maximus',
	quads: 'quadriceps',
	'inner thigh': 'adductors',
	'mid-back': 'thoracic spine',
};

/** One target's canonical key: the alias table when it names an alias. */
export function canonicalTarget(target: string): string {
	return TARGET_ALIASES[target] ?? target;
}

/**
 * Every muscle and structure a stretch names, for the weekly dose ledger, folded
 * to canonical keys and deduped so an alias and its canonical name never count
 * the same seconds twice.
 */
export function stretchTargets(name: string): string[] {
	const targets = (findDrill(name)?.targets ?? []).map(canonicalTarget);
	return [...new Set(targets)];
}

/**
 * Add one stretch's seconds for a session to every target it names. A movement
 * drill never holds, so it adds nothing to the static dose.
 */
export function addHoldDose(ledger: Map<string, number>, name: string, seconds: number): void {
	if (MOVEMENT_SET.has(name)) return;
	for (const target of stretchTargets(name)) {
		ledger.set(target, (ledger.get(target) ?? 0) + seconds);
	}
}

/**
 * A stable 32-bit hash (FNV-1a) over the parts. The same parts always give the
 * same number, so the drill rotation is reproducible from the plan seed, the
 * week and the session index, and no two weeks fall in the same place.
 */
export function stableHash(...parts: (string | number)[]): number {
	let h = 0x811c9dc5;
	const text = parts.join('|');
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/**
 * The holds the second anchor can rotate to, one list per focus. Every option
 * sits in the same focus area and shares no target with the focus's first
 * anchor hold, so a session still anchors on the runner's stated area and the
 * weekly dose stays under the plateau whichever option the hash lands on. The
 * first anchor hold is the focus's signature and never changes.
 */
export const ANCHOR_SECOND_OPTIONS: Record<StretchFocus, string[]> = (() => {
	const out = {} as Record<StretchFocus, string[]>;
	for (const focus of STRETCH_FOCUSES) {
		const first = ANCHOR_STRETCHES[focus][0]!;
		const firstTargets = new Set(stretchTargets(first));
		out[focus] = FOCUS_STRETCHES[focus].filter(
			(name) =>
				!MOVEMENT_SET.has(name) &&
				name !== first &&
				Boolean(findDrill(name)) &&
				stretchTargets(name).every((target) => !firstTargets.has(target)),
		);
	}
	return out;
})();

/**
 * The two holds a session anchors on. The first is the focus's signature hold
 * and repeats at every session; the second rotates through the focus's other
 * holds by a stable hash of the plan seed, the week and the session index, so
 * the session changes while it keeps the runner's stated focus and the full
 * two-set dose (17b).
 */
export function anchorHolds(
	focus: StretchFocus,
	seed: string | number,
	week: number,
	sessionIndex: number,
): [string, string] {
	const first = ANCHOR_STRETCHES[focus][0]!;
	const options = ANCHOR_SECOND_OPTIONS[focus];
	const second =
		options.length > 0
			? options[stableHash(seed, week, sessionIndex) % options.length]!
			: ANCHOR_STRETCHES[focus][1]!;
	return [first, second];
}

/**
 * The index into ROAMING_ORDER of the roaming stretch for one session, or -1
 * when every candidate would push a muscle past the weekly plateau. The index
 * is a cursor: the caller moves it past the stretch this session took, skips
 * included, so the next session roams somewhere new. The scan walks the one
 * shared order, so the next pick never names the same stretch as the last even
 * when the anchor, and so the candidates, changed. The focus's fixed anchor pair
 * and any extra holds the session carries are held out, so the roam never
 * doubles an anchor hold.
 */
export function pickRoamingIndex(
	focus: StretchFocus,
	ledger: Map<string, number>,
	startIndex: number,
	exclude: string[] = [],
	rounds: number = HOLD_ROUNDS,
): number {
	return pickRoamingIndexFrom(
		[...ANCHOR_STRETCHES[focus], ...exclude],
		ledger,
		startIndex,
		[],
		rounds,
	);
}

/**
 * The roaming cursor over one set of held-out names. The scan walks the shared
 * order from the cursor and returns the first stretch that is not held out, works
 * none of the avoided parts, and whose targets all still fit under the weekly
 * plateau, or -1 when none does. Passing the names directly lets the part-based
 * builder hold out the day's own anchors, and the avoided parts let its roam
 * cover the parts not anchored that day.
 */
export function pickRoamingIndexFrom(
	blockedNames: Iterable<string>,
	ledger: Map<string, number>,
	startIndex: number,
	avoidParts: Iterable<StretchPart> = [],
	rounds: number = HOLD_ROUNDS,
): number {
	const blocked = new Set(blockedNames);
	const avoid = new Set(avoidParts);
	for (let i = 0; i < ROAMING_ORDER.length; i++) {
		const index = (startIndex + i) % ROAMING_ORDER.length;
		const name = ROAMING_ORDER[index]!;
		if (blocked.has(name)) continue;
		if (stretchPartsForDrill(name).some((part) => avoid.has(part))) continue;
		const drill = findDrill(name);
		if (!drill) continue;
		const add = drill.durationSec * rounds;
		const fits = stretchTargets(name).every(
			(target) => (ledger.get(target) ?? 0) + add <= WEEKLY_STRETCH_PLATEAU_SEC,
		);
		if (fits) return index;
	}
	return -1;
}

/**
 * One session's routine: the focus's two dynamic drills, then the anchor holds
 * at the session's set count, then the roaming stretch when there is one. The
 * anchors default to the focus's fixed pair and are passed in when the second
 * hold has rotated. The anchor is never shortened; the roam only adds.
 */
export function mobilitySessionRoutine(
	focus: StretchFocus,
	roaming: string | undefined,
	anchors: [string, string] = [ANCHOR_STRETCHES[focus][0]!, ANCHOR_STRETCHES[focus][1]!],
	rounds: number = HOLD_ROUNDS,
): Drill[] {
	const dynamic = FOCUS_DYNAMIC[focus]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.slice(0, 2);
	const holds = [...anchors, ...(roaming ? [roaming] : [])]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.map((d) => ({ ...d, rounds }));
	return [...dynamic, ...holds];
}

/** The two areas a week's sessions anchor on: the top vote and the runner-up. */
export interface MobilityAnchorFocuses {
	primary: StretchFocus;
	secondary: StretchFocus;
}

/**
 * The areas the mobility sessions anchor on: the focus the runner's answers
 * voted highest, and the runner-up for the high-frequency swap. With no second
 * vote the swap borrows the first common runner area the primary is not, so the
 * swap always covers somewhere new.
 */
export function mobilityAnchorFocuses(baseline: Baseline): MobilityAnchorFocuses {
	const votes = mobilityVotes(baseline);
	// STRETCH_FOCUSES order is the tie-break, and sort is stable, so a filtered
	// pass keeps the same order mobilityFocus would pick with.
	const ranked = STRETCH_FOCUSES.filter((f) => (votes.get(f) ?? 0) > 0).sort(
		(a, b) => (votes.get(b) ?? 0) - (votes.get(a) ?? 0),
	);
	const primary = ranked[0] ?? 'general';
	const secondary =
		ranked[1] ?? STRETCH_FOCUSES.find((f) => f !== 'general' && f !== primary) ?? primary;
	return { primary, secondary };
}

/* ---------------- finer stretch parts, chosen by the runner (17b) ---------------- */

/**
 * The finer parts a drill stretches, folded to the stretch vocabulary from the
 * drill's own targets, through the same body-part map the workout filter uses. A
 * hold that names several muscles (a hip flexor hold that also reaches the
 * rectus femoris) files under each part it works.
 */
export function stretchPartsForDrill(name: string): StretchPart[] {
	const drill = findDrill(name);
	if (!drill) return [];
	return stretchPartsForTerms(drill.targets);
}

/**
 * The isolating holds added to the library for the parts whose own holds cannot
 * make a disjoint anchor pair. A part's two anchors must share no target, or a
 * single part anchoring every session would run one muscle past the weekly
 * plateau (17b); the leg parts in the library all share their headline muscle, so
 * each gets one added hold that names a different muscle of the same part. Each
 * is a real, runnable hold and cites the stretch library it extends.
 */
export const ADDED_HOLDS: string[] = [
	'Side-lying vastus lateralis stretch',
	'Seated hamstring stretch with leg rotation',
	'Standing gracilis stretch',
	'Soleus wall stretch',
	'Couch stretch for the hip flexors',
	'Corner chest stretch',
];

/**
 * The static holds the part routines draw from: the classic roaming order plus
 * the added isolating holds. Movement drills stay out, since they are warm-up
 * work and never count toward the static dose.
 */
export const STRETCH_HOLD_POOL: string[] = [...ROAMING_ORDER, ...ADDED_HOLDS];

/** Every static hold that works a part, in library order. */
export const STRETCH_PART_HOLDS: Record<StretchPart, string[]> = (() => {
	const out = {} as Record<StretchPart, string[]>;
	for (const part of STRETCH_PARTS) {
		out[part] = STRETCH_HOLD_POOL.filter((name) => stretchPartsForDrill(name).includes(part));
	}
	return out;
})();

/**
 * The two signature holds a part anchors on. Both work the part and share no
 * canonical target with each other, so the part's weekly dose splits across two
 * muscles and stays under the static plateau even when one part anchors every
 * session. Where the library cannot give a disjoint pair the added hold fills the
 * gap; a hold that reaches across parts (the glute hold that also opens the hip)
 * is used only where it keeps the pair disjoint.
 */
export const STRETCH_PART_ANCHORS: Record<StretchPart, string[]> = {
	quads: ['Standing quad stretch', 'Side-lying vastus lateralis stretch'],
	hamstrings: ['Standing hamstring stretch', 'Seated hamstring stretch with leg rotation'],
	glutes: ['Seated glute figure-4 stretch', 'Standing cross-over abductor stretch'],
	calves: ['Standing straight-knee calf stretch', 'Soleus wall stretch'],
	adductors: ['Seated butterfly adductor stretch', 'Standing gracilis stretch'],
	hips: ['Hip flexor stretch', 'Couch stretch for the hip flexors'],
	chest: ['Doorway chest stretch', 'Corner chest stretch'],
	back: ['Kneeling lat stretch', 'Neck side bend (upper trapezius stretch)'],
	shoulders: ['Cross-body shoulder stretch', 'Neck side bend (upper trapezius stretch)'],
};

/** Two dynamic loosen-up drills per part, run before the holds. */
export const STRETCH_PART_DYNAMIC: Record<StretchPart, string[]> = {
	quads: ['High knees', 'Leg swings (front to back)'],
	hamstrings: ['Leg swings (front to back)', 'Straight-leg runs'],
	glutes: ['Walking hip openers', 'Hip circles'],
	calves: ['Ankling', 'Ankle rocks'],
	adductors: ['Leg swings (side to side)', 'Carioca'],
	hips: ['Hip circles', 'Walking hip openers'],
	chest: ['Arm circles', 'Cat-cow'],
	back: ['Cat-cow', 'Thoracic rotations (quadruped t-spine)'],
	shoulders: ['Arm circles', 'Thoracic rotations (quadruped t-spine)'],
};

/** The area name a part-based session title carries. */
export const STRETCH_PART_TITLE: Record<StretchPart, string> = {
	quads: 'Quads',
	hamstrings: 'Hamstrings',
	glutes: 'Glutes',
	calves: 'Calves',
	adductors: 'Adductors',
	hips: 'Hips and hip flexors',
	chest: 'Chest',
	back: 'Back and lats',
	shoulders: 'Shoulders',
};

/** The same parts, phrased to sit inside a sentence. */
export const STRETCH_PART_PHRASE: Record<StretchPart, string> = {
	quads: 'your quads',
	hamstrings: 'your hamstrings',
	glutes: 'your glutes',
	calves: 'your calves',
	adductors: 'your inner thighs',
	hips: 'your hips and hip flexors',
	chest: 'your chest',
	back: 'your back and lats',
	shoulders: 'your shoulders',
};

/** The most parts a session's badge names, so it reads at a glance. */
export const PART_BADGE_MAX = 3;

/**
 * The badge a mobility session carries: the parts its holds cover, named in the
 * session's own vocabulary, the anchor part first, joined with " + ". Capped at
 * three the way the strength lean pill is, so a badge never becomes a sentence;
 * a session that covers more parts still runs every one of their holds, the
 * badge just names the leading ones. The session title stays the plain
 * "Mobility", so a roaming stretch from another part can never make it a lie.
 */
export function stretchPartsBadge(parts: readonly StretchPart[]): string {
	const seen: StretchPart[] = [];
	for (const part of parts) if (!seen.includes(part)) seen.push(part);
	return seen.slice(0, PART_BADGE_MAX).map((part) => STRETCH_PART_TITLE[part]).join(' + ');
}

/**
 * The parts the runner selected in onboarding, all that apply, in vocabulary
 * order. Undefined when nothing was selected, which is the signal to keep the
 * older vote-driven focus so an existing plan does not change.
 */
export function selectedStretchParts(baseline: Baseline): StretchPart[] | undefined {
	const selected = baseline.stretchParts;
	if (!selected || selected.length === 0) return undefined;
	const chosen = STRETCH_PARTS.filter((part) => selected.includes(part));
	return chosen.length > 0 ? chosen : undefined;
}

/** Niggle keywords and the finer parts each points at, a named niggle counting most. */
export const NIGGLE_PARTS: { keyword: string; parts: StretchPart[] }[] = [
	{ keyword: 'knee', parts: ['hips', 'quads'] },
	{ keyword: 'itb', parts: ['glutes', 'hips'] },
	{ keyword: 'iliotibial', parts: ['glutes', 'hips'] },
	{ keyword: 'hip', parts: ['hips'] },
	{ keyword: 'glute', parts: ['glutes'] },
	{ keyword: 'piriformis', parts: ['glutes'] },
	{ keyword: 'groin', parts: ['adductors'] },
	{ keyword: 'hamstring', parts: ['hamstrings'] },
	{ keyword: 'calf', parts: ['calves'] },
	{ keyword: 'calves', parts: ['calves'] },
	{ keyword: 'achilles', parts: ['calves'] },
	{ keyword: 'quad', parts: ['quads'] },
	{ keyword: 'ankle', parts: ['calves'] },
	{ keyword: 'foot', parts: ['calves'] },
	{ keyword: 'plantar', parts: ['calves'] },
	{ keyword: 'shin', parts: ['calves'] },
	{ keyword: 'back', parts: ['back'] },
	{ keyword: 'neck', parts: ['shoulders', 'back'] },
	{ keyword: 'shoulder', parts: ['shoulders'] },
	{ keyword: 'posture', parts: ['back', 'chest'] },
	{ keyword: 'chest', parts: ['chest'] },
];

/** Terrain and the finer parts it loads. */
export const TERRAIN_PARTS: Record<TerrainPreference, StretchPart[]> = {
	hilly: ['calves', 'hamstrings'],
	flat: ['calves'],
	mixed: ['hips', 'glutes'],
};

/** Sports and the finer parts each points at, a lighter signal than a niggle. */
export const ACTIVITY_PARTS: { keyword: string; parts: StretchPart[] }[] = [
	{ keyword: 'bike', parts: ['hips', 'glutes'] },
	{ keyword: 'cycle', parts: ['hips', 'glutes'] },
	{ keyword: 'soccer', parts: ['hamstrings', 'quads'] },
	{ keyword: 'football', parts: ['hamstrings', 'quads'] },
	{ keyword: 'rugby', parts: ['hamstrings', 'quads'] },
	{ keyword: 'run', parts: ['hamstrings', 'calves'] },
	{ keyword: 'swim', parts: ['shoulders', 'back'] },
	{ keyword: 'row', parts: ['back', 'shoulders'] },
	{ keyword: 'tennis', parts: ['shoulders', 'chest'] },
	{ keyword: 'climb', parts: ['back', 'shoulders'] },
];

/** The vote each selected part carries: a niggle three, the terrain two, a sport one. */
export function mobilityPartVotes(baseline: Baseline): Map<StretchPart, number> {
	const votes = new Map<StretchPart, number>();
	const add = (parts: StretchPart[], weight: number) =>
		parts.forEach((p) => votes.set(p, (votes.get(p) ?? 0) + weight));

	const niggles = (baseline.niggles ?? '').toLowerCase();
	for (const { keyword, parts } of NIGGLE_PARTS) if (niggles.includes(keyword)) add(parts, 3);

	if (baseline.terrain) add(TERRAIN_PARTS[baseline.terrain], 2);

	const activities = [
		...(baseline.crossTraining ?? []),
		...(baseline.crossTrainingSchedule ?? []).map((s) => s.activity),
		baseline.customActivity ?? '',
	]
		.join(' ')
		.toLowerCase();
	for (const { keyword, parts } of ACTIVITY_PARTS) if (activities.includes(keyword)) add(parts, 1);

	return votes;
}

/**
 * The selected parts ordered by the runner's own answers: the part with the most
 * votes anchors first, ties kept in vocabulary order, and a part with no votes
 * sits after the voted ones. This is the order the anchor rotates through, so the
 * niggle, terrain and activity votes still decide which part anchors first (17b).
 */
export function orderStretchParts(parts: StretchPart[], baseline: Baseline): StretchPart[] {
	const votes = mobilityPartVotes(baseline);
	return [...parts].sort((a, b) => (votes.get(b) ?? 0) - (votes.get(a) ?? 0));
}

/** A part's anchor holds, each at the week's set count (17b). */
export function partAnchorHolds(part: StretchPart, rounds: number = HOLD_ROUNDS): Drill[] {
	return STRETCH_PART_ANCHORS[part]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.map((d) => ({ ...d, rounds }));
}

/** The distinct anchor holds for a set of covered parts, in part order. */
export function partAnchorNames(parts: readonly StretchPart[]): string[] {
	return [...new Set(parts.flatMap((part) => STRETCH_PART_ANCHORS[part]))];
}

/** A hold's length in seconds, or 0 for a name the library does not carry. */
export function holdDurationSec(name: string): number {
	return findDrill(name)?.durationSec ?? 0;
}

/** The time a covered session's holds run at one round, with room for the roam. */
export function holdSecondsAtOneRound(parts: readonly StretchPart[]): number {
	const anchorSec = partAnchorNames(parts).reduce(
		(sum, name) => sum + (findDrill(name)?.durationSec ?? 0),
		0,
	);
	return anchorSec + ROAM_HOLD_SEC;
}

/**
 * Add the one-round seconds a set of holds spends on each target to the map, for
 * the weekly budget check. A movement drill holds nothing, so it adds nothing.
 */
export function holdSecondsByTarget(perTarget: Map<string, number>, names: Iterable<string>): void {
	for (const name of names) {
		addHoldDose(perTarget, name, findDrill(name)?.durationSec ?? 0);
	}
}

/**
 * The parts a session covers: its anchor part, plus enough of the other selected
 * parts that the week's composed sessions cover them all, and one more on the
 * longer session of a week with room. So a session covering more parts runs
 * longer, a week with few sessions spreads the selection across longer sessions,
 * and the anchor part still leads every session it covers (17b: the weekly
 * distribution is free). When the selection cannot top the session up (a single
 * selected part) the rest comes from the wider part list, so the length can
 * still vary.
 */
export function sessionCoverage(
	order: StretchPart[],
	index: number,
	perWeek: number,
	composedCount: number,
	pool: readonly StretchPart[] = STRETCH_PARTS,
): StretchPart[] {
	const n = order.length;
	if (n === 0) return [];
	const anchor = order[index % n]!;
	const perSession = composedCount > 0 ? Math.ceil(n / composedCount) : n;
	const long = perWeek >= 2 && index % 2 === 1;
	const want = Math.max(1, perSession + (long ? 1 : 0));
	const out: StretchPart[] = [anchor];
	const others = order.filter((p) => p !== anchor);
	for (let k = 0; k < others.length && out.length < Math.min(want, n); k++) {
		const part = others[(index + k) % others.length]!;
		if (!out.includes(part)) out.push(part);
	}
	if (out.length < want) {
		const rest = pool.filter((p) => !out.includes(p));
		for (let k = 0; k < rest.length && out.length < want; k++) {
			const part = rest[(index + k) % rest.length]!;
			if (!out.includes(part)) out.push(part);
		}
	}
	return out;
}

/**
 * One part-based session's routine: the anchor part's two dynamic drills, then
 * the anchor holds of every covered part at the session's set count, then the
 * roaming hold when there is one. A hold shared by two covered parts runs once.
 * Each covered part keeps its full 17b dose; the rotation only changes which
 * parts a session covers, never the dose they get.
 */
export function partSessionRoutine(
	anchor: StretchPart,
	covered: StretchPart[],
	roaming: string | undefined,
	rounds: number = HOLD_ROUNDS,
): Drill[] {
	const dynamic = STRETCH_PART_DYNAMIC[anchor]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.slice(0, 2);
	const anchorNames = partAnchorNames(covered);
	const holds = [...anchorNames, ...(roaming ? [roaming] : [])]
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.map((d) => ({ ...d, rounds }));
	return [...dynamic, ...holds];
}

/* ------------------- run warm-up and cool-down rotation ------------------ */

/**
 * The dynamic drills a run warm-up can rotate through. The pool is the warm-up
 * drills the library carries plus the dynamic joint-mobility drills, minus the
 * banded drills that need equipment, so every run can warm up from it anywhere.
 */
export const WARMUP_ROTATION_POOL: string[] = (() => {
	const equipment = new Set(['Monster walks (banded)', 'Clamshells (banded)', 'Lateral band walk']);
	const seen = new Set<string>();
	const out: string[] = [];
	for (const drill of [...WARMUP_DRILLS.slice(1), ...DYNAMIC_DRILLS]) {
		if (equipment.has(drill.name) || seen.has(drill.name)) continue;
		seen.add(drill.name);
		out.push(drill.name);
	}
	return out;
})();

/** The cool-down stretches: the whole static hold library, one order. */
export const COOLDOWN_ROTATION_POOL: string[] = ROAMING_ORDER;

/** The warm-up block keeps five drills; the cool-down block keeps four. */
export const WARMUP_DRILL_COUNT = 5;
export const COOLDOWN_DRILL_COUNT = 4;
/** The cool-down holds run 40 seconds each, as they always have. */
export const COOLDOWN_DRILL_SEC = 40;

/** A window of `count` names from the pool, starting at the hashed offset. */
function poolWindow(pool: string[], count: number, start: number): string[] {
	const out: string[] = [];
	for (let i = 0; i < count && i < pool.length; i++) out.push(pool[(start + i) % pool.length]!);
	return out;
}

/** Resolve a name window to drills, keeping the block's own duration and count. */
function drillsFrom(names: string[], durationSec: number): Drill[] {
	return names
		.map((name) => findDrill(name))
		.filter((d): d is Drill => Boolean(d))
		.map((d) => ({ ...d, durationSec, rounds: 1 }));
}

/**
 * The run warm-up drills for one session: a fixed count of dynamic drills from
 * the pool, chosen by a stable hash of the plan seed, the week and the session
 * index. Each drill takes the block's own duration, so the warm-up carries the
 * same number of drills for the same total time; only which drills change.
 */
export function rotatedWarmup(
	seed: string | number,
	week: number,
	index: number,
	durationSec: number,
): Drill[] {
	const start = stableHash(seed, week, index) % WARMUP_ROTATION_POOL.length;
	return drillsFrom(poolWindow(WARMUP_ROTATION_POOL, WARMUP_DRILL_COUNT, start), durationSec);
}

/**
 * The run cool-down stretches for one session: a fixed count of static holds
 * from the whole library, chosen by the same stable hash, each at 40 seconds,
 * so the cool-down keeps its count and its total time and only the stretches
 * change.
 */
export function rotatedCooldown(seed: string | number, week: number, index: number): Drill[] {
	const start = stableHash(seed, week, index) % COOLDOWN_ROTATION_POOL.length;
	return drillsFrom(
		poolWindow(COOLDOWN_ROTATION_POOL, COOLDOWN_DRILL_COUNT, start),
		COOLDOWN_DRILL_SEC,
	);
}
