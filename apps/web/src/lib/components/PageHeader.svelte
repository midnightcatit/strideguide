<script lang="ts">
	/**
	 * A page's own header: an optional eyebrow over the page title, with the
	 * `space-7` rhythm (mb-7) under it that the page's first block follows. It
	 * owns no back control: the way back is the app header's breadcrumb, so a
	 * page never needs one of its own. This replaces SettingsHeader and
	 * MetricHeader, which were the same header drawn twice.
	 */
	let {
		eyebrow,
		title,
	}: {
		eyebrow?: string;
		title: string;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>
