<script lang="ts">
	/**
	 * The page's own title block: an optional eyebrow above the h1, and the
	 * space-7 gap under the block that the rest of the page starts from (see
	 * docs/design-spacing.md). Replaces the two headers this was collapsed
	 * from, SettingsHeader and MetricHeader. The way back is the app header's
	 * breadcrumb, so there is no back control here. `from` is accepted only so
	 * call sites that already read it for the trail can keep passing it; the
	 * header never uses it.
	 */
	let {
		eyebrow,
		title,
		from: _from,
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