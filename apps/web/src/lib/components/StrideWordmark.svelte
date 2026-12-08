<script lang="ts">
	import StrideMark from './StrideMark.svelte';

	/**
	 * The wordmark: "Stride" with the S drawn as the Spine S mark, so the logo
	 * and the name read as one unit. The mark is cropped to its own glyph and
	 * sized in em, so it takes the parent's font size and sits on the text
	 * baseline at cap height like the letter it replaces. The size and colour
	 * come from the surface around it.
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<span class="font-display inline-flex items-baseline font-bold tracking-tight {className}">
	<StrideMark size="mr-[0.04em] h-[0.705em] w-[0.64em]" viewBox="5.5 5.2 14.05 15.5" />
	<span>tride</span>
</span>
