<script lang="ts">
	import { type ClientLog, type ClientSession, formatDuration, sessionTypeLabel } from '$lib/plan';
	import { fmtDistance, sessionLabel } from '$lib/prefs.svelte';
	import ModalityMark from '$lib/components/ModalityMark.svelte';
	import ExerciseThumb from '$lib/components/ExerciseThumb.svelte';
	import { isStarted } from '$lib/started.svelte';
	import { isSkipped } from '$lib/skipped.svelte';
	import { exerciseImageForLabels } from '@strideguide/shared/plan';

	let {
		session,
		logged = null,
		onOpen,
	}: {
		session: ClientSession;
		logged?: ClientLog | null;
		onOpen?: () => void;
	} = $props();

	const status = $derived<'done' | 'skipped' | 'in-progress' | 'not-started'>(
		logged
			? 'done'
			: isSkipped(session.id)
				? 'skipped'
				: isStarted(session.id)
					? 'in-progress'
					: 'not-started',
	);
	const statusLabel = $derived(
		status === 'done'
			? 'Done'
			: status === 'skipped'
				? 'Skipped'
				: status === 'in-progress'
					? 'In progress'
					: 'Not started',
	);
	const skipped = $derived(status === 'skipped');
	const statusClass = $derived(
		status === 'done'
			? 'bg-ok-wash text-ok-ink'
			: status === 'skipped'
				? 'border border-hairline-strong bg-sunken text-steel'
				: status === 'in-progress'
					? 'bg-signal-wash text-signal-ink'
					: 'bg-sunken text-steel',
	);
	const p = $derived(session.prescription ?? {});
	const detail = $derived.by(() => {
		const base =
			session.modality === 'running' && p.targetDistanceKm != null
				? fmtDistance(p.targetDistanceKm)
				: (formatDuration(session.durationMin) ?? '');
		// The scheduled start time leads, so a card reads as "06:00 · 5.2 km".
		if (!p.timeStart) return base;
		return base ? `${p.timeStart} · ${base}` : p.timeStart;
	});
	// A representative still for the session's first move that has one, or nothing,
	// so a run card is unchanged and a strength card reads at a glance.
	const image = $derived.by(() => {
		const labels: string[] = [];
		for (const block of p.workout?.blocks ?? []) {
			for (const s of block.steps ?? []) labels.push(s.label);
		}
		return exerciseImageForLabels(labels);
	});
</script>

<button
	type="button"
	onclick={onOpen}
	class="lift flex w-44 shrink-0 snap-start flex-col rounded-xl border border-hairline p-3 text-left shadow-[0_1px_3px_rgba(25,28,34,0.06)] {logged
		? 'bg-ok-wash'
		: skipped
			? 'bg-sunken'
			: 'bg-paper'}"
>
	<span class="flex items-center gap-1.5 text-signal-ink">
		<ModalityMark modality={session.modality} type={session.type} size="h-3.5 w-3.5" />
		<span class="tabular truncate text-[10px] uppercase tracking-wide">{sessionTypeLabel(session.type)}</span>
	</span>
	<span class="mt-1 flex items-center gap-1.5">
		{#if image}
			<ExerciseThumb {image} alt="" size="h-5 w-5" rounded="rounded" />
		{/if}
		<span class="font-display min-w-0 truncate text-sm font-semibold {skipped
			? 'text-steel line-through decoration-2 decoration-steel/50'
			: ''}">{sessionLabel(session)}</span>
	</span>
	<span class="mt-1.5 flex items-center justify-between gap-2">
		<span class="tabular truncate text-xs text-steel">{detail}</span>
		<span class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide {statusClass}">{statusLabel}</span>
	</span>
</button>
