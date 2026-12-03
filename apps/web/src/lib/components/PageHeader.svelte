<script lang="ts">
	/**
	 * The page's own title block: an optional eyebrow above the title, and the
	 * space-7 gap under the block, which is the distance to the first section
	 * (docs/design-spacing.md). The way back is the app header's breadcrumb, so
	 * this carries no back control of its own. It replaces the old
	 * SettingsHeader and MetricHeader, which drew the same block twice.
	 */
	let { title, eyebrow }: { title: string; eyebrow?: string } = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>