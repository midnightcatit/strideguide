<script lang="ts">
	import Card from '$lib/components/Card.svelte';
	import InfoButton from '$lib/components/InfoButton.svelte';
	import MiniSparkline from '$lib/components/MiniSparkline.svelte';
	import { progressFraction, ringGeometry } from '$lib/miniChart';
	import { signed } from '$lib/chartTheme';
	import type { MetricInfo } from '$lib/healthInfo';

	/**
	 * One activity stat as a big centred number. The label and its info button
	 * sit at the top and nothing fills the top right, so the eye lands on the
	 * value. A metric with a goal draws a ring that fills toward it and names the
	 * goal below; a metric without one draws a light sparkline instead, so the
	 * card still reads. Used across the Activity, daily totals section so every
	 * stat there looks the same.
	 */
	let {
		title,
		value,
		unit,
		color,
		values,
		latest = null,
		goal = null,
		goalText,
		info = null,
		change = null,
		changeLabel = 'vs previous period',
	}: {
		title: string;
		value: string;
		unit?: string;
		color: string;
		values: number[];
		latest?: number | null;
		goal?: number | null;
		/** The goal formatted for the caption, e.g. "10,000". */
		goalText?: string;
		info?: MetricInfo | null;
		change?: number | null;
		changeLabel?: string;
	} = $props();

	const RING = 132;
	const STROKE = 10;
	const showRing = $derived(goal !== null && goal > 0);
	const fraction = $derived(showRing && latest !== null ? progressFraction(latest, goal as number) : 0);
	const ring = $derived(ringGeometry(fraction, RING, STROKE));
	const ringLabel = $derived(
		`${title}: ${value}${unit ? ` ${unit}` : ''}, ${Math.round(fraction * 100)} percent of goal ${goalText ?? ''}`.trim(),
	);
</script>

<Card tone="sunken">
	<div class="flex items-center gap-2">
		<span class="h-2 w-2 shrink-0 rounded-full" style="background: {color}" aria-hidden="true"></span>
		<p class="tabular text-xs uppercase tracking-widest text-steel">{title}</p>
		{#if info}<InfoButton term={info.term} definition={info.definition} />{/if}
	</div>

	<div class="mt-3 flex flex-col items-center text-center">
		{#if showRing}
			<div class="relative" style="width: {RING}px; height: {RING}px" role="img" aria-label={ringLabel}>
				<svg viewBox="0 0 {RING} {RING}" width={RING} height={RING} aria-hidden="true">
					<circle
						cx={ring.center}
						cy={ring.center}
						r={ring.radius}
						fill="none"
						stroke="var(--hairline)"
						stroke-width={ring.stroke}
					/>
					<circle
						cx={ring.center}
						cy={ring.center}
						r={ring.radius}
						fill="none"
						stroke={color}
						stroke-width={ring.stroke}
						stroke-linecap="round"
						stroke-dasharray="{ring.dash} {ring.gap}"
						transform="rotate(-90 {ring.center} {ring.center})"
					/>
				</svg>
				<div class="absolute inset-0 flex flex-col items-center justify-center">
					<span class="tabular text-3xl font-semibold">{value}</span>
					{#if unit}<span class="text-xs text-steel">{unit}</span>{/if}
				</div>
			</div>
			<p class="tabular mt-2 text-[11px] text-steel">Goal {goalText}</p>
		{:else}
			<span class="tabular text-4xl font-semibold">{value}</span>
			{#if unit}<span class="mt-0.5 text-xs text-steel">{unit}</span>{/if}
			<div class="mt-2 w-full">
				<MiniSparkline {values} {color} height={28} />
			</div>
		{/if}
		{#if change !== null}
			<p class="tabular mt-2 text-[11px] text-steel">{signed(change)} {changeLabel}</p>
		{/if}
	</div>
</Card>
