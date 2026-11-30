import { describe, expect, it } from 'vitest';
import { modalityMarkKind } from './modalityMark';

describe('modalityMarkKind', () => {
	it('gives every modality its own mark', () => {
		expect(modalityMarkKind('running')).toBe('run');
		expect(modalityMarkKind('walking')).toBe('walk');
		expect(modalityMarkKind('strength')).toBe('strength');
		expect(modalityMarkKind('mobility')).toBe('stretch');
		expect(modalityMarkKind('recovery')).toBe('recovery');
		expect(modalityMarkKind('cross-train')).toBe('cross-train');
	});

	it('reads a cross-train session as its own mark under the recovery modality', () => {
		expect(modalityMarkKind('recovery', 'cross-train')).toBe('cross-train');
		expect(modalityMarkKind('recovery', 'easy')).toBe('recovery');
	});

	it('keeps running, strength and mobility on three different marks', () => {
		// These three read side by side on the calendar, so they must never share a
		// silhouette: the whole point of the family is telling them apart at a glance.
		const marks = [
			modalityMarkKind('running'),
			modalityMarkKind('strength'),
			modalityMarkKind('mobility'),
		];
		expect(new Set(marks).size).toBe(3);
	});
});
