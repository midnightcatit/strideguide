import { describe, expect, it } from 'vitest';
import { vitalsSummaryLine } from './vitals';

describe('vitalsSummaryLine', () => {
	it('shows the connector reading instead of the stored resting heart rate', () => {
		expect(
			vitalsSummaryLine({
				height: '70',
				weight: '150',
				restingHr: '65',
				units: 'imperial',
				reading: { bpm: 56 },
			}),
		).toBe('70 in · 150 lb · 56 bpm');
	});

	it('falls back to the stored resting heart rate with no reading', () => {
		expect(
			vitalsSummaryLine({
				height: '70',
				weight: '150',
				restingHr: '65',
				units: 'imperial',
				reading: null,
			}),
		).toBe('70 in · 150 lb · 65 bpm');
	});

	it('reports Not set when nothing is stored or read', () => {
		expect(
			vitalsSummaryLine({
				height: '',
				weight: '',
				restingHr: '',
				units: 'metric',
				reading: null,
			}),
		).toBe('Not set');
	});
});
