<script lang="ts">
	/**
	 * A fixed-size exercise still for a list row or a card. The box is set by the
	 * caller and never by the image: the image is absolutely sized to the box
	 * with object-fit, so a tall or wide source cannot stretch the row it sits in.
	 * Loading is lazy, and a missing image falls back to a quiet placeholder so
	 * the layout is identical either way.
	 */
	let {
		image,
		alt = '',
		/** Fixed box classes, e.g. "h-12 w-12". Never sized by the image. */
		size = 'h-12 w-12',
		/** Rounded-corner classes for the box. */
		rounded = 'rounded-lg',
		/** How the image fills the box: cover crops, contain letterboxes. */
		fit = 'cover',
		class: className = '',
	}: {
		image?: string;
		alt?: string;
		size?: string;
		rounded?: string;
		fit?: 'cover' | 'contain';
		class?: string;
	} = $props();
</script>

<span
	class="{size} {rounded} {className} block shrink-0 overflow-hidden border border-hairline bg-sunken"
>
	{#if image}
		<img
			src={image}
			{alt}
			loading="lazy"
			decoding="async"
			class="block h-full w-full"
			style="object-fit: {fit};"
		/>
	{:else}
		<span aria-hidden="true" class="flex h-full w-full items-center justify-center text-xs text-steel">·</span>
	{/if}
</span>
