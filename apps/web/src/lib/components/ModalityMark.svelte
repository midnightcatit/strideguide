<script lang="ts">
	import type { Modality } from '$lib/plan';
	import { modalityMarkKind } from '$lib/modalityMark';

	/**
	 * A tiny marker for a session's modality, so the same session draws the same
	 * shape wherever it appears: a running figure for a run, a solid dumbbell for
	 * strength, and a stretching figure, arms up and feet apart, for mobility,
	 * with one each for walking, recovery and cross-training. Every mark is
	 * hand-drawn in one style, the same 12 by 12 box and the same line weight, so
	 * they read as a family. The marker is presentational; the surface around it
	 * carries the meaning, so it is hidden from assistive tech.
	 */
	let {
		modality,
		type = null,
		size = 'h-2 w-2',
	}: { modality: Modality; type?: string | null; size?: string } = $props();

	const kind = $derived(modalityMarkKind(modality, type));
</script>

<svg class={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
	{#if kind === 'strength'}
		<rect x="0.9" y="3.7" width="1.9" height="4.6" rx="0.7" />
		<rect x="9.2" y="3.7" width="1.9" height="4.6" rx="0.7" />
		<rect x="2.7" y="5.1" width="6.6" height="1.8" rx="0.9" />
	{:else if kind === 'stretch'}
		<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="6" cy="2.6" r="1.15" fill="currentColor" stroke="none" />
			<path d="M6 4v4.2" />
			<path d="M6 5.1 3.5 3M6 5.1 8.5 3" />
			<path d="M6 8.2 4.4 11M6 8.2 7.6 11" />
		</g>
	{:else if kind === 'run'}
		<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="6.6" cy="2.4" r="1.1" fill="currentColor" stroke="none" />
			<path d="M6.4 3.5 5.7 6.9" />
			<path d="M6.2 4.4 8.5 5M6.2 4.4 4.1 3.9" />
			<path d="M5.7 6.9 8 8.1 8.6 9.9M5.7 6.9 3.8 8.5 3.2 10.1" />
		</g>
	{:else if kind === 'walk'}
		<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="6" cy="2.5" r="1.1" fill="currentColor" stroke="none" />
			<path d="M6 3.6v3.4" />
			<path d="M6 4.7 7.6 6.3M6 4.7 4.6 6" />
			<path d="M6 7 7.4 8.8 7.2 10.6M6 7 4.7 8.9 5.1 10.6" />
		</g>
	{:else if kind === 'cross-train'}
		<g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="3" cy="8.6" r="1.9" />
			<circle cx="9" cy="8.6" r="1.9" />
			<path d="M3 8.6 6.1 4.9 9 8.6" />
			<path d="M6.1 4.9 6.9 8.6" />
			<path d="M6.1 4.9 4.8 4.2" />
		</g>
	{:else if kind === 'recovery'}
		<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
			<path d="M2.6 9.4C2.6 5.6 5.8 2.6 9.4 2.6 9.4 6.4 6.2 9.4 2.6 9.4Z" />
			<path d="M2.6 9.4C4.6 7.2 7 4.8 9.4 2.6" />
		</g>
	{/if}
</svg>
