<script lang="ts">
	import DrillCard from './DrillCard.svelte';
	import SegmentedBar from './SegmentedBar.svelte';

	/**
	 * The week at a glance. The progress tab renders this card; the origin sets
	 * where the card opens.
	 */
	let {
		done,
		planned,
		skipped,
		percent,
		segments,
		from = '/progress',
	}: {
		done: number;
		planned: number;
		skipped: number;
		percent: number;
		segments: { filled: boolean; skipped: boolean }[];
		from?: string;
	} = $props();
</script>

<DrillCard href="/progress/week" title="This week" {from}>
	<p class="tabular text-xl font-semibold">{done}<span class="text-sm text-steel">/{planned}</span>{#if skipped}<span class="text-sm text-steel"> · {skipped} skipped</span>{/if}</p>
	<div class="mt-2.5">
		<SegmentedBar
			{segments}
			{percent}
			size="sm"
			ariaLabel="{done} of {planned} sessions done this week{skipped ? `, ${skipped} skipped` : ''}"
		/>
	</div>
</DrillCard>
