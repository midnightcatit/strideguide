import { describe, expect, it } from 'vitest';
import { shouldAdoptStoredDraft } from './settingsDraft';

describe('shouldAdoptStoredDraft', () => {
	it('adopts stored prefs when the draft is untouched and nothing is saving', () => {
		expect(shouldAdoptStoredDraft({ saving: false, draftUnchangedSinceSeed: true })).toBe(true);
	});

	it('keeps the draft during a save even when it matches the seed again', () => {
		// Regression: pick a face, press Save, then choose the default before the
		// request finishes. The delayed stored value must not replace that newer
		// choice just because it happens to equal the seed the draft was loaded from.
		expect(shouldAdoptStoredDraft({ saving: true, draftUnchangedSinceSeed: true })).toBe(false);
	});

	it('keeps a draft the runner has edited', () => {
		expect(shouldAdoptStoredDraft({ saving: false, draftUnchangedSinceSeed: false })).toBe(false);
	});
});
