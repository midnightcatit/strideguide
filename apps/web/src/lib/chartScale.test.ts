import { describe, expect, it } from 'vitest';
import { axisScale } from './chartScale';

describe('axis scale', () => {
	it('is flat at zero for an all-zero set with no floor', () => {
		expect(axisScale([0, 0, 0])).toEqual({ max: 0, ticks: [0] });
		expect(axisScale([])).toEqual({ max: 0, ticks: [0] });
	});

	it('opens on the floor for an all-zero set when one is given', () => {
		const scale = axisScale([0, 0, 0], { floor: 1 });
		expect(scale.max).toBe(1);
		expect(scale.ticks[0]).toBe(0);
		expect(scale.ticks.at(-1)).toBe(1);
	});

	it('rounds a small set to its own round top', () => {
		const scale = axisScale([0.1, 0.2, 0.3]);
		expect(scale.max).toBe(0.3);
		expect(scale.ticks).toEqual([0, 0.1, 0.2, 0.3]);
	});

	it('sits just above the largest value when it crosses a round number', () => {
		const scale = axisScale([0.8, 1.1], { floor: 1 });
		expect(scale.max).toBeGreaterThanOrEqual(1.1);
		expect(scale.ticks).toEqual([0, 0.5, 1, 1.5]);
	});

	it('tracks the data far above the floor', () => {
		const scale = axisScale([40], { floor: 1 });
		expect(scale.max).toBe(40);
		expect(scale.ticks).toEqual([0, 10, 20, 30, 40]);
	});

	it('ignores missing and non-positive readings', () => {
		const scale = axisScale([null, undefined, NaN, -5, 0.3]);
		expect(scale.max).toBe(0.3);
		expect(scale.ticks).toEqual([0, 0.1, 0.2, 0.3]);
	});

	it('ends every tick set exactly on the maximum', () => {
		for (const values of [[7], [1.4], [23], [0.05], [312]]) {
			const scale = axisScale(values);
			expect(scale.ticks.at(-1)).toBe(scale.max);
			expect(scale.ticks[0]).toBe(0);
			expect(scale.max).toBeGreaterThanOrEqual(Math.max(...values));
		}
	});
});
