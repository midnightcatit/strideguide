<script lang="ts">
	/**
	 * The page's own heading: one h1 for the title, with an optional eyebrow
	 * above it for a page that has more to say than the breadcrumb does. The
	 * way back is the app header's breadcrumb, so this carries no back control
	 * of its own. It owns the space-7 (mb-7) gap under the heading, from
	 * docs/design-spacing.md, so a page never sets it. `from` stays in the
	 * type for the call sites that already pass it.
	 */
	let {
		title,
		eyebrow,
		from,
	}: {
		title: string;
		eyebrow?: string;
		from?: string;
	} = $props();
</script>

<header class="mb-7">
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h1 class="page-title {eyebrow ? 'mt-1' : ''}">{title}</h1>
</header>