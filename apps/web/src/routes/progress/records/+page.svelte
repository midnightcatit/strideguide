<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { metricOrigin } from '$lib/metrics';
	import { buildLedger } from '$lib/progressLedger';
	import { personalRecords, type DistanceRecord } from '@strideguide/shared/records';
	import { formatClock } from '@strideguide/shared/units';
	import { formatIsoDay } from '$lib/plan';
	import Card from '$lib/components/Card.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	/**
	 * Personal records by distance, Runna style: one hexagon badge per distance
	 * with the distance itself read inside the frame, and the fastest time and
	 * the day it happened under it. A distance no run has reached stays greyed
	 * with no time, and the frame still holds its place, so the grid never moves.
	 * Derived from the runner's own activities.
	 */
	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const ledger = $derived(buildLedger(store.logs, store.plan?.weeks ?? []));
	const records = $derived(
		personalRecords(
			ledger.map((e) => ({
				id: e.id,
				distanceKm: e.distanceKm,
				durationSec: e.durationSec,
				date: e.date,
			})),
		),
	);
	const earnedCount = $derived(records.filter((r) => r.earned).length);

	function timeLabel(r: DistanceRecord): string {
		if (!r.earned) return 'not yet';
		if (r.timeSec == null) return 'logged, no time';
		return formatClock(r.timeSec);
	}

	function dateLabel(r: DistanceRecord): string | null {
		if (!r.earned || !r.date) return null;
		return formatIsoDay(r.date, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	function ariaFor(r: DistanceRecord): string {
		const day = dateLabel(r);
		return day ? `${r.label}: ${timeLabel(r)}, ${day}` : `${r.label}: ${timeLabel(r)}`;
	}
</script>

<PageHeader title="Personal records" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else}
	<Card>
		<p class="eyebrow">{earnedCount} of {records.length} earned</p>
		<div class="mt-4 grid grid-cols-3 gap-x-2 gap-y-6">
			{#each records as r (r.key)}
				<Badge
					shape="hexagon"
					earned={r.earned}
					value={r.earned ? (r.timeSec == null ? '-' : formatClock(r.timeSec)) : null}
					dateLabel={dateLabel(r)}
					ariaLabel={ariaFor(r)}
				>
					{#snippet children()}
						<span class="max-w-[3.5rem] text-center text-xs font-semibold leading-tight">{r.label}</span>
					{/snippet}
				</Badge>
			{/each}
		</div>
	</Card>
	<p class="mt-3 text-xs text-steel">
		A distance counts once you have run it, at or past the mark. The time is the fastest of those runs, on the day it happened, and the distance is fixed, so it reads the same in miles or kilometres.
	</p>
{/if}
