<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { isSkipped } from '$lib/skipped.svelte';
	import { fmtDistance, sessionLabel, prefs } from '$lib/prefs.svelte';
	import { DAY_NAMES, formatIsoDay, sessionsByDate, weekdayIndexFromIso } from '$lib/plan';
	import { calendarWeek, weekDates } from '$lib/calendarWeek';
	import { today } from '$lib/today.svelte';
	import { metricOrigin } from '$lib/metrics';
	import Card from '$lib/components/Card.svelte';
	import MetricHeader from '$lib/components/MetricHeader.svelte';
	import SegmentedBar from '$lib/components/SegmentedBar.svelte';
	import ModalityMark from '$lib/components/ModalityMark.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const todayIso = $derived(today.iso);
	const weeks = $derived(store.plan?.weeks ?? []);
	// The week this page reads is the runner's calendar week, the same seven days
	// the Today strip shows, so the two surfaces agree on where a week begins. It
	// can span two plan weeks, so a session is found by its date.
	const cw = $derived(calendarWeek(todayIso, prefs.weekStart));
	const byDate = $derived(sessionsByDate(weeks));
	const loggedIds = $derived(new Set(store.logs.filter((l) => l.sessionId).map((l) => l.sessionId)));

	const rows = $derived.by(() =>
		weekDates(cw.start)
			.flatMap((date) =>
				(byDate.get(date) ?? []).map((session) => {
					const done = loggedIds.has(session.id);
					return { session, date, done, skipped: !done && isSkipped(session.id) };
				}),
			)
			.sort((a, b) => a.date.localeCompare(b.date)),
	);
	const doneCount = $derived(rows.filter((r) => r.done).length);
	const skippedCount = $derived(rows.filter((r) => r.skipped).length);
	const percent = $derived(rows.length ? (doneCount / rows.length) * 100 : 0);
	const rangeLabel = $derived(
		`${formatIsoDay(cw.start, { month: 'short', day: 'numeric' })} to ${formatIsoDay(cw.end, { month: 'short', day: 'numeric' })}`,
	);
</script>

<MetricHeader eyebrow={rangeLabel} title="This week" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else if !rows.length}
	<Card>
		<p class="text-sm text-steel">No sessions on the plan this week.</p>
	</Card>
{:else}
	<Card>
		<div class="flex items-baseline justify-between gap-3">
			<p class="tabular text-xs uppercase tracking-widest text-steel">Sessions done</p>
			<p class="tabular text-sm font-semibold">{doneCount}<span class="text-steel">/{rows.length}</span>{#if skippedCount}<span class="text-steel"> · {skippedCount} skipped</span>{/if}</p>
		</div>
		<div class="mt-3">
			<SegmentedBar
				segments={rows.map((r) => ({ filled: r.done, skipped: r.skipped }))}
				{percent}
				size="lg"
				ariaLabel="{doneCount} of {rows.length} sessions done this week{skippedCount ? `, ${skippedCount} skipped` : ''}"
			/>
		</div>
		<p class="mt-2 text-xs text-steel">One section per planned session, filled when you log it. Grey means skipped.</p>
	</Card>

	<ul class="mt-4 divide-y divide-hairline">
		{#each rows as row (row.session.id)}
			<li class="flex items-center gap-3 py-3">
				<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full {row.done ? 'bg-ok-wash text-ok-ink' : row.skipped ? 'bg-sunken text-steel ring-1 ring-hairline-strong' : 'bg-sunken text-steel'}">
					<ModalityMark modality={row.session.modality} type={row.session.type} size="h-4 w-4" />
				</span>
				<span class="min-w-0 flex-1">
					<span class="block truncate text-sm font-medium">{sessionLabel(row.session)}</span>
					<span class="tabular block text-xs text-steel">
						{DAY_NAMES[weekdayIndexFromIso(row.date)]}{row.date === todayIso ? ' · today' : ''}
					</span>
				</span>
				<span class="shrink-0 text-right">
					{#if row.session.modality === 'running' && row.session.prescription?.targetDistanceKm}
						<span class="tabular block text-sm">{fmtDistance(row.session.prescription.targetDistanceKm)}</span>
					{/if}
					<span class="text-[11px] {row.done ? 'text-ok-ink' : 'text-steel'}">{row.done ? 'Done' : row.skipped ? 'Skipped' : 'Not logged'}</span>
				</span>
			</li>
		{/each}
	</ul>
{/if}
