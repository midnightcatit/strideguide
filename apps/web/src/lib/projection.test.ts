import { describe, expect, it } from 'vitest';
import { projectionSentence } from './projection';

const sample = { peakWeeklyKm: 40, peakLongKm: 30, peakWeek: 12 };

describe('projectionSentence', () => {
	it('states the peak weekly volume and the longest run in metric', () => {
		const text = projectionSentence(sample, 'metric');
		expect(text).toContain('projects up to 40 km a week');
		expect(text).toContain('a longest run of 30 km');
	});

	it("converts both numbers to the runner's units", () => {
		const text = projectionSentence(sample, 'imperial');
		expect(text).toContain('projects up to 24.9 mi a week');
		expect(text).toContain('a longest run of 18.6 mi');
	});

	it('names the week the plan peaks in, rounded', () => {
		expect(projectionSentence(sample, 'metric')).toContain('peaking in week 12');
		expect(projectionSentence({ ...sample, peakWeek: 11.6 }, 'metric')).toContain(
			'peaking in week 12',
		);
	});

	it('says the build starts from the goal ramp when cappedFrom is present', () => {
		const text = projectionSentence({ ...sample, cappedFrom: 55 }, 'metric');
		expect(text).toContain('We start the build from the ramp your goal needs');
	});

	it('leaves the capped line out when cappedFrom is absent', () => {
		expect(projectionSentence(sample, 'metric')).not.toContain('ramp your goal needs');
	});

	it('returns null when there is no projection', () => {
		expect(projectionSentence(undefined, 'metric')).toBeNull();
		expect(projectionSentence(null, 'imperial')).toBeNull();
	});

	it('returns null when a number is missing or not finite', () => {
		expect(
			projectionSentence({ peakWeeklyKm: NaN, peakLongKm: 30, peakWeek: 12 }, 'metric'),
		).toBeNull();
		expect(
			projectionSentence({ peakWeeklyKm: 40, peakLongKm: 0, peakWeek: 12 }, 'metric'),
		).toBeNull();
	});
});
