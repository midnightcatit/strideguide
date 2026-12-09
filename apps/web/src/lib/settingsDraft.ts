/**
 * Whether the settings draft may adopt the values stored on the server.
 *
 * The draft adopts them only while it still matches the seed it was loaded from
 * and no save is running. Stored prefs can arrive late, when they load, and a
 * save writes them field by field before it finishes. During a save the draft has
 * to keep what the runner last chose, even when that choice happens to equal the
 * seed again, so a value landing mid-save never replaces a newer edit.
 */
export function shouldAdoptStoredDraft(input: {
	saving: boolean;
	draftUnchangedSinceSeed: boolean;
}): boolean {
	return !input.saving && input.draftUnchangedSinceSeed;
}
