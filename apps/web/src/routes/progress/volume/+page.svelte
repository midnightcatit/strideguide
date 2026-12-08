<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { fmtDistance, prefs } from '$lib/prefs.svelte';
	import { metricOrigin, volumeBuckets } from '$lib/metrics';
	import { volumeSeries, VOLUME_RANGES, type VolumeRange } from '$lib/volumeSeries';
	import { formatDurationSeconds } from '$lib/plan';
	import { today } from '$lib/today.svelte';
	import { volumeComparisons } from '@strideguide/shared/comparisons';
	import { TRAINING_PROGRESS } from '$lib/chartPalette';
	import Card from '$lib/components/Card.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SectionHeader from '$lib/components/SectionHeader.svelte';
	import VolumeLineChart from '$lib/components/charts/VolumeLineChart.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	/**
	 * Distance: one smooth line over the chosen range, with the range's own
	 * distance, time and activity count beneath it. The W, M, Y and All toggle
	 * re-reads the same logs, so switching a range needs no fetch. The line fills
	 * its card at any width and stays flat at zero rather than breaking when a
	 * range holds no running.
	 */
	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const todayIso = $derived(today.iso);
	let range = $state<VolumeRange>('M');
	const series = $derived(volumeSeries(store.logs, range, todayIso, prefs.weekStart));
	const buckets = $derived(volumeBuckets(store.logs, todayIso, prefs.weekStart));
	const comparisons = $derived(volumeComparisons(buckets.allTimeKm));

	const RANGE_LABEL: Record<VolumeRange, string> = {
		W: 'Last 7 days',
		M: 'Last 30 days',
		Y: 'Last 12 months',
		All: 'All time',
	};

	const tiles = $derived([
		{ key: 'today', label: 'Today', km: buckets.todayKm },
		{ key: 'week', label: 'This week', km: buckets.weekKm },
		{ key: 'month', label: 'This month', km: buckets.monthKm },
		{ key: 'year', label: 'This year', km: buckets.yearKm },
		{ key: 'all', label: 'All time', km: buckets.allTimeKm },
	]);
</script>

<PageHeader title="Distance" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else if buckets.sessions === 0}
	<Card>
		<p class="text-sm text-steel">Nothing logged yet. Volume shows up here once you log a run.</p>
	</Card>
{:else}
	<Card>
		<div class="flex items-start justify-between gap-3">
			<div class="min-w-0">
				<p class="eyebrow">Distance</p>
				<p class="tabular mt-1 text-3xl font-semibold">{fmtDistance(series.totalKm)}</p>
				<p class="mt-0.5 text-xs text-steel">{RANGE_LABEL[range]}</p>
			</div>
			<div class="flex shrink-0 gap-1" role="group" aria-label="Range">
				{#each VOLUME_RANGES as r (r.key)}
					<button
						type="button"
						aria-pressed={range === r.key}
						onclick={() => (range = r.key)}
						class="rounded-md border px-2.5 py-1.5 text-xs font-medium {range === r.key
							? 'border-signal bg-signal-wash text-signal-ink'
							: 'border-hairline text-steel hover:border-signal'}"
					>
						{r.label}
					</button>
				{/each}
			</div>
		</div>

		<div class="mt-4">
			<VolumeLineChart
				points={series.points}
				color={TRAINING_PROGRESS}
				formatY={(n) => fmtDistance(n)}
				ariaLabel="Distance logged, {RANGE_LABEL[range]}: {fmtDistance(series.totalKm)} across {series.activities} {series.activities === 1 ? 'activity' : 'activities'}."
			/>
		</div>

		<div class="mt-4 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-hairline pt-4">
			<div>
				<p class="text-xs text-steel">Distance</p>
				<p class="tabular mt-0.5 text-base font-semibold">{fmtDistance(series.totalKm)}</p>
			</div>
			<div>
				<p class="text-xs text-steel">Time</p>
				<p class="tabular mt-0.5 text-base font-semibold">{formatDurationSeconds(series.totalSec)}</p>
			</div>
			<div>
				<p class="text-xs text-steel">Activities</p>
				<p class="tabular mt-0.5 text-base font-semibold">{series.activities}</p>
			</div>
		</div>

		<p class="mt-3 text-xs text-steel">
			Each point is the distance logged that day or month. Switch the range with W, M, Y or All.
		</p>
	</Card>

	<section aria-labelledby="v-where">
		<SectionHeader id="v-where" eyebrow="Distance logged" />
		<Card tone="sunken">
			<div class="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-5">
				{#each tiles as tile (tile.key)}
					<div>
						<p class="text-xs text-steel">{tile.label}</p>
						<p class="tabular mt-0.5 text-lg font-semibold">{fmtDistance(tile.km)}</p>
					</div>
				{/each}
			</div>
		</Card>
	</section>

	{#if comparisons.length}
		<section aria-labelledby="v-compare">
			<SectionHeader id="v-compare" eyebrow="All time, in other units" />
			<Card>
				<ul class="space-y-1.5 text-sm">
					{#each comparisons as c (c.id)}
						<li>{c.text}</li>
					{/each}
				</ul>
			</Card>
		</section>
	{/if}
{/if}
