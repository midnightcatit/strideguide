import { describe, expect, it } from 'vitest';
import {
	ageBuildFactor,
	ageVolumeFactor,
	recommendWeeklyKm,
	suggestedWeeklyKm,
} from './recommend';

describe('recommendWeeklyKm', () => {
	it('keeps the value in km but writes the reason in the runner units', () => {
		const metric = recommendWeeklyKm('intermediate', 'marathon', 'metric');
		const imperial = recommendWeeklyKm('intermediate', 'marathon', 'imperial');

		expect(metric.value).toBe(suggestedWeeklyKm('intermediate', 'marathon'));
		expect(metric.reason).toContain(`${metric.value} km a week`);

		const miles = Math.round((metric.value / 1.609344) * 10) / 10;
		expect(imperial.reason).toContain(`${miles} mi a week`);
	});
});

describe('age adjustments', () => {
	it('is neutral when no age is given', () => {
		expect(ageVolumeFactor(undefined)).toBe(1);
		expect(ageBuildFactor(undefined)).toBe(1);
		expect(suggestedWeeklyKm('intermediate', 'marathon', undefined)).toBe(
			suggestedWeeklyKm('intermediate', 'marathon'),
		);
	});

	it('trims the suggested volume in steps by age band, never raising it', () => {
		const young = suggestedWeeklyKm('intermediate', 'marathon', 28);
		const mid = suggestedWeeklyKm('intermediate', 'marathon', 42);
		const older = suggestedWeeklyKm('intermediate', 'marathon', 55);
		const oldest = suggestedWeeklyKm('intermediate', 'marathon', 70);
		expect(mid).toBeLessThan(young);
		expect(older).toBeLessThan(mid);
		expect(oldest).toBeLessThan(older);
	});

	it('eases the build rate more sharply as age rises', () => {
		expect(ageBuildFactor(28)).toBe(1);
		expect(ageBuildFactor(42)).toBeLessThan(1);
		expect(ageBuildFactor(55)).toBeLessThan(ageBuildFactor(42));
		expect(ageBuildFactor(70)).toBeLessThan(ageBuildFactor(55));
	});
});

describe('the suggested weekly volume by tier and goal', () => {
	const goals = ['5k', '10k', 'half-marathon', 'marathon', 'whole-fitness'];

	it('keeps the tiers ordered, beginner below intermediate below advanced', () => {
		for (const goal of goals) {
			const beginner = suggestedWeeklyKm('beginner', goal);
			const intermediate = suggestedWeeklyKm('intermediate', goal);
			const advanced = suggestedWeeklyKm('advanced', goal);
			expect(beginner).toBeLessThan(intermediate);
			expect(intermediate).toBeLessThan(advanced);
		}
	});

	it('starts a marathon beginner above a 5k beginner, the goal factor', () => {
		// The goal factor stays ordered by what each race asks the long run to
		// build to (research/wave-10/novice-starting-volume.md).
		expect(suggestedWeeklyKm('beginner', 'marathon')).toBeGreaterThan(
			suggestedWeeklyKm('beginner', '5k'),
		);
		expect(suggestedWeeklyKm('beginner', '5k')).toBeLessThanOrEqual(
			suggestedWeeklyKm('beginner', 'half-marathon'),
		);
	});

	it('opens a beginner 5k at a short, real starting week', () => {
		// The duration-derived beginner base trimmed by the 5k factor, not the old
		// 15 km (which opened the first easy runs near 4.5 km).
		expect(suggestedWeeklyKm('beginner', '5k')).toBe(10);
	});
});
