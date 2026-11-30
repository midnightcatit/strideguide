<script lang="ts">
	import type { Modality } from '$lib/plan';
	import { modalityMarkKind } from '$lib/modalityMark';

	/**
	 * A tiny marker for a session's modality, so the same session draws the same
	 * shape wherever it appears. Every mark is drawn as one family: the same 12 by
	 * 12 box, the same 1.5 line weight, round caps and joins, and a filled head on
	 * the figures, so the three that matter most, running, strength and mobility,
	 * read apart even at the smallest size. A run leans into a stride, strength is
	 * a symmetric dumbbell, mobility stretches arms up and feet apart, and walk,
	 * cross-training and recovery each have their own silhouette. The marker is
	 * presentational; the surface around it carries the meaning, so it is hidden
	 * from assistive tech.
	 */
	let {
		modality,
		type = null,
		size = 'h-2 w-2',
	}: { modality: Modality; type?: string | null; size?: string } = $props();

	const kind = $derived(modalityMarkKind(modality, type));
</script>

<svg
	class={size}
	viewBox="0 0 12 12"
	fill="none"
	stroke="currentColor"
	stroke-width="1.5"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if kind === 'strength'}
		<path d="M2.9 4.1v3.8M9.1 4.1v3.8" />
		<path d="M2.9 6h6.2" />
	{:else if kind === 'stretch'}
		<circle cx="6" cy="2.5" r="1.15" fill="currentColor" stroke="none" />
		<path d="M6 3.9v3.5" />
		<path d="M6 4.9 3.7 2.9M6 4.9 8.3 2.9" />
		<path d="M6 7.4 4.4 10.4M6 7.4 7.6 10.4" />
	{:else if kind === 'run'}
		<circle cx="7.5" cy="2.5" r="1.15" fill="currentColor" stroke="none" />
		<path d="M7.1 3.7 6.2 6.9" />
		<path d="M6.9 4.6 8.8 5.6M6.9 4.6 4.9 4.2" />
		<path d="M6.2 6.9 8.4 8.2 9 10.1M6.2 6.9 4.2 8.4 3.5 10.1" />
	{:else if kind === 'walk'}
		<circle cx="6" cy="2.6" r="1.15" fill="currentColor" stroke="none" />
		<path d="M6 3.8v3.3" />
		<path d="M6 4.8 4.5 6M6 4.8 7.4 5.9" />
		<path d="M6 7.1 7.3 8.9 7.1 10.6M6 7.1 4.8 9 5.2 10.6" />
	{:else if kind === 'cross-train'}
		<circle cx="3.1" cy="8.4" r="1.9" />
		<circle cx="8.9" cy="8.4" r="1.9" />
		<path d="M3.1 8.4 6 4.9 8.9 8.4" />
		<path d="M6 4.9 7 8.4" />
		<path d="M6 4.9 4.9 4.1" />
	{:else}
		<path d="M2.7 9.3C2.7 5.6 5.8 2.7 9.3 2.7 9.3 6.4 6.2 9.3 2.7 9.3Z" />
		<path d="M2.7 9.3C4.6 7.3 7 4.9 9.3 2.7" />
	{/if}
</svg>
