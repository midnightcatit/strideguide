import { describe, expect, it } from 'vitest';
import { settleDecision, settleStep } from './calendarCarousel';

describe('settleStep', () => {
	// The centre pane rests one pane-width in; a step of zero means no move.
	it('reads the centre pane as no step', () => {
		expect(settleStep(300, 300)).toBe(0);
	});

	it('steps back one month when the previous pane rests to the left', () => {
		expect(settleStep(0, 300)).toBe(-1);
	});

	it('steps forward one month when the next pane rests to the right', () => {
		expect(settleStep(600, 300)).toBe(1);
	});

	// The regression this guards: a hard swipe can carry two panes over before
	// the snap holds, and it must still advance exactly one month.
	it('clamps a two-pane overshoot to a single month, both directions', () => {
		expect(settleStep(900, 300)).toBe(1);
		expect(settleStep(-300, 300)).toBe(-1);
	});

	it('treats a position within tolerance of the centre as no step', () => {
		expect(settleStep(301, 300)).toBe(0);
		expect(settleStep(298, 300)).toBe(0);
		expect(settleStep(303, 300)).toBe(1);
	});

	it('is inert before the container has a measured width', () => {
		expect(settleStep(0, 0)).toBe(0);
	});
});

describe('settleDecision', () => {
	it('steps once and marks the contact as spent', () => {
		expect(settleDecision(600, 300, false)).toEqual({ step: 1, stepped: true });
		expect(settleDecision(0, 300, false)).toEqual({ step: -1, stepped: true });
	});

	it('leaves the flag unspent when the swipe rests on the centre', () => {
		expect(settleDecision(300, 300, false)).toEqual({ step: 0, stepped: false });
	});

	// The regression this guards: a drag that pauses off-centre and is recentred
	// under the finger can drift off-centre and settle again. The second settle
	// in the same contact must not step, however far off-centre it sits.
	it('ignores a later settle once the contact has stepped', () => {
		expect(settleDecision(600, 300, true)).toEqual({ step: 0, stepped: true });
		expect(settleDecision(0, 300, true)).toEqual({ step: 0, stepped: true });
		expect(settleDecision(900, 300, true)).toEqual({ step: 0, stepped: true });
	});

	it('still clamps a spent contact and a fresh two-pane overshoot to one month', () => {
		expect(settleDecision(900, 300, false)).toEqual({ step: 1, stepped: true });
	});
});
