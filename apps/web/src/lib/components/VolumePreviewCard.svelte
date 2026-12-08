<script lang="ts">
	import DrillCard from './DrillCard.svelte';
	import VolumeLineChart from '$lib/components/charts/VolumeLineChart.svelte';
	import ProportionBar from '$lib/components/charts/ProportionBar.svelte';
	import { TRAINING_PROGRESS } from '$lib/chartPalette';
	import { fmtDistance } from '$lib/prefs.svelte';
	import { volumeStanding, volumeTrend, type WeekVolume } from '$lib/volume';
	import type { VolumePoint } from '$lib/volumeSeries';

	/**
	 * Volume at a glance. The headline is this week's running distance read
	 * against the plan's own target, with the week's phase beside it; the line
	 * below is the shape of the recent completed weeks. Tapping opens the volume
	 * page, which names the weeks, the target and the phase, and what is coming.
	 * The number is planned running only, so a week with no target says so rather
	 * than drawing a bar against nothing.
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

	const standing = $derived(current ? volumeStanding(current.doneKm, current.targetKm) : null);
	const trend = $derived(volumeTrend(recent.map((w) => w.doneKm)));
	const trendCaption = $derived.by(() => {
		if (!recent.length) return '';
		const span = recent.length === 1 ? 'Last week' : `Last ${recent.length} weeks`;
		const word = trend.direction === 'up' ? 'rising' : trend.direction === 'down' ? 'falling' : '';
		return word ? `${span}, ${word}` : span;
	});
	// The recent completed weeks as the line's points. The plan's own week number
	// is the tick, so the preview reads left to right as the block fills in.
	const points = $derived<VolumePoint[]>(
		recent.map((w) => ({ key: w.id, label: String(w.weekNumber), km: w.doneKm })),
	);
	const chartLabel = $derived(
		`${recent.length === 1 ? 'Last week' : `Last ${recent.length} weeks`} of distance`,
	);
</script>

<DrillCard href="/progress/volume" title="Volume" {from}>
	<div class="flex items-baseline justify-between gap-2">
		{#if current?.phase}
			<span class="tabular rounded-full bg-paper px-2 py-0.5 text-[10px] uppercase tracking-wide text-steel">{current.phase}</span>
		{/if}
	</div>

	{#if current}
		<p class="tabular text-xl font-semibold">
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
		<p class="text-sm text-steel">No week in progress.</p>
	{/if}

	{#if recent.length}
		<div class="mt-2">
			<VolumeLineChart
				points={points}
				color={TRAINING_PROGRESS}
				height={64}
				formatY={(n) => fmtDistance(n)}
				ariaLabel={chartLabel}
			/>
		</div>
		<p class="tabular mt-1 text-[10px] text-steel">{trendCaption}</p>
	{/if}
</DrillCard>
