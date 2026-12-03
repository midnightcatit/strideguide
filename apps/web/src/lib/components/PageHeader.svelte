<script lang="ts">
	/**
	 * The page's own heading: an optional eyebrow over the title, then space-7
	 * (mb-7) below, the gap docs/design-spacing.md gives between a page title
	 * and the first section. This is the one page header: it replaced
	 * SettingsHeader and MetricHeader, which rendered the same heading twice.
	 * The way back to a parent is the app header's breadcrumb, so it carries no
	 * back control; `from` stays in the type because the metric pages pass the
	 * view they came from.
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
	{#if eyebrow}<p class="eyebrow">{eyebrow}</p>{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>