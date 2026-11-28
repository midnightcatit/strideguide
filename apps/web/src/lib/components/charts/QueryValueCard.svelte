<script lang="ts">
	import Card from '$lib/components/Card.svelte';
	import InfoButton from '$lib/components/InfoButton.svelte';
	import Sparkline from './Sparkline.svelte';
	import { periodDelta, signed } from '$lib/chartTheme';
	import type { MetricInfo } from '$lib/healthInfo';

	/**
	 * A single headline reading: one large number with its unit, the change
	 * against the previous window of the same length, and a sparkline in the
	 * metric's family colour. Used for the measurements where the number matters
	 * more than the shape (resting HR, HRV, VO2 max, weight, and the other samples).
	 * An `info` entry adds a small button beside the title explaining the metric.
	 */
	let {
		title,
		value,
		unit,
		values,
		color,
		previous = null,
		decimals = 1,
		changeLabel = 'vs previous period',
		info = null,
	}: {
		title: string;
		value: string;
		unit?: string;
		values: number[];
		color: string;
		previous?: number | null;
		decimals?: number;
		changeLabel?: string;
		info?: MetricInfo | null;
	} = $props();

	const change = $derived(periodDelta(values, previous));
</script>

<Card tone="sunken">
	<div class="flex items-center gap-2">
		<span class="h-2 w-2 shrink-0 rounded-full" style="background: {color}" aria-hidden="true"></span>
		<p class="tabular text-xs uppercase tracking-widest text-steel">{title}</p>
		{#if info}<InfoButton term={info.term} definition={info.definition} />{/if}
	</div>
	<p class="tabular mt-1 text-2xl font-semibold">
		{value}{#if unit}<span class="ml-1 text-sm font-normal text-steel">{unit}</span>{/if}
	</p>
	<p class="tabular text-[11px] text-steel">
		{#if change !== null}{signed(change, decimals)} {changeLabel}{:else}One reading{/if}
	</p>
	<div class="mt-2">
		<Sparkline {values} {color} height={28} />
	</div>
</Card>
