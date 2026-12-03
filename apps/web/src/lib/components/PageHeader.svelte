<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A page's title block: an optional eyebrow, the h1, and the space-7 gap
	 * under it (docs/design-spacing.md). Extra lines a page puts under its title
	 * (a date, a subline) go in `children`. The way back is the app header's
	 * breadcrumb, so this carries no back control of its own. Section headings
	 * are SectionHeader's, not this one's.
	 */
	let {
		eyebrow,
		title,
		children,
	}: {
		eyebrow?: string;
		title: string;
		children?: Snippet;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
	{@render children?.()}
</header>