import { describe, expect, it } from 'vitest';
import { findMove, moveAvailable } from './catalog';
import {
	AGE_NUDGE_FLOOR,
	AGE_NUDGE_START,
	START_STEP_KG,
	alternateMoves,
	metRepTarget,
	recommendStartWeightKg,
	roundToStep,
	suggestedNextWeightKg,
	twoForTwo,
} from './strength-load';

describe('recommendStartWeightKg', () => {
	it('seeds heavier for a squat or hinge than for a push or pull accessory', () => {
		const squat = recommendStartWeightKg('squat', 70)!;
		const hinge = recommendStartWeightKg('hinge', 70)!;
		const push = recommendStartWeightKg('push', 70)!;
		const pull = recommendStartWeightKg('pull', 70)!;
		expect(squat).toBeGreaterThan(push);
		expect(hinge).toBeGreaterThan(push);
		expect(pull).toBeGreaterThan(push);
	});

	it('seeds a lighter load for the lateral raise pattern than a leg press', () => {
		const legPress = findMove('Leg press')!;
		const lateralRaise = findMove('Rear delt / lateral raise machine')!;
		expect(recommendStartWeightKg(legPress.pattern, 70)!).toBeGreaterThan(
			recommendStartWeightKg(lateralRaise.pattern, 70)!,
		);
	});

	it('eases the seed down with age, floored', () => {
		const young = recommendStartWeightKg('squat', 70, 30)!;
		const older = recommendStartWeightKg('squat', 70, 60)!;
		expect(older).toBeLessThan(young);
		const veryOld = recommendStartWeightKg('squat', 70, 120)!;
		expect(veryOld).toBe(roundToStep(70 * 0.5 * AGE_NUDGE_FLOOR, START_STEP_KG));
	});

	it('is age neutral at or below the nudge start', () => {
		expect(recommendStartWeightKg('squat', 70, AGE_NUDGE_START)).toBe(
			recommendStartWeightKg('squat', 70, 30),
		);
	});

	it('returns null without bodyweight and for a pattern that takes no load', () => {
		expect(recommendStartWeightKg('squat', null)).toBeNull();
		expect(recommendStartWeightKg('squat', 0)).toBeNull();
		expect(recommendStartWeightKg('cardio', 70)).toBeNull();
		expect(recommendStartWeightKg('plyometric', 70)).toBeNull();
	});
});

describe('metRepTarget', () => {
	it('needs the top of the band and the target effort', () => {
		expect(metRepTarget({ reps: 10, bandTop: 10, rpe: 8, targetRpe: [7, 8] })).toBe(true);
		expect(metRepTarget({ reps: 9, bandTop: 10, rpe: 8, targetRpe: [7, 8] })).toBe(false);
		expect(metRepTarget({ reps: 10, bandTop: 10, rpe: 5, targetRpe: [7, 8] })).toBe(false);
		expect(metRepTarget({ reps: 10, bandTop: 10, rpe: null, targetRpe: [7, 8] })).toBe(false);
	});

	it('is enough to clear the reps when the session had no target effort', () => {
		expect(metRepTarget({ reps: 10, bandTop: 10 })).toBe(true);
	});
});

describe('suggestedNextWeightKg', () => {
	it('raises about five percent and never below one kg', () => {
		expect(suggestedNextWeightKg(60)).toBe(63);
		expect(suggestedNextWeightKg(20)).toBe(21);
		expect(suggestedNextWeightKg(5)).toBe(6);
	});

	it('has nothing to suggest without a weight', () => {
		expect(suggestedNextWeightKg(0)).toBeNull();
	});
});

describe('twoForTwo', () => {
	const met = (weightKg: number) => ({ reps: 10, weightKg, bandTop: 10, rpe: 8, targetRpe: [7, 8] as [number, number] });

	it('suggests a rise once two sessions have cleared the target', () => {
		expect(twoForTwo([met(60), met(60)])).toBe(63);
	});

	it('does not fire on a single session', () => {
		expect(twoForTwo([met(60)])).toBeNull();
	});

	it('does not fire when either of the last two missed', () => {
		expect(twoForTwo([met(60), { ...met(60), reps: 8 }])).toBeNull();
		expect(twoForTwo([{ ...met(60), rpe: 5 }, met(60)])).toBeNull();
	});

	it('reads only the last two sessions', () => {
		expect(twoForTwo([met(60), met(60), { ...met(60), reps: 4 }])).toBe(63);
	});
});

describe('alternateMoves', () => {
	it('offers same-pattern alternatives, without the move itself, capped at three', () => {
		const alts = alternateMoves('Leg press', ['machines'], undefined, 3);
		expect(alts.length).toBeGreaterThan(0);
		expect(alts.length).toBeLessThanOrEqual(3);
		for (const a of alts) {
			expect(a.pattern).toBe('squat');
			expect(a.name).not.toBe('Leg press');
		}
	});

	it('respects the runner kit and machine list', () => {
		const alts = alternateMoves('Leg press', ['machines'], ['Hack squat'], 3);
		for (const a of alts) {
			expect(moveAvailable(a, ['machines'], ['Hack squat'])).toBe(true);
		}
	});

	it('returns nothing for an unknown move', () => {
		expect(alternateMoves('Not a real move')).toEqual([]);
	});
});
