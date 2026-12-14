/**
 * Run-session variety and the derived session name (research/wave-15).
 *
 * Three pure, deterministic decisions live here, all grounded in
 * research/wave-15/runna-teardown.md:
 *
 *  - which family a quality slot draws from, by phase and terrain (section 7.1);
 *  - what character a long run carries, by phase (section 7.1);
 *  - how a session reads its own name from its recorded structure (section 7.2).
 *
 * The engine calls the two decisions and records the session's structure on the
 * prescription; `runSessionTitle` turns that recorded structure into a name at
 * render. The name is derived, never stored, so it cannot go stale when the
 * prescription changes, and a stored title is only the fallback for a plan built
 * before the structure was recorded.
 *
 * Nothing here imports a runtime module, so the decisions are cheap to test.
 */
import type {
	LongRunCharacter,
	RunFamily,
	RunVariety,
	SessionArchetype,
	TerrainPreference,
} from '../types';

/** The family a quality slot falls back to when the profile allows nothing else. */
const FALLBACK_FAMILY: RunFamily = 'tempo';

/**
 * Hills are only in play on hilly terrain: a flat plan does not invent them, and
 * terrain left unset reads as no hill signal rather than a hill one
 * (research/wave-15, section 7.1; the same gate the engine always used).
 */
export function hillsEligible(terrain?: TerrainPreference): boolean {
	return terrain === 'hilly';
}

/**
 * The quality families a profile may draw from, read from its allowed session
 * types and the runner's terrain. Tempo work carries the continuous and cruise
 * families, interval work the threshold and short-rep families, and a race goal
 * adds goal-pace work and the one time trial. Fartlek rides with the tempo work.
 */
export function allowedQualityFamilies(
	sessionTypes: readonly string[],
	terrain?: TerrainPreference,
): RunFamily[] {
	const has = (t: string) => sessionTypes.includes(t);
	const tempoWork = has('tempo') || has('threshold');
	const intervalWork = has('interval') || has('threshold');
	const out: RunFamily[] = [];
	if (tempoWork) out.push('tempo', 'cruise', 'fartlek');
	if (intervalWork) out.push('interval', 'reps');
	if (has('hills') && hillsEligible(terrain)) out.push('hills');
	if (has('race')) out.push('race-pace', 'time-trial');
	return out;
}

/** The inputs the quality rotation reads. */
export interface QualityRotation {
	/** The week's phase: base, build, peak or taper. */
	phase: string;
	/** Which quality day of the week this is, 0 for the first. */
	slot: number;
	/** How many weeks of the phase come before this one, 0 for the first. */
	weekInPhase: number;
	/** The families the profile permits here, from allowedQualityFamilies. */
	allowed: readonly RunFamily[];
	/** True on the plan's one time-trial week. */
	timeTrialWeek?: boolean;
}

/**
 * The family a quality slot draws, by phase (research/wave-15, section 7.1). The
 * frequency is untouched: this only changes which type fills a slot the plan
 * already schedules. Base introduces hills and tempo, build runs tempo and
 * threshold intervals, peak sharpens with race pace and short reps, and the
 * taper keeps one short, sharp session. A family the profile does not allow is
 * skipped for the next one in the phase's order.
 */
export function qualityFamilyFor(rotation: QualityRotation): RunFamily {
	const { phase, slot, weekInPhase, allowed, timeTrialWeek } = rotation;
	if (timeTrialWeek && allowed.includes('time-trial')) return 'time-trial';
	const list = qualityList(phase, slot, allowed);
	if (list.length === 0) return allowed[0] ?? FALLBACK_FAMILY;
	// The first week of a phase (weekInPhase 0) opens on the head of the list, so
	// a base week the profile leaves plain stays a tempo, as it always did.
	const start = Math.max(0, weekInPhase - 1);
	return firstAllowed(list, start, allowed);
}

/** The phase's quality order, per slot. Empty when the phase carries no slot. */
function qualityList(phase: string, slot: number, allowed: readonly RunFamily[]): RunFamily[] {
	switch (phase) {
		case 'base':
			if (slot > 0) return [];
			return allowed.includes('hills')
				? ['tempo', 'hills', 'fartlek']
				: ['tempo', 'tempo', 'tempo', 'fartlek'];
		case 'build':
			return slot === 0 ? ['cruise', 'tempo', 'fartlek'] : ['interval', 'race-pace'];
		case 'peak':
			return slot === 0 ? ['race-pace', 'cruise'] : ['reps', 'interval'];
		case 'taper':
			return slot > 0 ? [] : ['fartlek', 'interval', 'tempo'];
		default:
			return [];
	}
}

/** The first family in `list` from `start` that the profile allows, wrapping once. */
function firstAllowed(
	list: readonly RunFamily[],
	start: number,
	allowed: readonly RunFamily[],
): RunFamily {
	for (let i = 0; i < list.length; i++) {
		const family = list[(start + i) % list.length]!;
		if (allowed.includes(family)) return family;
	}
	return allowed[0] ?? FALLBACK_FAMILY;
}

/** The inputs the long-run character reads. */
export interface LongRunCharacterInput {
	/** The week's phase. */
	phase: string;
	/** How many weeks of the phase come before this one, 0 for the first. */
	weekInPhase: number;
	/** True on the taper's short race-pace rehearsal week. */
	raceRehearsalWeek?: boolean;
}

/**
 * What a long run does, by phase (research/wave-15, section 7.1). Base is mostly
 * plain with an occasional progression, build alternates a progressive long run
 * with an easy one, peak alternates progression and race pace, and the taper
 * keeps one short race-pace rehearsal and plain running the rest.
 */
export function longRunCharacterFor(input: LongRunCharacterInput): LongRunCharacter {
	const { phase, weekInPhase, raceRehearsalWeek } = input;
	switch (phase) {
		case 'base':
			// A progression every third week once the base has a few weeks in it.
			return weekInPhase >= 2 && (weekInPhase - 2) % 3 === 0 ? 'progressive' : 'unstructured';
		case 'build':
			return weekInPhase % 2 === 1 ? 'progressive' : 'unstructured';
		case 'peak':
			return weekInPhase % 2 === 0 ? 'progressive' : 'race-pace';
		case 'taper':
			return raceRehearsalWeek ? 'race-pace' : 'unstructured';
		default:
			return 'unstructured';
	}
}

/** The family a shaped (model-chosen) archetype stands for. */
export function familyForArchetype(archetype: string): RunFamily {
	switch (archetype) {
		case 'hills':
			return 'hills';
		case 'interval':
			return 'interval';
		case 'race-pace':
			return 'race-pace';
		case 'fartlek':
			return 'fartlek';
		case 'strides':
			return 'strides';
		case 'long':
			return 'long';
		case 'easy':
			return 'easy';
		case 'recovery':
			return 'recovery';
		default:
			return 'tempo';
	}
}

/** The archetype a family maps to, so intensity, icon and reason stay honest. */
export function qualityArchetype(family: RunFamily): SessionArchetype {
	switch (family) {
		case 'hills':
			return 'hills';
		case 'fartlek':
			return 'fartlek';
		case 'race-pace':
			return 'race-pace';
		case 'strides':
			return 'strides';
		case 'long':
			return 'long';
		case 'easy':
			return 'easy';
		case 'recovery':
			return 'recovery';
		case 'tempo':
		case 'cruise':
			return 'tempo';
		default:
			// The interval work, threshold and VO2 alike, and the time trial.
			return 'interval';
	}
}

/** A plain duration label, e.g. 360 -> "6 min", 90 -> "90 sec". */
function timeLabel(sec: number): string {
	if (sec >= 60 && sec % 60 === 0) return `${sec / 60} min`;
	if (sec >= 60) return `${Math.floor(sec / 60)} min ${sec % 60} sec`;
	return `${sec} sec`;
}

/** A time-trial distance label, e.g. 5000 -> "5K", 3000 -> "3K", 2500 -> "2.5 km". */
export function timeTrialLabel(repM: number): string {
	if (repM >= 1000 && repM % 1000 === 0) return `${repM / 1000}K`;
	if (repM >= 1000) return `${(repM / 1000).toFixed(1)} km`;
	return `${Math.round(repM)} m`;
}

/** The phase or terrain modifier a name may open with, at most one. */
function modifier(variety: RunVariety): string {
	if (variety.terrain === 'hilly') return 'Hilly';
	if (variety.phase === 'taper') return 'Taper';
	return '';
}

/** The long run's name from its character, e.g. "Hilly progressive long run". */
function longRunName(variety: RunVariety): string {
	const mod = modifier(variety);
	switch (variety.character) {
		case 'progressive':
			return mod ? `${mod} progressive long run` : 'Progression long run';
		case 'race-pace':
			return mod ? `${mod} race pace long run` : 'Race pace long run';
		default:
			return mod ? `${mod} long run` : 'Long run';
	}
}

/** A cruise-interval name, e.g. "Cruise intervals 4 x 6 min". */
function cruiseName(variety: RunVariety): string {
	if (variety.reps && variety.repSec) {
		return `Cruise intervals ${variety.reps} x ${timeLabel(variety.repSec)}`;
	}
	if (variety.reps && variety.repM) {
		return `Cruise intervals ${variety.reps} x ${variety.repM} m`;
	}
	return 'Cruise intervals';
}

/**
 * The session's name, read from the structure recorded on its prescription
 * (research/wave-15, section 7.2). The scheme is
 * `[phase or terrain] + [character] + [family] + [rep distance or count]`, and
 * the family word is always present, so a name is never a bare number.
 *
 * Returns null for a session with no recorded structure (an older plan) or a
 * family that should keep its own stored title (an easy run without strides), so
 * the interface can fall back.
 */
export function runSessionTitle(prescription: { variety?: RunVariety | null }): string | null {
	const variety = prescription.variety;
	if (!variety) return null;
	const mod = modifier(variety);
	switch (variety.family) {
		case 'long':
			return longRunName(variety);
		case 'tempo':
			return variety.repM ? `Tempo ${variety.repM}` : 'Tempo run';
		case 'cruise':
			return cruiseName(variety);
		case 'interval':
			return variety.repM ? `${variety.repM} m repeats` : 'Intervals';
		case 'reps':
			return variety.reps && variety.repM
				? `Short reps ${variety.reps} x ${variety.repM} m`
				: 'Short reps';
		case 'hills':
			return variety.reps && variety.repM
				? `Hill reps ${variety.reps} x ${variety.repM} m`
				: 'Hill reps';
		case 'fartlek':
			return mod ? `${mod} fartlek` : 'Fartlek';
		case 'race-pace':
			return variety.reps && variety.repM
				? `Race pace ${variety.reps} x ${variety.repM} m`
				: 'Race pace';
		case 'time-trial':
			return variety.repM ? `${timeTrialLabel(variety.repM)} time trial` : 'Time trial';
		case 'strides':
			return 'Strides';
		case 'easy':
			return variety.strides ? 'Easy run with strides' : null;
		default:
			return null;
	}
}
