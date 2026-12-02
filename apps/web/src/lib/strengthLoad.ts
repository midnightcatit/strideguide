/**
 * The log sheet's strength memory. Reads the remembered load per move, turns a
 * movement pattern and the runner's bodyweight into a plain starting point, and
 * writes back what was lifted so the next session prefills it. The rule maths
 * live in @strideguide/shared/plan; this file only holds state and wording.
 */

import {
	findMove,
	metRepTarget,
	recommendStartWeightKg,
	suggestedNextWeightKg,
} from '@strideguide/shared/plan';
import { ageFromBirthYear } from '@strideguide/shared/units';
import type { StrengthLoadEntry } from '@strideguide/shared/units';
import { api } from './api';
import { prefs } from './prefs.svelte';

/** Where a seeded weight came from, so the UI can word it honestly. */
export type LoadSource = 'memory' | 'progress' | 'recommendation' | 'none';

export interface LoadAdvice {
	/** The weight to seed the row with, in kg. Null when there is nothing to seed. */
	weightKg: number | null;
	source: LoadSource;
	/** The weight the runner last worked at, in kg, when they have one. */
	lastWeightKg?: number;
	/** The suggested next weight, in kg, when the 2-for-2 rule fires. */
	nextWeightKg?: number;
}

/** The remembered entry for a move, if the runner has one. */
export function rememberedLoad(machine: string): StrengthLoadEntry | undefined {
	return prefs.strengthLoads?.[machine];
}

/**
 * What to seed a move's row with: the weight the runner worked at last time, or,
 * once the 2-for-2 rule fires, the next step up; otherwise a start from the
 * move's pattern and the runner's bodyweight and age. Null when we have neither.
 */
export function loadAdviceFor(machine: string): LoadAdvice {
	const entry = rememberedLoad(machine);
	if (entry && entry.weightKg > 0) {
		if ((entry.hits ?? 0) >= 2) {
			const next = suggestedNextWeightKg(entry.weightKg);
			if (next != null) {
				return {
					weightKg: next,
					source: 'progress',
					lastWeightKg: entry.weightKg,
					nextWeightKg: next,
				};
			}
		}
		return { weightKg: entry.weightKg, source: 'memory', lastWeightKg: entry.weightKg };
	}
	const move = findMove(machine);
	const rec = move
		? recommendStartWeightKg(move.pattern, prefs.weightKg, ageFromBirthYear(prefs.birthYear))
		: null;
	if (rec != null) return { weightKg: rec, source: 'recommendation' };
	return { weightKg: null, source: 'none' };
}

/** A kg load as the number the input shows, rounded to a sensible gym step. */
export function displayWeight(kg: number): number {
	if (prefs.units === 'imperial') return Math.max(5, Math.round((kg * 2.20462) / 5) * 5);
	return Math.max(2.5, Math.round(kg / 2.5) * 2.5);
}

/** A kg load as text in the runner's units, e.g. "60 lb" or "27 kg". */
export function fmtWeight(kg: number): string {
	if (prefs.units === 'imperial') return `${Math.round(kg * 2.20462)} lb`;
	const v = Math.round(kg * 10) / 10;
	return `${v} kg`;
}

/**
 * The plain line under a move: where the seed came from, in the runner's units.
 * A start is a starting point they edit; a remembered weight is what they used
 * last time; a nudge names the bump the 2-for-2 rule read.
 */
export function loadAdviceNote(machine: string): string | null {
	const a = loadAdviceFor(machine);
	if (a.source === 'progress' && a.lastWeightKg != null && a.nextWeightKg != null) {
		return `You cleared the top twice at ${fmtWeight(a.lastWeightKg)}. Try about ${fmtWeight(a.nextWeightKg)} today.`;
	}
	if (a.source === 'memory' && a.lastWeightKg != null) {
		return `Last time you used ${fmtWeight(a.lastWeightKg)}.`;
	}
	if (a.source === 'recommendation' && a.weightKg != null) {
		return `Start around ${fmtWeight(a.weightKg)}: a weight you can do 10 clean reps of, the last two feeling hard.`;
	}
	return null;
}

/**
 * Remember what was lifted for each move: the working weight, the top set's
 * reps, the session effort, and the 2-for-2 streak. `countHits` is false on an
 * easy recovery session, so a light day never drives the load up. The store is
 * updated first and the server write is best-effort.
 */
export async function rememberStrengthLoads(
	sets: { machine: string; sets: { reps: number; weightKg: number }[] }[],
	opts: {
		rpe?: number | null;
		bandTop?: number | null;
		targetRpe?: [number, number] | null;
		countHits?: boolean;
	},
): Promise<void> {
	const loads: Record<string, StrengthLoadEntry> = { ...(prefs.strengthLoads ?? {}) };
	let changed = false;
	for (const block of sets) {
		if (!block.sets.length) continue;
		const topReps = Math.max(...block.sets.map((s) => s.reps));
		const topWeight = Math.max(...block.sets.map((s) => s.weightKg));
		if (topWeight <= 0) continue;
		const met =
			opts.countHits !== false && opts.bandTop != null
				? metRepTarget({
						reps: topReps,
						bandTop: opts.bandTop,
						rpe: opts.rpe,
						targetRpe: opts.targetRpe,
					})
				: false;
		const prev = loads[block.machine];
		loads[block.machine] = {
			weightKg: topWeight,
			reps: topReps,
			...(opts.rpe != null ? { rpe: opts.rpe } : {}),
			hits: met ? (prev?.hits ?? 0) + 1 : 0,
			at: new Date().toISOString(),
		};
		changed = true;
	}
	if (!changed) return;
	prefs.strengthLoads = loads;
	try {
		await api.putSettings({ strengthLoads: loads });
	} catch {
		// Best effort; the in-memory store is already updated.
	}
}
