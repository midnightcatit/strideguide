import { describe, expect, it } from 'vitest';
import { NARRATION_PUNS, narrationPun } from './narrationPuns';

describe('the finalise pun rotation', () => {
	it('walks the rotation and wraps around', () => {
		const n = NARRATION_PUNS.length;
		expect(narrationPun(0)).toBe(NARRATION_PUNS[0]);
		expect(narrationPun(n - 1)).toBe(NARRATION_PUNS[n - 1]);
		// One past the end comes back to the start, so the rotation never runs dry.
		expect(narrationPun(n)).toBe(NARRATION_PUNS[0]);
		expect(narrationPun(n + 1)).toBe(NARRATION_PUNS[1]);
	});

	it('wraps a negative index rather than returning nothing', () => {
		expect(narrationPun(-1)).toBe(NARRATION_PUNS[NARRATION_PUNS.length - 1]);
		expect(typeof narrationPun(-5)).toBe('string');
	});

	it('every line is non-empty, short, and free of em dashes', () => {
		for (const line of NARRATION_PUNS) {
			expect(line.trim().length).toBeGreaterThan(0);
			expect(line.length).toBeLessThanOrEqual(40);
			expect(line).not.toContain('\u2014');
		}
	});
});
