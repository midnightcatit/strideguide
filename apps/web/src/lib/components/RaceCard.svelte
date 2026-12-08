<script lang="ts">
	import FlagIcon from 'phosphor-svelte/lib/FlagIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';

	/**
	 * The goal race day. Shown in place of the normal workout card, so the day
	 * reads as the point the whole plan was built for.
	 */
	let {
		name,
		dateLabel,
		line = 'All that training comes down to today. Go and enjoy it.',
		logged = false,
		onLog,
	}: {
		name: string;
		dateLabel: string;
		line?: string;
		logged?: boolean;
		onLog?: () => void;
	} = $props();
</script>

<article class="stage-card lift relative overflow-hidden rounded-xl border border-signal-ink bg-signal-wash p-5 sm:p-6">
	<div class="absolute left-0 top-0 h-full w-1 bg-signal" aria-hidden="true"></div>

	<div class="relative">
		<div class="flex items-center gap-2">
			<span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-signal-ink text-paper" aria-hidden="true">
				<FlagIcon class="h-4 w-4" />
			</span>
			<p class="tabular text-xs uppercase tracking-widest text-signal-ink">Race day</p>
		</div>

		<h2 class="page-title mt-3 leading-tight">{name}</h2>
		<p class="tabular mt-1 text-sm text-signal-ink">{dateLabel}</p>
		<p class="mt-3 text-sm leading-relaxed text-signal-ink">{line}</p>
	</div>

	{#if onLog && !logged}
		<button
			type="button"
			onclick={onLog}
			class="relative mt-4 w-full rounded-md bg-signal-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90"
		>
			Log result
		</button>
	{:else if logged}
		<p class="relative mt-4 flex items-center gap-2 text-sm font-medium text-signal-ink">
			<span class="flex h-5 w-5 items-center justify-center rounded-full bg-signal-ink text-paper" aria-hidden="true">
				<CheckIcon class="h-3 w-3" weight="bold" />
			</span>
			Result logged
		</p>
	{/if}
</article>
