<script lang="ts">
	import DrillCard from './DrillCard.svelte';
	import ActivityHeatmap from './ActivityHeatmap.svelte';

	/**
	 * The streak at a glance: the current run and a small heatmap. The progress
	 * tab renders this card.
	 */
	let {
		streak,
		trainedDays,
		skippedDays,
		todayIso,
		weeks = 18,
		from = '/progress',
	}: {
		streak: number;
		trainedDays: string[] | Set<string>;
		skippedDays?: string[] | Set<string>;
		todayIso: string;
		weeks?: number;
		from?: string;
	} = $props();
</script>

<DrillCard href="/progress/streak" title="Streak" {from}>
	<p class="tabular text-lg {streak > 0 ? 'text-ok-ink' : 'text-steel'}">{streak}<span class="text-sm">&nbsp;{streak === 1 ? 'day' : 'days'}</span></p>
	<div class="mt-2.5 w-full">
		<ActivityHeatmap {trainedDays} {skippedDays} {weeks} {todayIso} gap={2} showMonthLabels={false} fluid />
	</div>
</DrillCard>
