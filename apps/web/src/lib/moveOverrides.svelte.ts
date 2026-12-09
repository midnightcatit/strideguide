/**
 * Per-session strength-move swaps, keyed by the prescribed move name and holding
 * the chosen move name. The server is the source of truth, so a swap follows the
 * runner across devices, the way started and skipped do; this is a per-session
 * cache and an optimistic local update. Every surface that shows a strength move
 * reads it here, so one swap shows everywhere.
 */
import { api } from './api';
import { createSessionStateStore } from './sessionState.svelte';
import type { MoveOverrides } from '@strideguide/shared/plan';

const store = createSessionStateStore<MoveOverrides>({
	key: 'sg:moveOverrides',
	write: (id, overrides) => api.setSessionMoveOverrides(id, overrides),
	unset: (id) => api.setSessionMoveOverrides(id, {}),
});

export function hydrateMoveOverrides(
	entries: { sessionId: string; overrides: MoveOverrides }[],
): void {
	store.hydrate(entries.map((e) => ({ id: e.sessionId, value: e.overrides ?? {} })));
}

/** This session's swaps, keyed by prescribed move name. Empty when it has none. */
export function getMoveOverrides(id: string): MoveOverrides {
	return store.get(id) ?? {};
}

/** The move to show for a prescribed move in this session, after its swaps. */
export function moveNameFor(id: string, prescribed: string): string {
	return store.get(id)?.[prescribed] ?? prescribed;
}

/**
 * Swap a move for this session only. Choosing the prescribed move back clears the
 * swap. The store is optimistically updated and the move is written to the server
 * without blocking the UI.
 */
export function setMoveOverride(id: string, prescribed: string, chosen: string): void {
	const next = { ...(store.get(id) ?? {}) };
	if (chosen === prescribed) delete next[prescribed];
	else next[prescribed] = chosen;
	if (Object.keys(next).length) store.set(id, next);
	else store.clear(id);
}

export function clearMoveOverrides(id: string): void {
	if (!store.has(id)) return;
	store.clear(id);
}
