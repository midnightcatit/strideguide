import { describe, expect, it } from 'vitest';
import {
	checkGroundedText,
	gateGroundedText,
	hasBakedUnit,
	numberTokens,
	writingSystemPrompt,
} from './prompt';

describe('writingSystemPrompt', () => {
	const spec = {
		role: 'a running coach',
		job: 'Write one short note.',
		grounded: ['Use only the facts you are given.'],
		contract: ['Reply with only the note.'],
		scope: ['This is training guidance, not medical advice.'],
		rules: ['Never restate the title.'],
	};

	it('carries the writing rules and the standard parts in order', () => {
		const system = writingSystemPrompt(spec);
		expect(system).toContain('No em dashes.');
		expect(system).toContain('You are a running coach. Write one short note.');
		expect(system).toContain('Facts you may use:');
		expect(system).toContain('Output:');
		expect(system).toContain('Scope:');
		expect(system).toContain('Rules:');
		// The rules block comes first, then role and job.
		expect(system.indexOf('No em dashes.')).toBeLessThan(
			system.indexOf('You are a running coach.'),
		);
	});

	it('drops a section that has no lines', () => {
		const system = writingSystemPrompt({ ...spec, scope: undefined, rules: undefined });
		expect(system).not.toContain('Scope:');
		expect(system).not.toContain('Rules:');
		expect(system).toContain('Output:');
	});
});

describe('numberTokens', () => {
	it('reads digits, decimals, clock tokens and number words as canonical strings', () => {
		expect([...numberTokens('8.1 km at 5:41 for 90 min')].sort()).toEqual(
			['8.1', '8', '1', '5:41', '5', '41', '90'].sort(),
		);
		expect([...numberTokens('thirteen hard days')]).toEqual(['13']);
		expect([...numberTokens('zero and two')].sort()).toEqual(['0', '2']);
	});

	it('strips leading zeros so 08 and 8 read the same', () => {
		expect(numberTokens('08').has('8')).toBe(true);
	});
});

describe('hasBakedUnit', () => {
	it('catches a distance in digits or words, and a clock pace', () => {
		expect(hasBakedUnit('Run an easy 5 km today.')).toBe(true);
		expect(hasBakedUnit('The long run covers twelve kilometres.')).toBe(true);
		expect(hasBakedUnit('Hold 5:30 /km on the tempo.')).toBe(true);
	});

	it('leaves a plain count alone', () => {
		expect(hasBakedUnit('There are 5 hard days this week.')).toBe(false);
	});
});

describe('gateGroundedText', () => {
	const facts = JSON.stringify({ totalWeeks: 3, weekNumber: 2, rpe: 4 });
	const opts = { factsText: facts, maxLength: 200, banUnits: true };

	it('keeps clean, grounded text and drops anything before it', () => {
		expect(gateGroundedText('**This build week adds a hard session.**', opts).text).toBe(
			'This build week adds a hard session.',
		);
	});

	it('rejects empty text', () => {
		expect(gateGroundedText('   ', opts)).toEqual({ rejectedBy: 'empty' });
	});

	it('rejects text past the length bound', () => {
		const long = 'a'.repeat(201);
		expect(gateGroundedText(long, opts)).toEqual({ rejectedBy: 'too_long' });
	});

	it('rejects a baked distance when units are banned, and allows it when not', () => {
		expect(gateGroundedText('You will run about 12 km this week.', opts)).toEqual({
			rejectedBy: 'distance',
		});
		const noBan = { ...opts, banUnits: false };
		expect(gateGroundedText('You ran 4 km.', noBan).text).toBe('You ran 4 km.');
	});

	it('rejects a number the facts did not carry, in digits or words', () => {
		expect(gateGroundedText('There are 7 hard days.', opts)).toEqual({ rejectedBy: 'number' });
		expect(gateGroundedText('You have thirteen hard sessions.', opts)).toEqual({
			rejectedBy: 'number',
		});
		// A figure the facts do carry passes, in either form.
		expect(gateGroundedText('Week 2 of 3.', opts).text).toBe('Week 2 of 3.');
		expect(gateGroundedText('Week two of three.', opts).text).toBe('Week two of three.');
	});

	it('judges the ratio and overlap against an original when given', () => {
		const original = "This is the week's anchor run, the longest run of the week.";
		expect(
			checkGroundedText('This is.', {
				factsText: original,
				maxLength: 600,
				originalText: original,
				minRatio: 0.5,
				maxRatio: 2.5,
			}),
		).toEqual({ rejectedBy: 'ratio' });
		expect(
			checkGroundedText('Recovery matters after a hard block.', {
				factsText: original,
				maxLength: 600,
				originalText: original,
				minRatio: 0.5,
				maxRatio: 2.5,
				minOverlap: 0.3,
			}),
		).toEqual({ rejectedBy: 'overlap' });
	});
});

it('enforces the standard: the builder carries the writing rules and the gate grounds a reply', () => {
	const system = writingSystemPrompt({
		role: 'a coach',
		job: 'Write one note.',
		grounded: ['Use only the facts.'],
		contract: ['Reply with only the note.'],
	});
	expect(system).toContain('No em dashes.');
	expect(
		gateGroundedText('You ran 9 km.', { factsText: '{}', maxLength: 100, banUnits: true })
			.rejectedBy,
	).toBe('distance');
	expect(
		gateGroundedText('There are 9 hard days.', {
			factsText: JSON.stringify({ days: 2 }),
			maxLength: 100,
		}).rejectedBy,
	).toBe('number');
});
