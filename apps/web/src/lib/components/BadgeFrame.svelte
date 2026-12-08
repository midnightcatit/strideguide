<script lang="ts">
	/**
	 * The frame a badge sits in: a hexagon or a shield, drawn from simple
	 * geometry, with the caller's pictogram centred inside. The size is fixed, so
	 * a badge never reflows the grid around it. An earned badge takes the app's
	 * signal hue; an unearned one stays quiet in the sunken surface and hairline.
	 */
	let {
		shape,
		earned,
		size = 72,
		children,
	}: {
		shape: 'hexagon' | 'shield';
		earned: boolean;
		size?: number;
		children?: import('svelte').Snippet;
	} = $props();

	const HEXAGON = 'M50 3 L93 26 L93 74 L50 97 L7 74 L7 26 Z';
	const SHIELD = 'M50 4 L92 15 L92 50 C92 72 74 90 50 98 C26 90 8 72 8 50 L8 15 Z';
	const path = $derived(shape === 'hexagon' ? HEXAGON : SHIELD);
</script>

<span class="badge-frame" class:earned style="width: {size}px; height: {size}px">
	<svg class="badge-frame-svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
		<path class="badge-frame-shape" d={path} />
	</svg>
	<span class="badge-frame-icon">
		{@render children?.()}
	</span>
</span>

<style>
	.badge-frame {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
	}
	.badge-frame-svg {
		position: absolute;
		inset: 0;
	}
	.badge-frame-shape {
		fill: var(--sunken);
		stroke: var(--hairline);
		stroke-width: 3;
		stroke-linejoin: round;
	}
	.badge-frame.earned .badge-frame-shape {
		fill: var(--signal-wash);
		stroke: var(--signal-ink);
	}
	.badge-frame-icon {
		position: relative;
		display: inline-flex;
		color: var(--steel);
	}
	.badge-frame.earned .badge-frame-icon {
		color: var(--signal-ink);
	}
</style>
