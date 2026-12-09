<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';

	/**
	 * A vertical scroll region that shows a soft gradient at the edge it can still
	 * scroll toward, so content that runs past the box reads as scrollable instead
	 * of simply cut off. The fade is built from the page surface colour and is a
	 * deliberate choice over a visible scrollbar, which the app hides everywhere
	 * (see research/2026-11-29-scroll-affordances.md).
	 *
	 * `class` sizes the scrolling element: give it a max height (for example
	 * `max-h-[45vh]`) and the region scrolls inside that, or leave it off and it
	 * grows with its content and never overscrolls. `frameClass` sizes the wrapper,
	 * which is where a flex parent hands down a bounded height (the add sheet).
	 */
	let {
		class: className = '',
		frameClass = '',
		contentClass = '',
		chain = false,
		label,
		children,
	}: {
		class?: string;
		frameClass?: string;
		/** Classes for the wrapper around the children. When the caller needs the
		 *  children to fill the box (a flex child that should take the height and
		 *  scroll its own list), pass the same flex sizing here, because this
		 *  wrapper otherwise sits between the box and the children as a plain
		 *  block and would stop `flex-1` reaching them. */
		contentClass?: string;
		/** Let a scroll gesture chain to the page at the edges instead of being
		 *  contained. Use for a bounded list on a page that scrolls, so a gesture
		 *  starting inside it can still reach the rest of the page. */
		chain?: boolean;
		label?: string;
		children: Snippet;
	} = $props();

	let body = $state<HTMLElement | null>(null);
	let content = $state<HTMLElement | null>(null);
	// Whether there is more to scroll. False until measured, and false when the
	// content fits, so a short list shows no fade and, importantly, does not trap
	// the page's own scroll (see the note on sg-contains below).
	let overflow = $state(false);
	let atTop = $state(true);
	let atBottom = $state(true);

	function measure() {
		if (!body) return;
		const max = body.scrollHeight - body.clientHeight;
		overflow = max > 1;
		atTop = body.scrollTop <= 1;
		atBottom = body.scrollTop >= max - 1;
	}

	onMount(() => {
		measure();
		// Watch both the box and its content: the box changes with the viewport or a
		// flex parent, the content with a filter, a tap that reveals more, or the
		// list itself. A resize of either re-decides which edges to fade.
		const observer = new ResizeObserver(measure);
		if (body) observer.observe(body);
		if (content) observer.observe(content);
		return () => observer.disconnect();
	});
</script>

<div class="sg-scroll-frame {frameClass}">
	<!-- The box scrolls. scroll-modern keeps the app wide scrollbar rule in force.
	     The body carries the caller's sizing class. sg-contains is set only while
	     the box actually has somewhere to scroll, so a body that grows with its
	     content never pins a scroll gesture: a scroll container with no overflow is
	     always at its boundary, and overscroll-behavior: contain there would stop
	     the page behind from scrolling at all. A caller that sets chain opts out,
	     letting the gesture reach the page even at an edge. -->
	<div
		class="sg-scroll-body scroll-modern {className}"
		class:sg-contains={overflow && !chain}
		bind:this={body}
		onscroll={measure}
		role={label ? 'region' : undefined}
		aria-label={label}
	>
		<div class={contentClass} bind:this={content}>
			{@render children()}
		</div>
	</div>
	<!-- Two fades, one per edge. They never intercept a tap, so the top and bottom
	     rows stay fully tappable while they are partly faded. -->
	<span class="sg-scroll-edge sg-scroll-edge-top" data-on={overflow && !atTop} aria-hidden="true"></span>
	<span class="sg-scroll-edge sg-scroll-edge-bottom" data-on={overflow && !atBottom} aria-hidden="true"></span>
</div>

<style>
	.sg-scroll-frame {
		position: relative;
		min-width: 0;
	}
	.sg-scroll-body {
		overflow-y: auto;
		overflow-x: hidden;
	}
	/*
	 * Trap the scroll only when the box has overflow of its own. A region that fits
	 * its content is always at a scroll boundary, so contain there would block the
	 * page from scrolling while the finger is over the region.
	 */
	.sg-scroll-body.sg-contains {
		overscroll-behavior: contain;
	}
	/*
	 * The soft edge. A gradient from the surface colour to transparent, drawn over
	 * the scrolling content and fading in only when there is more past that edge.
	 * --scroll-edge-color lets a caller match a surface other than the page; it
	 * defaults to the paper background the onboarding steps sit on.
	 */
	.sg-scroll-edge {
		position: absolute;
		left: 0;
		right: 0;
		height: 2.25rem;
		pointer-events: none;
		opacity: 0;
		transition: opacity var(--dur-1) var(--ease-out);
	}
	.sg-scroll-edge-top {
		top: 0;
		background: linear-gradient(to bottom, var(--scroll-edge-color, var(--paper)), transparent);
	}
	.sg-scroll-edge-bottom {
		bottom: 0;
		background: linear-gradient(to top, var(--scroll-edge-color, var(--paper)), transparent);
	}
	.sg-scroll-edge[data-on='true'] {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.sg-scroll-edge {
			transition: none;
		}
	}
</style>
