import { describe, expect, it } from 'vitest';
import { isFinalising, weekBlurb } from './weekNarration';

describe('the week blurb rule', () => {
	it('prefers the model paragraph when it is present', () => {
		expect(weekBlurb({ narrationText: 'This build week adds a hard session.' }, 'fallback')).toBe(
			'This build week adds a hard session.',
		);
	});

	it('prefers the deterministic reason over the thin summary when nothing is stored', () => {
		expect(weekBlurb({ summaryText: 'Week 4: quality returns.' }, 'This week builds on the last one.')).toBe(
			'This week builds on the last one.',
		);
		expect(weekBlurb({ summaryText: 'Week 4: quality returns.' })).toBe('quality returns.');
	});

	it('falls back to the deterministic reason when nothing is stored', () => {
		expect(weekBlurb({}, 'This week builds on the last one.')).toBe('This week builds on the last one.');
		expect(weekBlurb({ narrationText: '   ' }, 'reason')).toBe('reason');
	});

	it('returns null only when there is genuinely nothing to show', () => {
		expect(weekBlurb({})).toBeNull();
		expect(weekBlurb({ narrationText: '  ', summaryText: ' ' }, '  ')).toBeNull();
	});
});

describe('the week blurb live race line', () => {
	const goal = { name: 'Half Marathon', targetDate: '2027-04-04' };

	it('appends the live race line to the stored paragraph', () => {
		expect(
			weekBlurb({ narrationText: 'This build week adds a hard session.' }, null, {
				goal,
				from: '2026-12-08',
			}),
		).toBe('This build week adds a hard session. Your Half Marathon is 16 weeks away.');
	});

	it('replaces a stored race sentence rather than repeating it', () => {
		expect(
			weekBlurb(
				{
					narrationText:
						'This build week adds a hard session. Your Half Marathon is 17 weeks away.',
				},
				null,
				{ goal, from: '2026-12-08' },
			),
		).toBe('This build week adds a hard session. Your Half Marathon is 16 weeks away.');
	});
});

describe('the finalise state rule', () => {
	it('is true only while the plan is pending', () => {
		expect(isFinalising({ narrationState: 'pending' })).toBe(true);
		expect(isFinalising({ narrationState: 'ready' })).toBe(false);
		expect(isFinalising({})).toBe(false);
		expect(isFinalising(null)).toBe(false);
		expect(isFinalising(undefined)).toBe(false);
	});
});
