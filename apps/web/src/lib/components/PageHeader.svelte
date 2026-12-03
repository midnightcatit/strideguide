<script lang="ts">
	/**
	 * The page's title block: an optional eyebrow above the h1, then the
	 * space-7 gap under the header that a page title owns (docs/design-spacing.md).
	 * One component for this block replaces SettingsHeader and MetricHeader,
	 * which were two copies of the same thing. The way back to the parent page
	 * is the app header's breadcrumb, so this carries no back control of its own.
	 */
	let { eyebrow, title }: { eyebrow?: string; title: string } = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>
