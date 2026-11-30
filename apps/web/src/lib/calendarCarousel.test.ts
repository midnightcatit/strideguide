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
	// A fresh contact off-centre: one month, and re-centred. This is also the
	// case a second contact flushes when it arrives mid-settle, so the pending
	// navigation is completed rather than dropped.
	it('steps once off-centre, marks the contact spent and recentres', () => {
		expect(settleDecision(600, 300, false)).toEqual({ step: 1, stepped: true, recentre: true });
		expect(settleDecision(0, 300, false)).toEqual({ step: -1, stepped: true, recentre: true });
	});

	it('is a no-op on the centre, leaving the flag unspent', () => {
		expect(settleDecision(300, 300, false)).toEqual({ step: 0, stepped: false, recentre: false });
	});

	it('still clamps a fresh two-pane overshoot to one month', () => {
		expect(settleDecision(900, 300, false)).toEqual({ step: 1, stepped: true, recentre: true });
	});

	// Regression for a spent contact that drifts off-centre again: no second
	// month, but the carousel must still be recentred so it does not rest on an
	// inert adjacent pane while the title and URL name the centre month.
	it('recentres a spent contact that drifted off-centre, without stepping', () => {
		expect(settleDecision(600, 300, true)).toEqual({ step: 0, stepped: true, recentre: true });
		expect(settleDecision(0, 300, true)).toEqual({ step: 0, stepped: true, recentre: true });
		expect(settleDecision(900, 300, true)).toEqual({ step: 0, stepped: true, recentre: true });
	});

	it('leaves a spent contact resting on the centre alone', () => {
		expect(settleDecision(300, 300, true)).toEqual({ step: 0, stepped: true, recentre: false });
	});
});
