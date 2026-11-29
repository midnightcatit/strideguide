import { describe, expect, it } from 'vitest';
import { GOAL_PROFILES } from './goal-profiles';

/** Race distance in km, mirroring the engine's own table (engine.ts). */
const RACE_KM: Record<string, number> = {
	marathon: 42.2,
	'half-marathon': 21.1,
	'10k': 10,
	'5k': 5,
};

/** The peak long run a race profile builds to, as the engine caps it. */
function peakLongKm(slug: string): number {
	const profile = GOAL_PROFILES.find((p) => p.slug === slug);
	if (!profile) throw new Error(`no profile for ${slug}`);
	const { peakFractionOfRace, maxKm } = profile.longRun;
	if (peakFractionOfRace === undefined) throw new Error(`${slug} states no race fraction`);
	return Math.round(Math.min(maxKm, peakFractionOfRace * RACE_KM[slug]!) * 10) / 10;
}

describe('goal-profile long-run peaks', () => {
	it('builds the half-marathon long run to at least the race distance, within its cap', () => {
		// The regression this protects: the half used to peak at 0.9 of the race,
		// about 19 km, below the 21.1 km the corpus links to a faster finish.
		const profile = GOAL_PROFILES.find((p) => p.slug === 'half-marathon')!;
		const race = RACE_KM['half-marathon']!;
		const peak = peakLongKm('half-marathon');
		expect(peak).toBeGreaterThanOrEqual(race);
		expect(peak).toBeLessThanOrEqual(profile.longRun.maxKm);
	});

	it('keeps the race long-run peaks ordered marathon, half, 10k, 5k', () => {
		// The factors are data, so this guards the shape a later edit could flatten.
		const marathon = peakLongKm('marathon');
		const half = peakLongKm('half-marathon');
		const tenK = peakLongKm('10k');
		const fiveK = peakLongKm('5k');
		expect(marathon).toBeGreaterThan(half);
		expect(half).toBeGreaterThan(tenK);
		expect(tenK).toBeGreaterThan(fiveK);
	});
});
