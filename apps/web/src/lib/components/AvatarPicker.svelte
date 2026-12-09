<script lang="ts">
	import { untrack } from 'svelte';
	import Avatar from '$lib/components/Avatar.svelte';

	/**
	 * The avatar picker in Settings. The face draws from a seed: the runner's own
	 * stored seed when they have one, else the default, their account id. Shuffle
	 * rolls a fresh batch of faces to browse; picking one stores its seed, and
	 * "Use the default" clears the choice back to the account id.
	 */
	let {
		seed = $bindable(''),
		defaultSeed,
		name,
	}: {
		/** The stored seed, or an empty string for the default. Bindable draft. */
		seed?: string;
		/** The stable seed the default draws from: the runner's account id. */
		defaultSeed: string;
		name?: string | null;
	} = $props();

	// The batch the suggested faces come from. A separate value from the seed, so
	// browsing alternatives never has to change the current avatar to show them.
	// Seeded once from the current choice; a shuffle rolls a new batch.
	let batch = $state(untrack(() => seed || defaultSeed));
	// Set once the runner touches the batch, by shuffling or picking an option, so
	// the stored choice arriving late does not replace what they are looking at.
	let touched = $state(false);

	// A direct visit renders before auth and the stored prefs load, so the batch
	// above can be seeded empty. Track the current choice until the runner
	// touches the batch, then leave their batch alone.
	$effect(() => {
		const base = seed || defaultSeed;
		if (touched || !base) return;
		batch = base;
	});

	// The settings API caps the stored seed at 64 characters, so an option built
	// by appending to the batch must stay within that. The first option is the
	// batch itself, kept as a valid choice; the rest trim the base to leave room
	// for the suffix, staying distinct and within the limit.
	const count = 5;
	const MAX_SEED = 64;
	function optionSeed(base: string, i: number): string {
		if (i === 0) return base;
		const suffix = `.${i}`;
		const room = base.length >= MAX_SEED ? MAX_SEED - 3 : MAX_SEED - suffix.length;
		return base.slice(0, room) + suffix;
	}
	const options = $derived(Array.from({ length: count }, (_, i) => optionSeed(batch, i)));
	const previewSeed = $derived(seed || defaultSeed);
	const isDefault = $derived(!seed);

	function shuffle() {
		touched = true;
		batch = Math.random().toString(36).slice(2, 10);
	}

	function useDefault() {
		seed = '';
	}
</script>

<div class="flex items-center gap-4">
	<Avatar seed={previewSeed} name={name} size="h-16 w-16" iconClass="h-7 w-7" />
	<div class="min-w-0">
		<p class="font-medium">Avatar</p>
		<p class="mt-1 text-xs text-steel">
			A face drawn for you from your account, the same on every device. Shuffle for another batch,
			or pick one below.
		</p>
	</div>
</div>

<div class="mt-3 flex flex-wrap gap-2">
	<button
		type="button"
		onclick={shuffle}
		class="min-h-11 rounded-lg border border-hairline px-3 text-xs font-medium text-steel hover:border-signal hover:text-signal-ink"
	>
		Shuffle
	</button>
	<button
		type="button"
		onclick={useDefault}
		disabled={isDefault}
		class="min-h-11 rounded-lg border border-hairline px-3 text-xs font-medium text-steel hover:border-signal hover:text-signal-ink disabled:opacity-40"
	>
		Use the default
	</button>
</div>

<div class="mt-3 grid grid-cols-5 gap-1.5">
	{#each options as option (option)}
		<button
			type="button"
			aria-pressed={option === seed}
			aria-label="Choose this avatar"
			onclick={() => {
				touched = true;
				seed = option;
			}}
			class="no-press flex items-center justify-center rounded-full border-2 {option === seed
				? 'border-signal-ink'
				: 'border-transparent'}"
		>
			<Avatar seed={option} size="h-11 w-11" />
		</button>
	{/each}
</div>
