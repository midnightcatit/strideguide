import type { Units } from '@strideguide/shared/units';

/**
 * The muted "current values" line beside the vitals fields. Height and weight
 * stay the runner's own, but resting heart rate shows the reading actually in
 * effect: a Google Health reading takes over from anything typed, so it wins
 * while one is present and the stored value stands otherwise.
 */
export function vitalsSummaryLine(input: {
	height: string;
	weight: string;
	restingHr: string;
	units: Units;
	reading: { bpm: number } | null;
}): string {
	const bits: string[] = [];
	if (input.height) bits.push(`${input.height} ${input.units === 'imperial' ? 'in' : 'cm'}`);
	if (input.weight) bits.push(`${input.weight} ${input.units === 'imperial' ? 'lb' : 'kg'}`);
	const hr = input.reading ? String(input.reading.bpm) : input.restingHr;
	if (hr) bits.push(`${hr} bpm`);
	return bits.length ? bits.join(' · ') : 'Not set';
}
