<script lang="ts">
	/**
	 * The page's own name: an optional eyebrow above the title, then space-7
	 * (mb-7) under the block, from docs/design-spacing.md, so a page never sets
	 * the gap under its title itself. The way back is the app header's
	 * breadcrumb, so no back control lives here; `from` stays in the type
	 * because metric pages pass it for their own links.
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