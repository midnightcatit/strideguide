<script lang="ts">
	/**
	 * The page title block: an optional eyebrow above the h1, and the mb-7
	 * (space-7) gap below, so every page title sits at the same rhythm. This is
	 * the one header left; it replaces SettingsHeader (title only) and
	 * MetricHeader (eyebrow + title). The app header breadcrumb already names
	 * the section, so the eyebrow only draws when a page has something to add
	 * beyond the trail, and the way back is the breadcrumb itself, so there is
	 * no back control here.
	 */
	let { eyebrow, title }: { eyebrow?: string; title: string } = $props();
</script>

<header class="mb-7">
	{#if eyebrow}<p class="eyebrow">{eyebrow}</p>{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>