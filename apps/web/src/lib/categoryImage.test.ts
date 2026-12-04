import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CATEGORY_IMAGE_BY_KIND, categoryImage } from './categoryImage';

/**
 * The category marks are checked in under apps/web/static/categories, so a
 * renamed or dropped file would quietly render a broken image. Resolve the
 * static dir from this file and confirm every path exists.
 */
const staticDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'static');

describe('categoryImage', () => {
	it('gives every modality its own static mark', () => {
		expect(categoryImage('running')).toBe('/categories/run.svg');
		expect(categoryImage('walking')).toBe('/categories/walk.svg');
		expect(categoryImage('strength')).toBe('/categories/strength.svg');
		expect(categoryImage('mobility')).toBe('/categories/stretch.svg');
		expect(categoryImage('recovery')).toBe('/categories/recovery.svg');
		expect(categoryImage('cross-train')).toBe('/categories/cross-train.svg');
	});

	it('reads a cross-train session as its own mark under the recovery modality', () => {
		expect(categoryImage('recovery', 'cross-train')).toBe('/categories/cross-train.svg');
		expect(categoryImage('recovery', 'easy')).toBe('/categories/recovery.svg');
	});

	it('shows no picture for an absent or unrecognised modality', () => {
		expect(categoryImage(null)).toBeUndefined();
		expect(categoryImage(undefined)).toBeUndefined();
		expect(categoryImage('yoga')).toBeUndefined();
	});

	it('points every mark at a file that exists', () => {
		for (const path of Object.values(CATEGORY_IMAGE_BY_KIND)) {
			expect(path, path).toMatch(/^\/categories\/[a-z0-9-]+\.svg$/);
			expect(existsSync(join(staticDir, path.replace(/^\//, ''))), path).toBe(true);
		}
	});
});
