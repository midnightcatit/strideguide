import { describe, expect, it } from 'vitest';
import { modalityMarkKind, MODALITY_MARK_ICON } from './modalityMark';

describe('modalityMarkKind', () => {
	it('gives every modality its own mark', () => {
		expect(modalityMarkKind('running')).toBe('run');
		expect(modalityMarkKind('walking')).toBe('walk');
		expect(modalityMarkKind('strength')).toBe('strength');
		expect(modalityMarkKind('mobility')).toBe('stretch');
		expect(modalityMarkKind('recovery')).toBe('recovery');
		expect(modalityMarkKind('cross-train')).toBe('cross-train');
	});

	it('reads a cross-train session as its own mark under the recovery modality', () => {
		expect(modalityMarkKind('recovery', 'cross-train')).toBe('cross-train');
		expect(modalityMarkKind('recovery', 'easy')).toBe('recovery');
	});
});

describe('MODALITY_MARK_ICON', () => {
	it('maps each mark to its Phosphor icon', () => {
		expect(MODALITY_MARK_ICON.run).toBe('PersonSimpleRun');
		expect(MODALITY_MARK_ICON.walk).toBe('PersonSimpleWalk');
		expect(MODALITY_MARK_ICON.strength).toBe('Barbell');
		expect(MODALITY_MARK_ICON.stretch).toBe('PersonSimpleTaiChi');
		expect(MODALITY_MARK_ICON.recovery).toBe('Heartbeat');
		expect(MODALITY_MARK_ICON['cross-train']).toBe('PersonSimpleBike');
	});

	it('gives every mark a distinct icon', () => {
		const icons = Object.values(MODALITY_MARK_ICON);
		expect(new Set(icons).size).toBe(icons.length);
	});
});
