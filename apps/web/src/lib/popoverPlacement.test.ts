import { describe, expect, it } from 'vitest';
import { placePopover } from './popoverPlacement';

/** A button 20px square at a point, so the centre is easy to reason about. */
function anchor(left: number, top: number, size = 20) {
	return { top, left, width: size, height: size };
}

describe('popover side', () => {
	it('sits below when the card fits below the button', () => {
		const p = placePopover({
			anchor: anchor(100, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 200 },
			viewport: { width: 390 },
		});
		expect(p.side).toBe('bottom');
		expect(p.top).toBe(126);
	});

	it('flips up when the card fits above the button', () => {
		const p = placePopover({
			anchor: anchor(100, 600),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 200 },
			viewport: { width: 390 },
		});
		expect(p.side).toBe('top');
		expect(p.top).toBe(394);
	});

	it('takes the roomier side when the card fits on neither', () => {
		const p = placePopover({
			anchor: anchor(100, 80),
			band: { top: 60, bottom: 460 },
			card: { width: 288, height: 500 },
			viewport: { width: 390 },
		});
		expect(p.side).toBe('bottom');
	});

	it('flips up when the room above is greater', () => {
		const p = placePopover({
			anchor: anchor(100, 400),
			band: { top: 60, bottom: 460 },
			card: { width: 288, height: 500 },
			viewport: { width: 390 },
		});
		expect(p.side).toBe('top');
	});
});

describe('popover height', () => {
	it('caps the card at the band when the card is taller than the band', () => {
		const p = placePopover({
			anchor: anchor(100, 100),
			band: { top: 60, bottom: 360 },
			card: { width: 288, height: 500 },
			viewport: { width: 390 },
		});
		expect(p.maxHeight).toBe(300);
		expect(p.height).toBe(300);
	});

	it('keeps a short card at its own height', () => {
		const p = placePopover({
			anchor: anchor(100, 100),
			band: { top: 60, bottom: 360 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		expect(p.maxHeight).toBe(300);
		expect(p.height).toBe(120);
	});

	it('never lets the card leave the band', () => {
		const band = { top: 60, bottom: 260 };
		const p = placePopover({
			anchor: anchor(100, 150),
			band,
			card: { width: 288, height: 200 },
			viewport: { width: 390 },
		});
		expect(p.top).toBeGreaterThanOrEqual(band.top);
		expect(p.top + p.height).toBeLessThanOrEqual(band.bottom);
	});
});

describe('popover horizontal clamp', () => {
	it('clamps to the left margin near the left edge', () => {
		const p = placePopover({
			anchor: anchor(0, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		expect(p.left).toBe(8);
	});

	it('clamps to the right margin near the right edge', () => {
		const p = placePopover({
			anchor: anchor(370, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		expect(p.left).toBe(94);
	});

	it('centres on the button when there is room', () => {
		const p = placePopover({
			anchor: anchor(240, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 500 },
		});
		expect(p.left).toBe(106);
	});

	it('narrows the card to fit a small screen', () => {
		const p = placePopover({
			anchor: anchor(90, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 200 },
		});
		expect(p.width).toBe(184);
	});
});

describe('popover pointer', () => {
	it('points at the button centre when the card is centred', () => {
		const p = placePopover({
			anchor: anchor(240, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 500 },
		});
		expect(p.left + p.pointer).toBe(250);
	});

	it('keeps the pointer on the button when the card is clamped sideways', () => {
		const p = placePopover({
			anchor: anchor(60, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		// The card is pushed to the left margin, and the pointer still lands on the
		// button's centre rather than staying at the card's middle.
		expect(p.left).toBe(8);
		expect(p.left + p.pointer).toBe(70);
	});

	it('holds the pointer inside the card at both edges', () => {
		const left = placePopover({
			anchor: anchor(0, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		const right = placePopover({
			anchor: anchor(370, 100),
			band: { top: 0, bottom: 800 },
			card: { width: 288, height: 120 },
			viewport: { width: 390 },
		});
		expect(left.pointer).toBe(14);
		expect(right.pointer).toBe(274);
	});
});
