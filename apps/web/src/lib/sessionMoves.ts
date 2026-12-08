/**
 * The move list a session card shows as its subtitle, one line for every
 * modality, so a mobility, run or walk card carries the same subtitle a
 * strength card does. Kept pure so the rule is cheap to test.
 */

import type { ClientSession } from './plan';

/**
 * The named moves of a session, in order and deduplicated.
 *
 * A strength session's own moves are its circuit, read from the prescription's
 * blocks: the workout also carries the shared warm-up and cool-down drills, and
 * those are not the session's moves. Every other modality reads the named steps
 * of its workout. A run reads as its segments: a block that is only warm-up or
 * cool-down drills contributes the block's name instead of each drill under it.
 * Rest cards are never moves, so they are left out.
 */
export function sessionMoves(session: ClientSession): string[] {
	const p = session.prescription ?? {};
	const out: string[] = [];
	const seen = new Set<string>();
	const add = (name?: string) => {
		const t = name?.trim();
		if (!t || seen.has(t)) return;
		seen.add(t);
		out.push(t);
	};

	if (session.modality === 'strength') {
		for (const block of p.blocks ?? []) add(block.machine);
		if (!out.length) {
			for (const block of p.workout?.blocks ?? []) {
				for (const s of block.steps) if (s.kind === 'work') add(s.machine ?? s.label);
			}
		}
		return out;
	}

	for (const block of p.workout?.blocks ?? []) {
		const steps = block.steps.filter((s) => s.kind !== 'rest');
		const drillsOnly = steps.length > 0 && steps.every((s) => s.kind === 'warmup' || s.kind === 'cooldown');
		if (session.modality === 'running' && drillsOnly && block.label) {
			add(block.label);
			continue;
		}
		for (const s of steps) add(s.machine ?? s.label);
	}
	return out;
}

/**
 * The card's move subtitle: the moves joined with a middle dot, or a short
 * fallback when the session carries none, so the line is never empty. The
 * caller passes the fallback it fits (the session's focus, else its category).
 */
export function sessionMoveLine(session: ClientSession, fallback: string): string {
	const moves = sessionMoves(session);
	return moves.length ? moves.join(' · ') : fallback;
}
