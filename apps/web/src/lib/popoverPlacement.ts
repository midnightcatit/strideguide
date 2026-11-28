/**
 * Pure placement maths for an anchored popover. It takes the button's rect, the
 * band the app allows (below the sticky header, above the phone tab bar), the
 * card's measured size and the viewport, and returns where the card sits and
 * where its pointer points. No DOM here, so the maths is cheap to test; the
 * `anchor` action does the measuring and applies the result.
 *
 * The band is the app's real boundary, not the raw window. A card is never
 * placed outside it: it flips to whichever side of the button has room, its
 * height is capped at the band so it scrolls inside, and its pointer follows the
 * button even when the card is clamped sideways.
 */

export interface PopoverRect {
	top: number;
	left: number;
	width: number;
	height: number;
}

/** The vertical room the app allows, from the header's bottom to the tab bar. */
export interface PopoverBand {
	top: number;
	bottom: number;
}

export interface PlacePopoverInput {
	/** The button the card is attached to, in viewport coordinates. */
	anchor: PopoverRect;
	/** The band the card must stay inside, in viewport coordinates. */
	band: PopoverBand;
	/** The card's natural width and measured height, in px. */
	card: { width: number; height: number };
	/** The viewport width, in px. */
	viewport: { width: number };
	/** Least space kept between the card and the viewport sides. */
	margin?: number;
	/** Space between the button and the card. */
	gap?: number;
	/** Least space kept between the pointer and the card's rounded corners. */
	pointerInset?: number;
}

export interface PopoverPlacement {
	/** The card's top edge, in viewport px. */
	top: number;
	/** The card's left edge, in viewport px. */
	left: number;
	/** Which side of the button the card sits on. */
	side: 'top' | 'bottom';
	/** The card's width after it is narrowed to fit a small screen. */
	width: number;
	/** The card's height after it is capped at the band. */
	height: number;
	/** The band's height: the cap the card scrolls within. */
	maxHeight: number;
	/** The pointer's centre, in px from the card's left edge. */
	pointer: number;
}

export function placePopover(input: PlacePopoverInput): PopoverPlacement {
	const margin = input.margin ?? 8;
	const gap = input.gap ?? 6;
	const pointerInset = input.pointerInset ?? 14;

	// A band handed in upside down is read the right way up, so a stray reading
	// never flips the maths.
	const bandTop = Math.min(input.band.top, input.band.bottom);
	const bandBottom = Math.max(input.band.top, input.band.bottom);
	const bandHeight = Math.max(bandBottom - bandTop, 0);

	const width = Math.max(Math.min(input.card.width, input.viewport.width - margin * 2), 0);
	// The card is capped at the band, so its measured height is what it will
	// really take and the flip decision matches what is drawn.
	const maxHeight = bandHeight;
	const height = Math.min(input.card.height, maxHeight);

	const anchorBottom = input.anchor.top + input.anchor.height;
	const roomBelow = bandBottom - anchorBottom - gap;
	const roomAbove = input.anchor.top - gap - bandTop;
	// Prefer the side the card fits on; when it fits on neither, take the roomier
	// one. The card is never placed outside the band, so a tall card still shows
	// its top or bottom edge rather than running under the chrome.
	const side: 'top' | 'bottom' =
		height <= roomBelow
			? 'bottom'
			: height <= roomAbove
				? 'top'
				: roomAbove > roomBelow
					? 'top'
					: 'bottom';

	let top = side === 'top' ? input.anchor.top - gap - height : anchorBottom + gap;
	const maxTop = Math.max(bandTop, bandBottom - height);
	top = Math.min(Math.max(top, bandTop), maxTop);

	let left = input.anchor.left + input.anchor.width / 2 - width / 2;
	const maxLeft = Math.max(margin, input.viewport.width - width - margin);
	left = Math.min(Math.max(left, margin), maxLeft);

	// The pointer sits under the button's centre. When the card is clamped
	// sideways, that offset grows or shrinks with the button, so the pointer keeps
	// aiming at it; it is only held inside the card so it never leaves an edge.
	const anchorCentre = input.anchor.left + input.anchor.width / 2;
	const pointerMin = Math.min(pointerInset, width / 2);
	const pointerMax = Math.max(width - pointerInset, width / 2);
	const pointer = Math.min(Math.max(anchorCentre - left, pointerMin), pointerMax);

	return { top, left, side, width, height, maxHeight, pointer };
}
