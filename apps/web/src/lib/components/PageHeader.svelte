<script lang="ts">
	/**
	 * The page's own name: an optional eyebrow over the title, with the space-7
	 * gap under the title (docs/design-spacing.md) that the first block follows.
	 * The way back is the app header's breadcrumb, so this carries no back
	 * control of its own. `from` stays in the type for the metric call sites
	 * that still pass it.
	 */
	let {
		eyebrow,
		title,
	}: {
		eyebrow?: string;
		title: string;
		from?: string;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>