<script lang="ts">
	/**
	 * The title block at the top of a page: an optional eyebrow above the
	 * title, then the space-7 gap under the whole block (docs/design-spacing.md).
	 * This owns what SettingsHeader and MetricHeader each did on their own, so
	 * a page has one title component to reach for. The way back to the parent
	 * page is the app header's breadcrumb, so there is no back control here;
	 * `from` stays in the type because the metric pages compute it for this
	 * header and pass it through, and nothing in the header uses it.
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