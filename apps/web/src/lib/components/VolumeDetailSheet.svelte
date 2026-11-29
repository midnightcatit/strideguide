<script lang="ts">
	import { modal } from '$lib/actions';
	import { sheetOverlay, sheetPanel } from '$lib/motion';
	import { fmtDistance } from '$lib/prefs.svelte';
	import { TRAINING_PROGRESS } from '$lib/chartPalette';
	import ProportionBar from '$lib/components/charts/ProportionBar.svelte';
	import MiniBarStrip from '$lib/components/MiniBarStrip.svelte';
	import { volumeStanding, volumeTrend, type WeekVolume } from '$lib/volume';

	/**
	 * The volume detail, opened by tapping the volume card on Progress. It answers
	 * the question the card raises: this week's running distance against the
	 * plan's own target, where the recent weeks landed, and what the coming weeks
	 * hold. Every number is planned running measured against the week's target the
	 * engine stored, so a week with no target says so instead of drawing a bar.
	 */
	let {
		open,
		current,
		recent,
		upcoming,
		from = '/progress',
		onClose,
	}: {
		open: boolean;
		current: WeekVolume | null;
		recent: WeekVolume[];
		upcoming: WeekVolume[];
		from?: string;
		onClose: () => void;
	} = $props();

	const standing = $derived(current ? volumeStanding(current.doneKm, current.targetKm) : null);
	const trend = $derived(volumeTrend(recent.map((w) => w.doneKm)));
	const trendSentence = $derived.by(() => {
		if (recent.length === 0) return '';
		if (recent.length === 1) return 'One completed week so far.';
		if (trend.direction === 'level') return 'Level with the week before.';
		return `${trend.direction === 'up' ? 'Up' : 'Down'} ${fmtDistance(Math.abs(trend.deltaKm))} on the week before.`;
	});
	const titleId = `volume-title-${crypto.randomUUID()}`;
</script>

{#if open}
	<div
		class="sg-sheet fixed inset-0 flex items-end justify-center"
		role="dialog"
		aria-modal="true"
		aria-labelledby={titleId}
		use:modal={onClose}
	>
		<button
			type="button"
			aria-label="Close"
			data-modal-backdrop
			onclick={onClose}
			class="absolute inset-0 bg-ink/40"
			transition:sheetOverlay
		></button>
		<div
			data-modal-panel
			tabindex="-1"
			class="relative max-h-[85vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-2xl border-t border-hairline bg-paper px-4 pb-8 pt-3 outline-none"
			transition:sheetPanel
		>
			<div class="mx-auto mb-2 h-1 w-10 rounded-full bg-hairline" aria-hidden="true"></div>
			<div class="flex items-start justify-between gap-3">
				<div class="min-w-0">
					<p class="tabular text-xs uppercase tracking-widest text-steel">Volume</p>
					<h2 id={titleId} class="mt-0.5 font-display text-lg font-medium">
						{current ? `Week ${current.weekNumber}` : 'Weekly volume'}
					</h2>
				</div>
				<button
					type="button"
					onclick={onClose}
					aria-label="Close"
					class="tap-target -mr-1 rounded-full text-steel hover:text-ink"
				>
					✕
				</button>
			</div>

			{#if current}
				<div class="mt-4">
					<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
						<span class="tabular text-3xl font-semibold">{fmtDistance(current.doneKm)}</span>
						{#if standing?.hasTarget}
							<span class="text-sm text-steel">of {fmtDistance(current.targetKm)} planned</span>
						{/if}
						{#if current.phase}
							<span class="tabular rounded-full bg-sunken px-2 py-0.5 text-[10px] uppercase tracking-wide text-steel">{current.phase}</span>
						{/if}
					</div>
					<p class="mt-1.5 text-sm text-steel">
						{#if standing?.hasTarget}
							{standing.percent}% of this week's target{standing.remainingKm > 0 ? `, ${fmtDistance(standing.remainingKm)} to go` : current.doneKm > current.targetKm ? ', and past it' : ''}.
						{:else}
							This week has no volume target, so there is nothing to measure against.
						{/if}
					</p>
					{#if standing?.hasTarget}
						<div class="mt-3">
							<ProportionBar
								segments={[
									{ label: 'done', value: current.doneKm, opacity: 1 },
									{ label: 'left', value: standing.remainingKm, opacity: 0.16 },
								]}
								color={TRAINING_PROGRESS}
								height={10}
								ariaLabel="{standing.percent} percent of this week's target"
							/>
						</div>
					{/if}
				</div>
			{:else}
				<p class="mt-4 text-sm text-steel">No week in progress. The plan has not started, or it has finished.</p>
			{/if}

			{#if recent.length}
				<h3 class="mt-6 tabular text-xs uppercase tracking-widest text-steel">Recent weeks</h3>
				<div class="mt-2" aria-hidden="true">
					<MiniBarStrip
						values={recent.map((w) => w.doneKm)}
						color={TRAINING_PROGRESS}
						height={40}
						minBarRatio={0.1}
					/>
				</div>
				<p class="mt-2 text-xs text-steel">{trendSentence}</p>
				<ul class="mt-2 divide-y divide-hairline">
					{#each recent as w (w.id)}
						<li class="flex items-baseline justify-between gap-3 py-2.5">
							<span class="min-w-0 text-sm">
								<span class="font-medium">Week {w.weekNumber}</span>{#if w.phase}<span class="text-steel"> · {w.phase}</span>{/if}
							</span>
							<span class="tabular shrink-0 text-sm">
								{fmtDistance(w.doneKm)}{#if w.hasTarget}<span class="text-steel"> of {fmtDistance(w.targetKm)}</span>{:else}<span class="text-steel"> logged, no target</span>{/if}
							</span>
						</li>
					{/each}
				</ul>
			{/if}

			{#if upcoming.length}
				<h3 class="mt-6 tabular text-xs uppercase tracking-widest text-steel">Coming up</h3>
				<ul class="mt-2 divide-y divide-hairline">
					{#each upcoming as w (w.id)}
						<li class="flex items-baseline justify-between gap-3 py-2.5">
							<span class="min-w-0 text-sm">
								<span class="font-medium">Week {w.weekNumber}</span>{#if w.phase}<span class="text-steel"> · {w.phase}</span>{/if}
							</span>
							<span class="tabular shrink-0 text-sm text-steel">
								{w.hasTarget ? `${fmtDistance(w.targetKm)} target` : 'No target'}
							</span>
						</li>
					{/each}
				</ul>
			{/if}

			<p class="mt-6 text-xs text-steel">Planned running sessions only, measured against each week's plan target.</p>
			<a
				href={`/progress/volume?from=${from}`}
				class="mt-3 inline-flex h-11 items-center text-sm font-medium text-signal-ink hover:underline"
			>
				See all distance →
			</a>
		</div>
	</div>
{/if}
