import { placePopover } from './popoverPlacement';

/**
 * Shared scroll lock. Nested overlays each lock, and the page is only released
 * when the last one closes. The body is pinned with `position: fixed`, which is
 * what actually stops the background scrolling on iOS.
 */
let locks = 0;
let savedY = 0;

function lockScroll() {
	if (typeof document === 'undefined') return;
	if (locks === 0) {
		savedY = window.scrollY;
		document.body.style.position = 'fixed';
		document.body.style.top = `-${savedY}px`;
		document.body.style.left = '0';
		document.body.style.right = '0';
		document.body.style.width = '100%';
		document.body.style.overflow = 'hidden';
	}
	locks++;
}

function unlockScroll() {
	if (typeof document === 'undefined') return;
	locks = Math.max(0, locks - 1);
	if (locks === 0) {
		document.body.style.position = '';
		document.body.style.top = '';
		document.body.style.left = '';
		document.body.style.right = '';
		document.body.style.width = '';
		document.body.style.overflow = '';
		window.scrollTo(0, savedY);
	}
}

export interface ModalParams {
	onClose: () => void;
	/** False for a full-page view: no scroll lock, focus trap or Escape handling. */
	enabled?: boolean;
}

/**
 * Svelte action for a focus trap. Focus moves onto the overlay's panel on open,
 * or its first real control when no panel is marked, Tab wraps at the ends so
 * focus can never wander into the page behind, and focus returns to whatever
 * held it before on close.
 *
 * `modal` composes this with its scroll lock, background hiding and Escape
 * handling. An anchored popover uses it on its own, so the page around the
 * popover stays live while the popover still contains the keyboard.
 */
export function focusTrap(node: HTMLElement) {
	const previouslyFocused = (
		typeof document !== 'undefined' ? document.activeElement : null
	) as HTMLElement | null;

	/**
	 * The dialog's own panel (its sheet or card), marked with `data-modal-panel`.
	 * Focus lands here on open, so the dialog's own heading is read first, instead
	 * of the first focusable element, which is usually the invisible backdrop.
	 */
	const panel = () =>
		node.matches('[data-modal-panel]')
			? node
			: node.querySelector<HTMLElement>('[data-modal-panel]');

	const focusable = () =>
		Array.from(
			node.querySelectorAll<HTMLElement>(
				'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
			),
		)
			// The backdrop is a full-screen dismiss button; it is focusable only so a
			// tap closes the dialog, and it must never take keyboard focus or sit in
			// the Tab cycle.
			.filter((el) => !el.hasAttribute('data-modal-backdrop'))
			.filter((el) => el.offsetParent !== null);

	/** Focus the panel, or the first real control when no panel is marked. */
	function focusIn() {
		const el = panel();
		if (el) {
			if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
			el.focus();
			return;
		}
		(focusable()[0] ?? node).focus?.();
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key !== 'Tab') return;
		const els = focusable();
		if (els.length === 0) return;
		const first = els[0]!;
		const last = els[els.length - 1]!;
		const active = document.activeElement;
		// Tab can start on the panel itself (or the container), which is not in the
		// focusable list, so a backward wrap is anchored on those too.
		const atStart = active === first || active === panel() || active === node;
		if (e.shiftKey && atStart) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && active === last) {
			e.preventDefault();
			first.focus();
		}
	}

	if (typeof document !== 'undefined') {
		document.addEventListener('keydown', onKeydown);
		// Focus before the caller hides the background, so aria-hidden is never put
		// on an ancestor of the focused element (which browsers block and warn about).
		focusIn();
	}

	return {
		destroy() {
			if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeydown);
			previouslyFocused?.focus?.();
		},
	};
}

/**
 * Svelte action for full-screen overlays: Escape to close, background scroll lock,
 * focus moved in and returned on close, and a simple focus trap (see `focusTrap`).
 *
 * Pass a function for the plain overlay case, or an object to switch the trap off
 * for a view that is a real page rather than an overlay.
 */
export function modal(node: HTMLElement, params: (() => void) | ModalParams) {
	let onClose = typeof params === 'function' ? params : params.onClose;
	const enabled = typeof params === 'function' ? true : (params.enabled ?? true);
	if (!enabled) {
		return {
			update(next: (() => void) | ModalParams) {
				onClose = typeof next === 'function' ? next : next.onClose;
			},
			destroy() {},
		};
	}

	/**
	 * Background isolation. The dialog is rendered inside the page tree, so the
	 * whole shell cannot be made inert without inerting the dialog too. Instead,
	 * every sibling along the dialog's ancestor chain is marked inert and
	 * aria-hidden, which hides the header, the tab bar and the page behind the
	 * modal from the keyboard and from assistive tech alike. Previous values are
	 * saved, so a stack of overlays restores cleanly in reverse order.
	 */
	type Hidden = { el: HTMLElement; aria: string | null; inert: boolean };
	const hidden: Hidden[] = [];
	function hideBackground() {
		let el: HTMLElement | null = node;
		while (el && el !== document.body && el.parentElement) {
			const parent: HTMLElement = el.parentElement;
			for (const child of Array.from(parent.children)) {
				if (child === el || !(child instanceof HTMLElement)) continue;
				if (child.hasAttribute('data-modal-keep')) continue;
				hidden.push({
					el: child,
					aria: child.getAttribute('aria-hidden'),
					inert: child.hasAttribute('inert'),
				});
				child.setAttribute('aria-hidden', 'true');
				child.setAttribute('inert', '');
			}
			el = parent;
		}
	}
	function showBackground() {
		for (const h of hidden.splice(0)) {
			if (h.aria === null) h.el.removeAttribute('aria-hidden');
			else h.el.setAttribute('aria-hidden', h.aria);
			if (!h.inert) h.el.removeAttribute('inert');
		}
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			onClose();
		}
	}

	let trap: { destroy: () => void } | undefined;
	if (typeof document !== 'undefined') {
		document.addEventListener('keydown', onKeydown);
		lockScroll();
		// The trap moves focus in as it starts, before the background is hidden, so
		// aria-hidden is never put on an ancestor of the focused element.
		trap = focusTrap(node);
		hideBackground();
	}

	return {
		update(next: (() => void) | ModalParams) {
			onClose = typeof next === 'function' ? next : next.onClose;
		},
		destroy() {
			if (typeof document !== 'undefined') {
				document.removeEventListener('keydown', onKeydown);
				unlockScroll();
				showBackground();
				trap?.destroy();
			}
		},
	};
}

/**
 * Svelte action for the week strip: a horizontal swipe across the strip steps a
 * whole week and rolls the strip like a wheel. A horizontal wheel or trackpad
 * gesture over the strip steps a week too. Vertical gestures stay native, so the
 * page below scrolls as usual. Under prefers-reduced-motion the week changes
 * without the roll.
 */
export function weekSwipe(node: HTMLElement, onStep: ((delta: 1 | -1) => void) | undefined) {
	const threshold = 40; // finger travel before a swipe counts as a step
	const follow = 0.5; // the strip trails the finger, so the roll feels weighted
	const cooldown = 260; // one wheel gesture, one step
	const reduced =
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	let pointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let axis: 'none' | 'x' | 'y' = 'none';
	let lastStep = 0;
	let wheelTotal = 0;
	let wheelTimer: ReturnType<typeof setTimeout> | undefined;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let suppressClick = false;
	let clickTimer: ReturnType<typeof setTimeout> | undefined;

	node.style.touchAction = 'pan-y';
	// Suppress the iOS callout across the whole strip, so a swipe never pops it.
	node.style.setProperty('-webkit-touch-callout', 'none');

	function roll(px: number) {
		if (reduced) return;
		const deg = Math.max(-4, Math.min(4, px * 0.06));
		node.style.transform = `translate3d(${px}px, 0, 0) rotate(${deg}deg)`;
	}

	function settle() {
		if (settleTimer) clearTimeout(settleTimer);
		if (reduced) {
			node.style.transform = '';
			return;
		}
		node.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
		node.style.transform = '';
		settleTimer = setTimeout(() => {
			node.style.transition = '';
		}, 300);
	}

	function step(delta: 1 | -1) {
		if (!onStep) return;
		onStep(delta);
	}

	function down(e: PointerEvent) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		pointerId = e.pointerId;
		startX = e.clientX;
		startY = e.clientY;
		axis = 'none';
		node.style.transition = '';
	}

	function move(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		const dx = e.clientX - startX;
		const dy = e.clientY - startY;
		if (axis === 'none') {
			if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
			// Only a clearly horizontal drag is ours, so a vertical scroll stays native.
			axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
			if (axis === 'x') {
				node.style.userSelect = 'none';
				try {
					node.setPointerCapture(e.pointerId);
				} catch {
					// capture is a nicety, the roll works without it
				}
			}
		}
		if (axis === 'x') roll(dx * follow);
	}

	function up(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		pointerId = null;
		node.style.userSelect = '';
		const dx = e.clientX - startX;
		const wasHorizontal = axis === 'x';
		axis = 'none';
		if (wasHorizontal && Math.abs(dx) >= threshold) {
			step(dx < 0 ? 1 : -1);
			// A drag across the day buttons must not also click one of them.
			suppressClick = true;
			if (clickTimer) clearTimeout(clickTimer);
			clickTimer = setTimeout(() => {
				suppressClick = false;
			}, 350);
		}
		settle();
	}

	function cancel(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		pointerId = null;
		axis = 'none';
		node.style.userSelect = '';
		settle();
	}

	function click(e: MouseEvent) {
		if (!suppressClick) return;
		suppressClick = false;
		e.preventDefault();
		e.stopPropagation();
	}

	function wheel(e: WheelEvent) {
		// A vertical wheel belongs to the page. Only a horizontal gesture over the
		// strip steps a week.
		if (!onStep || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
		e.preventDefault();
		wheelTotal += e.deltaX;
		if (wheelTimer) clearTimeout(wheelTimer);
		wheelTimer = setTimeout(() => {
			wheelTotal = 0;
		}, 200);
		if (Math.abs(wheelTotal) < 40) return;
		const dir: 1 | -1 = wheelTotal > 0 ? 1 : -1;
		wheelTotal = 0;
		const now = performance.now();
		if (now - lastStep < cooldown) return;
		lastStep = now;
		step(dir);
		// A short roll in the direction of travel, then the snap back.
		if (!reduced) {
			node.style.transition = '';
			roll(dir * -8);
			requestAnimationFrame(settle);
		}
	}

	node.addEventListener('pointerdown', down);
	node.addEventListener('pointermove', move);
	node.addEventListener('pointerup', up);
	node.addEventListener('pointercancel', cancel);
	node.addEventListener('click', click, true);
	node.addEventListener('wheel', wheel, { passive: false });

	return {
		update(next: ((delta: 1 | -1) => void) | undefined) {
			onStep = next;
		},
		destroy() {
			if (settleTimer) clearTimeout(settleTimer);
			if (wheelTimer) clearTimeout(wheelTimer);
			if (clickTimer) clearTimeout(clickTimer);
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', cancel);
			node.removeEventListener('click', click, true);
			node.removeEventListener('wheel', wheel);
			node.style.transform = '';
			node.style.transition = '';
			node.style.touchAction = '';
			node.style.userSelect = '';
			node.style.removeProperty('-webkit-touch-callout');
		},
	};
}

export interface AnchorOptions {
	/** The element the card is attached to, usually the button that opened it. */
	anchor: HTMLElement | null | undefined;
	/** Space in px between the anchor and the card. */
	gap?: number;
	/** Least space to keep between the card and the viewport edges. */
	margin?: number;
	/** Preferred card width in px; it is narrowed to fit a small screen. */
	width?: number;
}

/**
 * The bottom safe-area inset in px, read from the environment through a probe
 * element, since `env()` cannot be read from JS directly. It is zero on a
 * desktop and on a phone without a home indicator. It is cached because it only
 * changes on a device rotation, and the cache is cleared on resize.
 */
let safeAreaBottomCache: number | null = null;
function safeAreaBottom(): number {
	if (safeAreaBottomCache !== null) return safeAreaBottomCache;
	if (typeof document === 'undefined') return 0;
	const probe = document.createElement('div');
	probe.style.cssText =
		'position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom);';
	document.body.appendChild(probe);
	safeAreaBottomCache = probe.getBoundingClientRect().height;
	probe.remove();
	return safeAreaBottomCache;
}

/**
 * The band the card must stay inside: from the sticky header's bottom edge to
 * the phone tab bar's top edge. Both are found by data attribute, so the shell
 * exposes them for measurement and this code hard-codes no height. When a page
 * has no header (onboarding, the workout player) the top is the viewport top;
 * when there is no tab bar (desktop, the workout player) the bottom is the safe
 * area alone. The tab bar is `display: none` on desktop, so its measured height
 * is zero there and it is skipped.
 */
function measureBand(): { top: number; bottom: number } {
	const header = document.querySelector<HTMLElement>('[data-app-header]');
	const headerRect = header?.getBoundingClientRect();
	const top = headerRect && headerRect.height > 0 ? headerRect.bottom : 0;
	const tabbar = document.querySelector<HTMLElement>('[data-app-tabbar]');
	const tabRect = tabbar?.getBoundingClientRect();
	const bottom = tabRect && tabRect.height > 0 ? tabRect.top : window.innerHeight - safeAreaBottom();
	return { top, bottom };
}

/**
 * Svelte action for the info card: it opens against the element it came from.
 * The card is moved to the document body, so no ancestor's CSS can act as its
 * containing block, then fixed to the viewport. Its boundary is the app's own
 * chrome, not the raw window: the top is the sticky header's measured bottom edge
 * and the bottom is the phone tab bar, or the safe area alone where there is no
 * tab bar. Inside that band the card sits below the anchor when there is room,
 * flips above it when there is more room there, is clamped sideways inside the
 * viewport, and is capped at the band's height so it scrolls within itself. A
 * small pointer aims at the anchor's centre and follows it when the card is
 * clamped. It re-places itself when the anchor, the card, the chrome or the page
 * box changes size, and on scroll, resize or a settled animation. One behaviour
 * for every info button, so no call site positions its own card.
 */
export function anchor(node: HTMLElement, options: AnchorOptions) {
	let opts = options;
	let frame = 0;
	let observedAnchor: HTMLElement | null = null;
	const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;

	function place() {
		const target = opts.anchor;
		if (!target || !target.isConnected || !node.isConnected) return;
		const rect = target.getBoundingClientRect();
		const margin = opts.margin ?? 8;
		const gap = opts.gap ?? 6;
		const vw = window.innerWidth;
		const band = measureBand();
		const width = Math.min(opts.width ?? 288, Math.max(vw - margin * 2, 0));
		node.style.width = `${width}px`;
		// The card scrolls inside a panel, marked with `data-popover-panel`. Cap
		// that panel at the band before measuring, so the height read here is the
		// height it will really take and the flip decision matches what is drawn.
		const panel = node.querySelector<HTMLElement>('[data-popover-panel]') ?? node;
		panel.style.maxHeight = `${Math.max(band.bottom - band.top, 0)}px`;
		const height = node.offsetHeight;
		const placement = placePopover({
			anchor: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
			band,
			card: { width, height },
			viewport: { width: vw },
			margin,
			gap,
		});
		node.style.top = `${Math.round(placement.top)}px`;
		node.style.left = `${Math.round(placement.left)}px`;
		node.style.setProperty('--pointer-x', `${Math.round(placement.pointer)}px`);
		node.dataset.side = placement.side;
	}

	function measure() {
		if (frame) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			place();
		});
	}

	// A resize can change the safe-area inset (a rotation), so drop the cached
	// reading before re-placing.
	function onResize() {
		safeAreaBottomCache = null;
		measure();
	}

	function observeAnchor(el: HTMLElement | null | undefined) {
		if (!ro) return;
		if (observedAnchor) ro.unobserve(observedAnchor);
		observedAnchor = el ?? null;
		if (observedAnchor) ro.observe(observedAnchor);
	}

	if (typeof document !== 'undefined') {
		// Render the card at the document body, not where the button sits, so no
		// ancestor can act as its containing block. A transform, filter,
		// will-change or contain on an ancestor, and just as importantly a finished
		// enter animation, would otherwise position this fixed card against that
		// ancestor instead of the viewport. Chrome keeps the transform of a
		// `both`/`forwards` animation as a containing block after it ends, which is
		// why the card read differently inside the calendar's animated view than in
		// a plain card. At the body it measures against the viewport everywhere.
		document.body.appendChild(node);
		ro?.observe(node);
		observeAnchor(opts.anchor);
		// The band moves when the chrome resizes (the header or the tab bar), so
		// watch those too, and the page box for a reflow above the button. Together
		// with the scroll, resize and animation listeners below, the card re-places
		// on any layout, scroll or resize change.
		const header = document.querySelector<HTMLElement>('[data-app-header]');
		const tabbar = document.querySelector<HTMLElement>('[data-app-tabbar]');
		if (header) ro?.observe(header);
		if (tabbar) ro?.observe(tabbar);
		ro?.observe(document.body);
		node.style.position = 'fixed';
		node.style.margin = '0';
		node.style.right = 'auto';
		node.style.bottom = 'auto';
		place();
		// A second pass after the first paint catches late layout and font swaps.
		measure();
		window.addEventListener('scroll', measure, true);
		window.addEventListener('resize', onResize);
		window.visualViewport?.addEventListener('resize', measure);
		// A running enter animation on an ancestor makes it a containing block while
		// it plays, so re-place once each animation or transition settles.
		document.addEventListener('animationend', measure, true);
		document.addEventListener('transitionend', measure, true);
	}

	return {
		update(next: AnchorOptions) {
			if (next.anchor !== opts.anchor) observeAnchor(next.anchor);
			opts = next;
			measure();
		},
		destroy() {
			if (frame) cancelAnimationFrame(frame);
			ro?.disconnect();
			if (typeof window !== 'undefined') {
				window.removeEventListener('scroll', measure, true);
				window.removeEventListener('resize', onResize);
				window.visualViewport?.removeEventListener('resize', measure);
				document.removeEventListener('animationend', measure, true);
				document.removeEventListener('transitionend', measure, true);
			}
			// The action moved the card to the document body, so it removes it too.
			// The card's own `{#if}` only covers closing the popover; an ancestor
			// unmount tears down the page tree and would leave the moved card
			// attached to the body with nothing owning it.
			node.remove();
		},
	};
}

export interface DragToDayOptions {
	/** Called with the day the card was dropped on. */
	onDropDay: (day: number) => void;
	/** How long a touch must be held (ms) before the drag starts. */
	holdMs?: number;
}

/**
 * Svelte action for moving a card to another day with one pointer interaction.
 * On a mouse or pen a drag starts as soon as the pointer clearly moves; on a
 * touch screen the runner presses and holds for a moment, then drags, so a
 * plain swipe still scrolls the page and a short tap still opens the card.
 * The card lifts while it is held and the day under the pointer highlights.
 * The drop day is read from the `data-drop-day` attribute on the day rows.
 *
 * Only transform and opacity move the lifted card, so nothing reflows, and the
 * lift is left out under prefers-reduced-motion.
 */
export function dragToDay(node: HTMLElement, options: DragToDayOptions) {
	const holdMs = options.holdMs ?? 250;
	const moveTol = 8; // px of travel that counts as a scroll, not a hold
	let onDropDay = options.onDropDay;
	// Suppress the iOS callout across the whole surface, so a press-and-hold to
	// start a drag never pops the copy menu.
	node.style.setProperty('-webkit-touch-callout', 'none');

	let pointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let active = false;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let target: HTMLElement | null = null;

	/** The day row under a viewport point, or null when the pointer is elsewhere. */
	function dropRowAt(x: number, y: number): HTMLElement | null {
		let el = document.elementFromPoint(x, y);
		// The lifted card can overlap a neighbour; look through it to the row.
		if (el && node.contains(el)) {
			const previous = node.style.pointerEvents;
			node.style.pointerEvents = 'none';
			el = document.elementFromPoint(x, y);
			node.style.pointerEvents = previous;
		}
		return el instanceof HTMLElement ? el.closest<HTMLElement>('[data-drop-day]') : null;
	}

	function highlight(row: HTMLElement | null) {
		if (row === target) return;
		target?.classList.remove('is-drop-target');
		target = row;
		target?.classList.add('is-drop-target');
	}

	function activate(pointer: number, x: number, y: number) {
		active = true;
		node.classList.add('is-dragging');
		node.style.userSelect = 'none';
		// Once the drag is live, keep the browser from claiming the gesture as a
		// scroll, so the card keeps moving with the pointer.
		node.style.touchAction = 'none';
		try {
			node.setPointerCapture(pointer);
		} catch {
			// capture is a nicety; the drag still works without it
		}
		highlight(dropRowAt(x, y));
	}

	function clearHold() {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = undefined;
		}
	}

	function endDrag() {
		clearHold();
		if (active) {
			node.classList.remove('is-dragging');
			node.style.userSelect = '';
			node.style.touchAction = '';
		}
		active = false;
		highlight(null);
	}

	/** Swallow the click the browser fires after a drag, so a tap does not open. */
	function suppressNextClick() {
		const swallow = (e: MouseEvent) => {
			e.preventDefault();
			e.stopImmediatePropagation();
			document.removeEventListener('click', swallow, true);
		};
		document.addEventListener('click', swallow, true);
		setTimeout(() => document.removeEventListener('click', swallow, true), 400);
	}

	function down(e: PointerEvent) {
		if (pointerId !== null) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		pointerId = e.pointerId;
		startX = e.clientX;
		startY = e.clientY;
		// A touch waits for a hold, so a swipe scrolls and a tap opens the card.
		if (e.pointerType === 'touch') {
			clearHold();
			holdTimer = setTimeout(() => {
				holdTimer = undefined;
				activate(e.pointerId, startX, startY);
			}, holdMs);
		}
	}

	function move(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		if (!active) {
			const moved =
				Math.abs(e.clientX - startX) > moveTol || Math.abs(e.clientY - startY) > moveTol;
			if (!moved) return;
			if (holdTimer) {
				// Moved before the hold completed: this is a scroll, not a drag.
				clearHold();
				pointerId = null;
			} else if (e.pointerType !== 'touch') {
				// A mouse or pen drag starts as soon as the pointer moves.
				activate(e.pointerId, e.clientX, e.clientY);
			}
			return;
		}
		highlight(dropRowAt(e.clientX, e.clientY));
	}

	function up(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		const wasActive = active;
		const day = target ? Number(target.dataset.dropDay) : null;
		endDrag();
		try {
			node.releasePointerCapture(e.pointerId);
		} catch {
			// already released
		}
		pointerId = null;
		if (wasActive) {
			suppressNextClick();
			if (day != null && Number.isInteger(day)) onDropDay(day);
		}
	}

	function cancel(e: PointerEvent) {
		if (pointerId === null || e.pointerId !== pointerId) return;
		endDrag();
		pointerId = null;
	}

	// While a touch drag is active, stop the page from scrolling under it.
	function onTouchMove(e: TouchEvent) {
		if (active) e.preventDefault();
	}

	node.addEventListener('pointerdown', down);
	node.addEventListener('pointermove', move);
	node.addEventListener('pointerup', up);
	node.addEventListener('pointercancel', cancel);
	node.addEventListener('touchmove', onTouchMove, { passive: false });

	return {
		update(next: DragToDayOptions) {
			onDropDay = next.onDropDay;
		},
		destroy() {
			endDrag();
			pointerId = null;
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', cancel);
			node.removeEventListener('touchmove', onTouchMove);
			node.style.userSelect = '';
			node.style.touchAction = '';
			node.style.removeProperty('-webkit-touch-callout');
		},
	};
}
