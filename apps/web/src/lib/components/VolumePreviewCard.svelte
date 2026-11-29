<script lang="ts">
	import Card from './Card.svelte';
	import MiniBarStrip from '$lib/components/MiniBarStrip.svelte';
	import ProportionBar from '$lib/components/charts/ProportionBar.svelte';
	import VolumeDetailSheet from '$lib/components/VolumeDetailSheet.svelte';
	import { TRAINING_PROGRESS } from '$lib/chartPalette';
	import { fmtDistance } from '$lib/prefs.svelte';
	import { volumeStanding, volumeTrend, type WeekVolume } from '$lib/volume';

	/**
	 * Volume at a glance, and the way into its detail. The headline is this
	 * week's running distance read against the plan's own target, with the week's
	 * phase beside it; the strip below is the shape of the recent completed weeks.
	 * Tapping opens the detail sheet, which names the weeks, the target and the
	 * phase, and what is coming. The number is planned running only, so a week
	 * with no target says so rather than drawing a bar against nothing.
	 */
	let {
		current,
		recent,
		upcoming,
		from = '/progress',
	}: {
		current: WeekVolume | null;
		recent: WeekVolume[];
		upcoming: WeekVolume[];
		from?: string;
	} = $props();

	let open = $state(false);
	const standing = $derived(current ? volumeStanding(current.doneKm, current.targetKm) : null);
	const trend = $derived(volumeTrend(recent.map((w) => w.doneKm)));
	const trendCaption = $derived.by(() => {
		if (!recent.length) return '';
		const span = recent.length === 1 ? 'Last week' : `Last ${recent.length} weeks`;
		const word = trend.direction === 'up' ? 'rising' : trend.direction === 'down' ? 'falling' : '';
		return word ? `${span}, ${word}` : span;
	});
	const label = $derived.by(() => {
		if (!current) return 'Volume. No week in progress. Open the detail.';
		if (standing?.hasTarget) {
			return `Volume. ${fmtDistance(current.doneKm)} of ${fmtDistance(current.targetKm)} this week. Open the detail.`;
		}
		return `Volume. ${fmtDistance(current.doneKm)} this week, no target. Open the detail.`;
	});
</script>

<button
	type="button"
	onclick={() => (open = true)}
	class="lift block h-full w-full rounded-xl text-left"
	aria-haspopup="dialog"
	aria-label={label}
>
	<Card tone="sunken" class="flex h-full flex-col">
		<div class="flex items-baseline justify-between gap-2">
			<p class="tabular text-[10px] uppercase tracking-widest text-steel">Volume</p>
			{#if current?.phase}
				<span class="tabular rounded-full bg-paper px-2 py-0.5 text-[10px] uppercase tracking-wide text-steel">{current.phase}</span>
			{/if}
		</div>

		{#if current}
			<p class="tabular mt-1 text-xl font-semibold">
				{fmtDistance(current.doneKm)}{#if standing?.hasTarget}<span class="text-sm font-normal text-steel"> of {fmtDistance(current.targetKm)}</span>{/if}
			</p>
			{#if standing?.hasTarget}
				<div class="mt-2.5" aria-hidden="true">
					<ProportionBar
						segments={[
							{ label: 'done', value: current.doneKm, opacity: 1 },
							{ label: 'left', value: standing.remainingKm, opacity: 0.16 },
						]}
						color={TRAINING_PROGRESS}
						height={8}
					/>
				</div>
				<p class="tabular mt-1.5 text-[11px] text-steel">{standing.percent}% of this week's target</p>
			{:else}
				<p class="mt-1.5 text-[11px] text-steel">No volume target for this week.</p>
			{/if}
		{:else}
			<p class="mt-1 text-sm text-steel">No week in progress.</p>
		{/if}

		{#if recent.length}
			<div class="mt-2.5" aria-hidden="true">
				<MiniBarStrip values={recent.map((w) => w.doneKm)} color={TRAINING_PROGRESS} height={22} minBarRatio={0.14} />
			</div>
			<p class="tabular mt-1 text-[10px] text-steel">{trendCaption}</p>
		{/if}

		<p class="mt-auto pt-2 text-[11px] text-signal-ink">See the detail →</p>
	</Card>
</button>

<VolumeDetailSheet {open} {current} {recent} {upcoming} {from} onClose={() => (open = false)} />
