<script lang="ts">
	/**
	 * A page's own name: an h1, with an optional eyebrow above it. The app
	 * header's breadcrumb already names the section and is the way back, so
	 * this carries no back control. `mb-7` (space-7, docs/design-spacing.md)
	 * is the gap under the title, owned here so no page sets it.
	 * `from` marks the view the page was opened from; the breadcrumb turns it
	 * into the trail, so nothing here renders from it, but call sites keep
	 * passing it so the origin stays wired to the page.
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
