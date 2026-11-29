import { describe, expect, it } from 'vitest';
import { BODY_PART_LABELS, STRETCH_PARTS } from '@strideguide/shared/plan';
import { STRETCH_PART_OPTIONS, stretchPartsField } from './stretch-parts';

describe('the stretch-part options', () => {
	it('lists every part in the vocabulary order, with its plain label', () => {
		expect(STRETCH_PART_OPTIONS.map((o) => o.value)).toEqual([...STRETCH_PARTS]);
		for (const opt of STRETCH_PART_OPTIONS) {
			expect(opt.label).toBe(BODY_PART_LABELS[opt.value]);
		}
	});
});

describe('the baseline field for a selection', () => {
	it('is left off when nothing is picked', () => {
		expect(stretchPartsField([])).toEqual({});
		expect('stretchParts' in stretchPartsField([])).toBe(false);
	});

	it('carries the picked parts in vocabulary order, whatever the tap order', () => {
		expect(stretchPartsField(['glutes', 'quads'])).toEqual({
			stretchParts: ['quads', 'glutes'],
		});
	});
});
