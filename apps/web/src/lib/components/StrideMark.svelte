<script lang="ts">
	/**
	 * The Spine S, the app's mark. A geometric S built from three flat segments
	 * of rising weight, the plan spine thickening as the season builds toward the
	 * race, ending in a dot set at the finish (race day). It draws in
	 * currentColor, so it takes the colour of the surface around it, and it is
	 * decorative: the surface showing it carries the name, so it is hidden from
	 * assistive tech.
	 *
	 * `viewBox` defaults to the 24 unit grid the mark is drawn on. The wordmark
	 * crops to the glyph so the S sits on the text baseline like a letter.
	 */
	let {
		size = 'h-6 w-6',
		viewBox = '0 0 24 24',
		class: className = '',
	}: {
		size?: string;
		viewBox?: string;
		class?: string;
	} = $props();
</script>

<svg
	class="{size} {className}"
	{viewBox}
	aria-hidden="true"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
>
	<g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
		<path d="M17.2 6.3 H9.9 A3.15 3.15 0 0 0 9.9 12.6" stroke-width="2.1" />
		<path d="M11.3 12.6 H13.2" stroke-width="2.8" />
		<path d="M14.6 12.6 A3.15 3.15 0 0 1 14.6 18.9 H7.3" stroke-width="3.5" />
	</g>
	<circle cx="7.3" cy="18.9" r="1.6" fill="currentColor" />
</svg>
