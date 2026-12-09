import { describe, expect, it } from 'vitest';
import {
	applyMoveOverride,
	applyMoveOverrides,
	applyMoveOverridesToSets,
	resolveMoveName,
	stepMoveName,
	type MoveOverrides,
} from './move-overrides';
import type { StructuredWorkout } from '../types';

const override: MoveOverrides = { 'Leg press': 'Goblet squat' };

function workout(): StructuredWorkout {
	return {
		blocks: [
			{ repeat: 1, label: 'Warm-up', steps: [{ kind: 'warmup', label: 'Leg swings' }] },
			{
				repeat: 1,
				label: 'Circuit',
				steps: [
					{ kind: 'work', label: 'Leg press', machine: 'Leg press', sets: 1, reps: 10 },
					{ kind: 'rest', label: 'Rest', durationSec: 60 },
					{ kind: 'work', label: 'Leg curl', machine: 'Leg curl', sets: 1, reps: 10 },
				],
			},
		],
		estimatedDurationMin: 30,
	};
}

describe('resolveMoveName', () => {
	it('returns the chosen move when an override exists', () => {
		expect(resolveMoveName('Leg press', override)).toBe('Goblet squat');
	});

	it('returns the prescribed move when there is no override', () => {
		expect(resolveMoveName('Leg curl', override)).toBe('Leg curl');
	});

	it('returns the prescribed move for an empty or absent map', () => {
		expect(resolveMoveName('Leg press', {})).toBe('Leg press');
		expect(resolveMoveName('Leg press', null)).toBe('Leg press');
		expect(resolveMoveName('Leg press', undefined)).toBe('Leg press');
	});
});

describe('stepMoveName', () => {
	it('reads the machine as the move slot when present', () => {
		expect(stepMoveName({ label: 'Leg press', machine: 'Leg press' })).toBe('Leg press');
	});

	it('falls back to the label for a step with no machine', () => {
		expect(stepMoveName({ label: 'Rest' })).toBe('Rest');
	});
});

describe('applyMoveOverride', () => {
	it('renames the label and the machine to the chosen move', () => {
		const step = { kind: 'work' as const, label: 'Leg press', machine: 'Leg press', reps: 10 };
		const next = applyMoveOverride(step, override);
		expect(next.label).toBe('Goblet squat');
		expect(next.machine).toBe('Goblet squat');
		// Every other field is kept.
		expect(next.reps).toBe(10);
		expect(next.kind).toBe('work');
	});

	it('leaves a step the runner did not swap untouched', () => {
		const step = { label: 'Leg curl', machine: 'Leg curl' };
		expect(applyMoveOverride(step, override)).toBe(step);
	});

	it('never rewrites a step with no machine, such as a rest card or a drill', () => {
		const rest = { label: 'Rest', durationSec: 60 };
		expect(applyMoveOverride(rest, override)).toBe(rest);
	});

	it('rewrites a library move that carries no machine but a known label', () => {
		const step: { kind: 'work'; label: string; reps: number; machine?: string } = {
			kind: 'work',
			label: 'Plank',
			reps: 10,
		};
		const next = applyMoveOverride(step, { Plank: 'Goblet squat' });
		expect(next.label).toBe('Goblet squat');
		expect(next.machine).toBe('Goblet squat');
	});

	it('drops the old move cue when a move is replaced', () => {
		const step = {
			kind: 'work' as const,
			label: 'Leg press',
			machine: 'Leg press',
			note: 'Feel it in the quadriceps, glutes.',
		};
		expect(applyMoveOverride(step, override).note).toBeUndefined();
	});

	it('keeps the cue on a step the runner did not swap', () => {
		const step = {
			kind: 'work' as const,
			label: 'Leg curl',
			machine: 'Leg curl',
			note: 'Feel it in the hamstrings.',
		};
		expect(applyMoveOverride(step, override).note).toBe('Feel it in the hamstrings.');
	});
});

describe('applyMoveOverrides', () => {
	it('applies the override through every block and step', () => {
		const next = applyMoveOverrides(workout(), override);
		const circuit = next.blocks[1]!;
		expect(circuit.steps[0]!.machine).toBe('Goblet squat');
		expect(circuit.steps[0]!.label).toBe('Goblet squat');
		// A rest card and an untouched move stay as they were.
		expect(circuit.steps[1]!.label).toBe('Rest');
		expect(circuit.steps[2]!.machine).toBe('Leg curl');
		// The workout's own fields are kept.
		expect(next.estimatedDurationMin).toBe(30);
	});

	it('returns the same workout when there is nothing to override', () => {
		const w = workout();
		expect(applyMoveOverrides(w, {})).toBe(w);
		expect(applyMoveOverrides(w, null)).toBe(w);
	});

	it('lifts the rest after a plyometric replacement to the 90-second floor', () => {
		const w: StructuredWorkout = {
			blocks: [
				{
					repeat: 1,
					label: 'Circuit',
					steps: [
						{ kind: 'work', label: 'Leg press', machine: 'Leg press', sets: 1, reps: 10 },
						{ kind: 'rest', label: 'Rest', durationSec: 45 },
					],
				},
			],
		};
		const next = applyMoveOverrides(w, { 'Leg press': 'Jump squat' });
		expect(next.blocks[0]!.steps[1]!.durationSec).toBe(90);
	});

	it('leaves an ordinary rest unchanged after a non-plyometric swap', () => {
		const w: StructuredWorkout = {
			blocks: [
				{
					repeat: 1,
					label: 'Circuit',
					steps: [
						{ kind: 'work', label: 'Leg press', machine: 'Leg press', sets: 1, reps: 10 },
						{ kind: 'rest', label: 'Rest', durationSec: 45 },
					],
				},
			],
		};
		const next = applyMoveOverrides(w, override);
		expect(next.blocks[0]!.steps[1]!.durationSec).toBe(45);
	});
});

describe('applyMoveOverridesToSets', () => {
	it('renames the machine on a strength block list', () => {
		const sets = [
			{ machine: 'Leg press', sets: [{ reps: 10, weightKg: 0 }] },
			{ machine: 'Leg curl', sets: [{ reps: 10, weightKg: 0 }] },
		];
		const next = applyMoveOverridesToSets(sets, override);
		expect(next[0]!.machine).toBe('Goblet squat');
		expect(next[1]!.machine).toBe('Leg curl');
	});

	it('returns the same list when there is nothing to override', () => {
		const sets = [{ machine: 'Leg press', sets: [] }];
		expect(applyMoveOverridesToSets(sets, {})).toBe(sets);
	});
});
