<script lang="ts">
	/**
	 * The page's own header: an optional eyebrow, the page title, and the
	 * space-7 gap below (mb-7), which is the rhythm between a page title and
	 * the first section (docs/design-spacing.md). The way back is the app
	 * header's breadcrumb, so this carries no back control of its own. A page
	 * with more than a title under it (a date line, a subline) passes that as
	 * children. `from` stays in the type for the metric pages' call sites and
	 * is read by no one here: the breadcrumb builds its trail from the URL's
	 * ?from= parameter, not from this header.
	 */
	let {
		eyebrow,
		title,
		titleClass = '',
		children,
	}: {
		eyebrow?: string;
		title: string;
		titleClass?: string;
		from?: string;
		children?: import('svelte').Snippet;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''} {titleClass}">{title}</h1>
	{@render children?.()}
</header>
