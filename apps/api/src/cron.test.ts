import { expect, it } from 'vitest';
import { gateTrainingNote } from './cron';

it('keeps a note grounded in the session count, in digits or words', () => {
	expect(gateTrainingNote(3, 'Three sessions this week. Keep the easy days easy.')).toBe(
		'Three sessions this week. Keep the easy days easy.',
	);
	expect(gateTrainingNote(0, 'Nothing logged yet. Start with today.')).toBe(
		'Nothing logged yet. Start with today.',
	);
});

it('drops a note that invents a figure or bakes in a distance', () => {
	expect(gateTrainingNote(3, 'Four sessions this week, strong work.')).toBeUndefined();
	expect(gateTrainingNote(3, 'You covered 12 km this week.')).toBeUndefined();
	expect(gateTrainingNote(3, '   ')).toBeUndefined();
});
