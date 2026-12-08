import { describe, expect, it } from 'vitest';
import type { ClientSession } from './plan';
import { sessionMoveLine, sessionMoves } from './sessionMoves';

function session(over: Partial<ClientSession>): ClientSession {
	return {
		id: 's1',
		day: 0,
		slot: null,
		modality: 'running',
		type: 'easy',
		title: null,
		purpose: null,
		prescription: {},
		durationMin: null,
		...over,
	};
}

describe('sessionMoves', () => {
	it('reads a strength session from its circuit, not the shared warm-up drills', () => {
		const s = session({
			modality: 'strength',
			prescription: {
				blocks: [
					{ machine: 'Leg press', sets: [{ reps: 10, weightKg: 0 }] },
					{ machine: 'Leg curl', sets: [{ reps: 10, weightKg: 0 }] },
				],
				workout: {
					blocks: [
						{ repeat: 1, label: 'Warm-up', steps: [{ kind: 'warmup', label: 'Leg swings' }] },
						{
							repeat: 1,
							label: 'Circuit',
							steps: [
								{ kind: 'work', label: 'Leg press', machine: 'Leg press' },
								{ kind: 'work', label: 'Leg curl', machine: 'Leg curl' },
							],
						},
					],
				},
			},
		});
		expect(sessionMoves(s)).toEqual(['Leg press', 'Leg curl']);
	});

	it('reads a run as its segments: a drills-only block keeps its own name', () => {
		const s = session({
			prescription: {
				workout: {
					blocks: [
						{ repeat: 1, label: 'Dynamic warm-up', steps: [{ kind: 'warmup', label: 'Leg swings' }] },
						{ repeat: 1, steps: [{ kind: 'work', label: 'Easy run', distanceM: 5000 }] },
						{ repeat: 1, label: 'Cool-down stretches', steps: [{ kind: 'cooldown', label: 'Calf stretch' }] },
					],
				},
			},
		});
		expect(sessionMoves(s)).toEqual(['Dynamic warm-up', 'Easy run', 'Cool-down stretches']);
	});

	it('reads a mobility session from its named steps, dropping rest cards', () => {
		const s = session({
			modality: 'mobility',
			prescription: {
				workout: {
					blocks: [
						{
							repeat: 1,
							steps: [
								{ kind: 'work', label: 'Standing quad stretch' },
								{ kind: 'rest', label: 'Rest' },
								{ kind: 'work', label: 'Standing quad stretch' },
								{ kind: 'work', label: 'Calf stretch' },
							],
						},
					],
				},
			},
		});
		expect(sessionMoves(s)).toEqual(['Standing quad stretch', 'Calf stretch']);
	});

	it('falls back to the caller line when a session carries no moves', () => {
		const s = session({ modality: 'cross-train', prescription: { summary: 'Bike, easy.' } });
		expect(sessionMoves(s)).toEqual([]);
		expect(sessionMoveLine(s, 'Cross')).toBe('Cross');
	});
});
