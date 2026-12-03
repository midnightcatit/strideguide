<script lang="ts">
	/**
	 * The page's h1 block: an optional eyebrow above the title, and the
	 * space-7 (`mb-7`) gap to the first block of content, from
	 * docs/design-spacing.md. Replaces SettingsHeader and MetricHeader, which
	 * were the same block in two words. The app header breadcrumb already
	 * names the page, so the eyebrow is only drawn when a page has a reason
	 * to say more than the trail does. The way back is the breadcrumb, so
	 * this carries no back control of its own. `from` and `back`/`backLabel`
	 * stay in the type for the call sites.
	 */
	let {
		eyebrow,
		title,
		from,
	}: {
		eyebrow?: string;
		title: string;
		from?: string;
		back?: string;
		backLabel?: string;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>