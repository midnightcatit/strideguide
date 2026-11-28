import { describe, expect, it } from 'vitest';
import { METRIC_INFO, metricInfo } from './healthInfo';

const entries = Object.entries(METRIC_INFO);

/** The em and en dashes the writing rules rule out, as escapes so this file carries none. */
const DASHES = ['\u2014', '\u2013'];

describe('metric info copy', () => {
	it('describes every metric with a term, a definition and a source', () => {
		for (const [key, info] of entries) {
			expect(info.term.trim(), `${key} term`).not.toBe('');
			expect(info.definition.trim(), `${key} definition`).not.toBe('');
			expect(info.source.trim(), `${key} source`).not.toBe('');
		}
	});

	it('keeps every definition to one or two sentences', () => {
		for (const [key, info] of entries) {
			const sentences = info.definition.split(/(?<=[.!?])\s+/).filter(Boolean);
			expect(sentences.length, `${key} sentences`).toBeLessThanOrEqual(2);
		}
	});

	it('uses no em dash or en dash anywhere, per the writing rules', () => {
		for (const [key, info] of entries) {
			for (const dash of DASHES) {
				expect(info.term, `${key} term`).not.toContain(dash);
				expect(info.definition, `${key} definition`).not.toContain(dash);
				expect(info.source, `${key} source`).not.toContain(dash);
			}
		}
	});

	it('explains the goal for every metric that has one', () => {
		for (const key of ['steps', 'active_energy_kcal', 'active_zone_min']) {
			expect(metricInfo(key)?.definition.toLowerCase(), key).toContain('goal');
		}
	});

	it('returns null for a metric with no description', () => {
		expect(metricInfo('cortisol_ng_ml')).toBeNull();
	});
});
