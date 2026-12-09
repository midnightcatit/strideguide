<script lang="ts">
	import UserIcon from 'phosphor-svelte/lib/UserIcon';
	import { avatarColorFor, avatarSvg, initialFor } from '$lib/avatar';

	/**
	 * The runner's avatar: a DiceBear face drawn from a seed. When there is no
	 * seed it falls back to the first initial on a solid colour, and with no name
	 * either to a neutral person icon. The face is an inline SVG, so it renders
	 * with no request and looks the same on every device.
	 */
	let {
		seed,
		name,
		size = 'h-9 w-9',
		class: className = '',
		iconClass = 'h-5 w-5',
	}: {
		/** The seed to draw the face from, or null to show a fallback. */
		seed: string | null;
		/** The runner's name, for the initial-letter fallback. */
		name?: string | null;
		/** Sizing classes for the circle. */
		size?: string;
		class?: string;
		/** Sizing for the neutral icon when there is no seed and no name. */
		iconClass?: string;
	} = $props();

	const initial = $derived(initialFor(name));
	const initialColor = $derived(avatarColorFor(name?.trim() || 'stride'));
</script>

{#if seed}
	<span
		class="inline-flex shrink-0 overflow-hidden rounded-full {size} {className}"
		aria-hidden="true"
	>
		{@html avatarSvg(seed)}
	</span>
{:else if initial}
	<span
		class="inline-flex shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white {size} {className}"
		style="background-color: {initialColor}"
		aria-hidden="true"
	>
		{initial}
	</span>
{:else}
	<span
		class="inline-flex shrink-0 items-center justify-center rounded-full bg-sunken text-steel {size} {className}"
		aria-hidden="true"
	>
		<UserIcon class={iconClass} />
	</span>
{/if}

<style>
	span :global(svg) {
		display: block;
		height: 100%;
		width: 100%;
	}
</style>
