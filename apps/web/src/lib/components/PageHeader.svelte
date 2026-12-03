<script lang="ts">
	/**
	 * The page's title block: an optional eyebrow over the h1, with the space-7
	 * gap under the title that docs/design-spacing.md gives a page title. This
	 * is the one header every settings and metric page draws, so a page title
	 * renders the same everywhere. The app header breadcrumb already names
	 * the page, so the eyebrow only draws when a page has more to say than the
	 * trail does. The way back is the breadcrumb, so there is no back control of
	 * its own; `from` stays in the type because the metric pages pass it.
	 */
	let {
		eyebrow,
		title,
		from,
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