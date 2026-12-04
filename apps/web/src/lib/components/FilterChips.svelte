<script lang="ts" generics="T extends string">
	import { onMount } from 'svelte';

	/**
	 * One row of filter chips, the shared shape every filter row in the workout
	 * pickers uses: a category row, a body-part row, the composer's move filters.
	 * The selected chip is filled with the signal wash, an unselected one is a
	 * quiet outline, and every chip keeps a 44px tap target.
	 *
	 * The row stays one line tall and scrolls sideways instead of wrapping, so a
	 * long set like the body parts never eats the vertical space of the list it
	 * filters. The app hides scrollbars everywhere, so the strip draws its own
	 * cue: a soft fade over the right edge, shown only while there is more to
	 * scroll toward, the same affordance ScrollArea uses for its top and bottom.
	 */
	let {
		options,
		value = $bindable(),
		label,
		class: className = '',
	}: {
		options: { key: T; label: string }[];
		value: T;
		/** The group's name for a screen reader. */
		label: string;
		class?: string;
	} = $props();

	let body = $state<HTMLElement | null>(null);
	let content = $state<HTMLElement | null>(null);
	// Whether there is still a chip past the right edge. False until measured, so
	// a row that fits shows no fade.
	let moreRight = $state(false);

	function measure() {
		if (!body) return;
		const max = body.scrollWidth - body.clientWidth;
		moreRight = max > 1 && body.scrollLeft < max - 1;
	}

	onMount(() => {
		measure();
		// Watch the strip and its content: the strip changes with the viewport, the
		// content with the options a filter swap reveals.
		const observer = new ResizeObserver(measure);
		if (body) observer.observe(body);
		if (content) observer.observe(content);
		return () => observer.disconnect();
	});
</script>

<div class="relative min-w-0 {className}">
	<div
		bind:this={body}
		onscroll={measure}
		role="group"
		aria-label={label}
		class="scroll-modern flex overflow-x-auto overflow-y-hidden py-1"
	>
		<div class="flex w-max gap-1.5" bind:this={content}>
			{#each options as o (o.key)}
				<button
					type="button"
					aria-pressed={value === o.key}
					onclick={() => (value = o.key)}
					class="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border px-3 text-xs {value === o.key
						? 'border-signal-ink bg-signal-wash font-medium text-signal-ink'
						: 'border-hairline text-steel hover:border-steel'}"
				>
					{o.label}
				</button>
			{/each}
		</div>
	</div>
	<span class="sg-chip-fade" data-on={moreRight} aria-hidden="true"></span>
</div>

<style>
	/*
	 * A short fade from the surface colour, drawn over the right edge of the
	 * strip. pointer-events: none keeps the last chip fully tappable under it,
	 * and --scroll-edge-color lets a caller match a surface other than paper.
	 */
	.sg-chip-fade {
		position: absolute;
		top: 0;
		bottom: 0;
		right: 0;
		width: 1.75rem;
		pointer-events: none;
		opacity: 0;
		transition: opacity var(--dur-1) var(--ease-out);
		background: linear-gradient(to right, transparent, var(--scroll-edge-color, var(--paper)));
	}
	.sg-chip-fade[data-on='true'] {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.sg-chip-fade {
			transition: none;
		}
	}
</style>
