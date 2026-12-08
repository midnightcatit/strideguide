<script lang="ts">
	import Card from './Card.svelte';

	/**
	 * One drill-in card. The whole card is a link, its title is the heading the
	 * card is labelled by, and a decorative chevron marks it as a way in. The call
	 * site passes the path and the card carries the origin query, so a drill-in
	 * surface can offer the way back. The body is the caller's preview.
	 */
	let {
		href,
		title,
		from = '/progress',
		children,
	}: {
		href: string;
		title: string;
		from?: string;
		children?: import('svelte').Snippet;
	} = $props();

	const headingId = `drill-${crypto.randomUUID()}`;
	const to = $derived.by(() => {
		const url = new URL(href, 'http://local');
		url.searchParams.set('from', from);
		return `${url.pathname}${url.search}`;
	});
</script>

<a href={to} rel="prefetch" class="lift block h-full rounded-xl" aria-labelledby={headingId}>
	<Card tone="sunken" class="flex h-full flex-col">
		<div class="flex items-start justify-between gap-2">
			<h3 id={headingId} class="card-title">{title}</h3>
			<span class="text-lg leading-none text-steel" aria-hidden="true">›</span>
		</div>
		<div class="mt-3 flex-1">
			{@render children?.()}
		</div>
	</Card>
</a>
