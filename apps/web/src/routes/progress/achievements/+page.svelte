<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { metricOrigin } from '$lib/metrics';
	import { buildLedger, planCounts } from '$lib/progressLedger';
	import {
		computeAchievements,
		type AchievementCategory,
		type Achievement,
	} from '@strideguide/shared/achievements';
	import { today } from '$lib/today.svelte';
	import { formatIsoDay } from '$lib/plan';
	import { fmtDistance } from '$lib/prefs.svelte';
	import { badgeIcon } from '$lib/badgeIcons';
	import SectionHeader from '$lib/components/SectionHeader.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	/**
	 * Achievements: a shield badge per tier, grouped under its category. An earned
	 * tier shows the day it unlocked; the one still in progress shows a bar toward
	 * it; the rest wait greyed. Everything is derived from the runner's own
	 * ledger, so an empty account opens on a full grid of greyed shields rather
	 * than a broken one.
	 */
	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const todayIso = $derived(today.iso);
	const ledger = $derived(buildLedger(store.logs, store.plan?.weeks ?? []));
	const counts = $derived(planCounts(store.plan?.weeks ?? [], todayIso));
	const categories = $derived(
		computeAchievements({
			entries: ledger,
			plansCompleted: counts.plansCompleted,
			planCompleteDate: counts.planCompleteDate,
			planProgress: counts.planProgress,
		}),
	);
	const earned = $derived(
		categories.reduce((n, c) => n + c.achievements.filter((a) => a.earned).length, 0),
	);
	const total = $derived(categories.reduce((n, c) => n + c.achievements.length, 0));

	/** The first unearned tier in a category is the one still in progress. */
	function inProgress(category: AchievementCategory, a: Achievement): boolean {
		const next = category.achievements.find((x) => !x.earned);
		return next?.id === a.id;
	}

	function progressText(category: AchievementCategory, a: Achievement): string {
		if (category.unit === 'km') return `${fmtDistance(a.progress)} of ${fmtDistance(a.target)}`;
		return `${a.progress} of ${a.target}`;
	}
</script>

<PageHeader title="Achievements" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else}
	<p class="text-sm text-steel">{earned} of {total} unlocked.</p>

	{#each categories as category (category.key)}
		{@const Icon = badgeIcon(category.icon)}
		<section aria-labelledby="ach-{category.key}">
			<SectionHeader id="ach-{category.key}" eyebrow={category.label} />
			<div class="grid grid-cols-3 gap-x-2 gap-y-6">
				{#each category.achievements as a (a.id)}
					<Badge
						shape="shield"
						earned={a.earned}
						label={a.label}
						dateLabel={a.earned && a.unlockDate ? formatIsoDay(a.unlockDate, { month: 'short', day: 'numeric', year: 'numeric' }) : null}
						progress={!a.earned && inProgress(category, a) ? a.fraction : null}
						progressText={!a.earned && inProgress(category, a) ? progressText(category, a) : null}
						ariaLabel="{category.label}, {a.label}: {a.earned ? `earned ${a.unlockDate ? formatIsoDay(a.unlockDate, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}` : progressText(category, a)}"
					>
						{#snippet children()}
							<Icon class="h-7 w-7" aria-hidden="true" />
						{/snippet}
					</Badge>
				{/each}
			</div>
		</section>
	{/each}
{/if}
