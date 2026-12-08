import { describe, expect, it } from 'vitest';
import { mergeSessionWhy, sessionWhyLine } from './sessionWhy';

describe('mergeSessionWhy', () => {
	it('prefers the model wording part by part and keeps the deterministic rest', () => {
		const merged = mergeSessionWhy({
			whyStructured: {
				role: 'Easy role',
				dayReason: 'Deterministic day',
				planContext: 'Deterministic plan',
			},
			whyText: { role: 'Model role', dayReason: 'Model day' },
		});
		expect(merged).toEqual({
			role: 'Model role',
			dayReason: 'Model day',
			planContext: 'Deterministic plan',
		});
	});

	it('returns only the model wording when there is no deterministic reason', () => {
		const merged = mergeSessionWhy({ whyText: { role: 'Model role' } });
		expect(merged).toEqual({ role: 'Model role' });
	});

	it('returns only the deterministic reason when no model wording passed the gate', () => {
		const merged = mergeSessionWhy({
			whyStructured: { role: 'Deterministic role', dayReason: 'Deterministic day' },
		});
		expect(merged).toEqual({ role: 'Deterministic role', dayReason: 'Deterministic day' });
	});

	it('returns null when the session carries no reason', () => {
		expect(mergeSessionWhy({})).toBeNull();
		expect(mergeSessionWhy({ why: 'A static amount note' })).toBeNull();
		expect(mergeSessionWhy(null)).toBeNull();
		expect(mergeSessionWhy(undefined)).toBeNull();
	});
});

describe('mergeSessionWhy and the live race line', () => {
	const goal = { name: 'Half Marathon', targetDate: '2027-04-04' };

	it('phrases the race line at render from the goal and the week start', () => {
		const merged = mergeSessionWhy(
			{ whyStructured: { planContext: 'Week 1 of 19. Base: build aerobic volume.' } },
			{ goal, from: '2026-12-08' },
		);
		expect(merged?.planContext).toBe(
			'Week 1 of 19. Base: build aerobic volume. Your Half Marathon is 16 weeks away.',
		);
	});

	it('drops a race sentence an older plan stored before adding the live one', () => {
		const merged = mergeSessionWhy(
			{ whyStructured: { planContext: 'Week 1 of 19. Your Half Marathon is 17 weeks away.' } },
			{ goal, from: '2026-12-08' },
		);
		expect(merged?.planContext).toBe('Week 1 of 19. Your Half Marathon is 16 weeks away.');
	});

	it('leaves the reason alone when there is no race to phrase', () => {
		const merged = mergeSessionWhy(
			{ whyStructured: { planContext: 'Week 1 of 19.' } },
			{ goal: null, from: '2026-12-08' },
		);
		expect(merged?.planContext).toBe('Week 1 of 19.');
	});
});

describe('sessionWhyLine', () => {
	it('takes the first structured part, model wording first', () => {
		expect(
			sessionWhyLine({
				whyStructured: { dayReason: 'Deterministic day' },
				whyText: { role: 'Model role' },
			}),
		).toBe('Model role');
	});

	it('falls back to the day reason, then the static amount note', () => {
		expect(
			sessionWhyLine({ whyStructured: { dayReason: 'Deterministic day' }, why: 'Static' }),
		).toBe('Deterministic day');
		expect(sessionWhyLine({ why: 'Static' })).toBe('Static');
	});

	it('is empty when the session carries no reason at all', () => {
		expect(sessionWhyLine({})).toBe('');
		expect(sessionWhyLine(null)).toBe('');
	});
});
