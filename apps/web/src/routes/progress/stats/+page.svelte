<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { metricOrigin } from '$lib/metrics';
	import { buildLedger } from '$lib/progressLedger';
	import { computeStats } from '@strideguide/shared/stats';
	import { prefs, fmtDistance } from '$lib/prefs.svelte';
	import { badgeIcon } from '$lib/badgeIcons';
	import { formatDurationSeconds } from '$lib/plan';
	import Card from '$lib/components/Card.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	/**
	 * All-time stats: the headline totals and a count per discipline, each on a
	 * hexagon badge. A stat the runner does not have yet stays greyed, so an empty
	 * account reads as a full-but-quiet grid of zeros rather than a broken page.
	 * Totals come from every logged activity; discipline counts come from the work
	 * linked to the plan as well as standalone logs.
	 */
	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const ledger = $derived(buildLedger(store.logs, store.plan?.weeks ?? []));
	const stats = $derived(computeStats(ledger));

	interface StatBadge {
		key: string;
		label: string;
		value: string;
		icon: string;
		earned: boolean;
	}

	const badges = $derived.by<StatBadge[]>(() => {
		const headline: StatBadge[] = [
			{ key: 'activities', label: 'Activities', value: String(stats.activities), icon: 'activities', earned: stats.activities > 0 },
			{ key: 'distance', label: 'Total distance', value: fmtDistance(stats.totalDistanceKm), icon: 'distance', earned: stats.totalDistanceKm > 0 },
			{ key: 'time', label: 'Total time', value: formatDurationSeconds(stats.totalTimeSec), icon: 'time', earned: stats.totalTimeSec > 0 },
			{
				key: 'longest',
				label: 'Longest run',
				value: stats.longestRunKm > 0 ? fmtDistance(stats.longestRunKm) : '-',
				icon: 'longest',
				earned: stats.longestRunKm > 0,
			},
		];
		const disciplines: StatBadge[] = stats.byDiscipline.map((d) => ({
			key: `discipline-${d.key}`,
			label: d.label,
			value: String(d.count),
			icon: d.key,
			earned: d.count > 0,
		}));
		return [...headline, ...disciplines];
	});
</script>

<PageHeader title="All time stats" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else}
	<Card>
		<p class="eyebrow">Everything you have logged</p>
		<div class="mt-4 grid grid-cols-3 gap-x-2 gap-y-6">
			{#each badges as b (b.key)}
				{@const Icon = badgeIcon(b.icon)}
				<Badge
					shape="hexagon"
					earned={b.earned}
					label={b.label}
					value={b.value}
					ariaLabel="{b.label}: {b.value}"
				>
					{#snippet children()}
						<Icon class="h-7 w-7" aria-hidden="true" />
					{/snippet}
				</Badge>
			{/each}
		</div>
	</Card>
	<p class="mt-3 text-xs text-steel">
		Totals over every activity you have logged, in {prefs.units === 'imperial' ? 'miles' : 'kilometres'}. Discipline counts cover the sessions linked to your plan and the work you logged on its own.
	</p>
{/if}
