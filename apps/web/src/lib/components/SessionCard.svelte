<script lang="ts">
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import SkipForwardIcon from 'phosphor-svelte/lib/SkipForwardIcon';
	import type { ClientLog, ClientSession } from '$lib/plan';
	import { formatDuration } from '$lib/plan';
	import { fmtDistance, fmtPace, prefs, repSchemeLabel, sessionLabel } from '$lib/prefs.svelte';
	import IntensityLadder from '$lib/components/IntensityLadder.svelte';
	import { isStarted } from '$lib/started.svelte';
	import { isSkipped } from '$lib/skipped.svelte';
	import ModalityMark from '$lib/components/ModalityMark.svelte';
	import { sessionWhyLine } from '$lib/sessionWhy';
	import { sessionMoveLine } from '$lib/sessionMoves';
	import { strengthPills } from '$lib/sessionPills';
	import { sessionScheduleLabel } from '$lib/sessionSchedule';
	import { categoryImage } from '$lib/categoryImage';
	import ExerciseThumb from '$lib/components/ExerciseThumb.svelte';

	let {
		session,
		eyebrow = '',
		active = false,
		editable = true,
		logged = null,
		onLog,
		onStart,
		onOpen,
		onRemove,
		onUnskip,
		onCancelProgress,
	}: {
		session: ClientSession;
		eyebrow?: string;
		active?: boolean;
		/** False for a day past the edit window: the card is history, so no actions. */
		editable?: boolean;
		logged?: ClientLog | null;
		onLog?: () => void;
		onStart?: () => void;
		onOpen?: () => void;
		onRemove?: () => void;
		onUnskip?: () => void;
		onCancelProgress?: () => void;
	} = $props();

	// Hold to reset an in-progress session.
	let cancelHold = $state(0);
	let cancelTimer: ReturnType<typeof setInterval> | undefined;
	function startCancel() {
		if (cancelTimer || !onCancelProgress) return;
		cancelTimer = setInterval(() => {
			cancelHold = Math.min(100, cancelHold + 100 / 20);
			if (cancelHold >= 100) {
				if (cancelTimer) clearInterval(cancelTimer);
				cancelTimer = undefined;
				onCancelProgress?.();
				cancelHold = 0;
			}
		}, 100);
	}
	function stopCancel() {
		if (cancelTimer) {
			clearInterval(cancelTimer);
			cancelTimer = undefined;
		}
		if (cancelHold < 100) cancelHold = 0;
	}

	const p = $derived(session.prescription ?? {});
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
			? logged?.source === 'import'
				? 'Imported'
				: 'Done'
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
	const isRun = $derived(session.modality === 'running');
	const isStrength = $derived(session.modality === 'strength');
	const isMobility = $derived(session.modality === 'mobility');
	// The badge stays to five plain words, so a card reads as a type at a glance.
	const category = $derived.by(() => {
		if (session.type === 'cross-train') return 'Cross';
		switch (session.modality) {
			case 'strength':
				return 'Strength';
			case 'mobility':
				return 'Mobility';
			case 'recovery':
				return 'Recovery';
			default:
				return 'Run';
		}
	});
	// The moves the session covers, as the card's one subtitle line on every
	// modality. It falls back to the focus, then the category, so the line is
	// never empty and every card carries it.
	const moveLine = $derived(sessionMoveLine(session, p.focus ?? category));
	// Facts that fit, as pills, so the card reads at a glance.
	const pills = $derived.by(() => {
		const out: { text: string }[] = [];
		if (isStrength) {
			for (const text of strengthPills(p.blocks)) out.push({ text });
			// The day's lean, as the parts it adds, so the composition title and
			// the lean read together instead of contradicting each other.
			if (p.focus) out.push({ text: p.focus });
			return out;
		}
		// A composed mobility session carries the parts it covers as a badge, so
		// the plain "Mobility" title and the pill read together rather than the
		// title claiming one part the roaming stretch may leave.
		if (isMobility && p.focus) out.push({ text: p.focus });
		const scheme = repSchemeLabel(session);
		if (scheme) out.push({ text: scheme });
		if (p.targetDistanceKm != null) out.push({ text: fmtDistance(p.targetDistanceKm) });
		const dur = formatDuration(session.durationMin);
		if (dur) out.push({ text: dur });
		if (p.targetPaceSecPerKm) {
			const mid = Math.round((p.targetPaceSecPerKm[0] + p.targetPaceSecPerKm[1]) / 2);
			out.push({ text: `≈ ${fmtPace(mid)}` });
		}
		return out;
	});
	// The day and time the runner's preferences plan this for: the engine's own
	// assigned start, or the window they saved for the day.
	const when = $derived(sessionScheduleLabel(session.day, p.timeStart, prefs.schedule));
	// One subtitle line for every card, the session's moves, so every modality
	// reads the same and the cards stay the same height.
	const metaLine = $derived.by(() => {
		if (logged) {
			const sync = logged.pending ? ' · syncing' : '';
			const lead = logged.source === 'import' ? 'Imported' : 'Logged';
			if (isStrength && logged.strengthSets?.length) return `${lead} · ${logged.strengthSets.length} moves${sync}`;
			if (logged.runStats?.distanceKm) {
				const pace = logged.runStats.avgPaceSecPerKm ? ` · ${fmtPace(logged.runStats.avgPaceSecPerKm)}` : '';
				return `${lead} · ${fmtDistance(logged.runStats.distanceKm)}${pace}${sync}`;
			}
			return `${lead}${sync}`;
		}
		const parts: string[] = [];
		if (when) parts.push(when);
		parts.push(moveLine);
		return parts.join(' · ');
	});
	// One clause for the card, from the shared reason: the plan's own reason with
	// the model's rewording where it passed the gate, the static amount note last.
	const whyLine = $derived(sessionWhyLine(p));
	// A static mark for the session's category, from the same source as the
	// badge, so a "Mobility" card shows the stretching figure rather than the
	// first move's library still. An absent modality shows the placeholder.
	const image = $derived(categoryImage(session.modality, session.type));
</script>

<article
	class="stage-card lift relative h-full overflow-hidden rounded-xl border p-4 sm:p-5 {logged
		? 'bg-ok-wash'
		: skipped
			? 'bg-sunken'
			: active
				? 'bg-signal-wash'
				: 'bg-cool-wash'} {active && !skipped ? 'border-signal-ink' : 'border-hairline'} {onOpen
		? 'shadow-[0_1px_3px_rgba(25,28,34,0.06)]'
		: ''}"
>
	<div
		class="absolute left-0 top-0 h-full w-0.5 {logged
			? 'bg-ok'
			: skipped
				? 'bg-hairline-strong'
				: isStrength
					? 'bg-steel'
					: 'bg-signal-ink'} {active && !logged && !skipped ? 'breathe' : ''}"
		aria-hidden="true"
	></div>

	{#if onOpen}
		<button
			type="button"
			class="absolute inset-0 z-0 cursor-pointer rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal-ink"
			aria-label="Open {sessionLabel(session)} details"
			onclick={onOpen}
		></button>
	{/if}

	<div class="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col">
		<div class="flex items-baseline justify-between gap-3">
			<span class="flex min-w-0 items-center gap-2">
				<span class="truncate eyebrow">{eyebrow}</span>
				<IntensityLadder intensity={p.intensity} label={false} />
			</span>
			<span class="flex shrink-0 items-center gap-2">
				<span class="flex items-center gap-1 rounded-full border border-badge bg-badge-wash px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-badge">
					<ModalityMark modality={session.modality} type={session.type} size="h-3 w-3" />
					{category}
				</span>
				{#if logged}
					<span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ok text-paper" aria-label="Completed">
						<CheckIcon class="h-3 w-3" weight="bold" aria-hidden="true" />
					</span>
				{:else if skipped}
					<span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-steel text-paper" aria-label="Skipped">
						<SkipForwardIcon class="h-3 w-3" weight="fill" aria-hidden="true" />
					</span>
				{/if}
			</span>
		</div>

		<div class="mt-1.5 flex items-center gap-2.5">
			{#if image}
				<ExerciseThumb {image} alt="" size="h-6 w-6" />
			{/if}
			<h2 class="font-display min-w-0 truncate text-xl font-semibold leading-tight {skipped
				? 'text-steel line-through decoration-2 decoration-steel/50'
				: ''}">{sessionLabel(session)}</h2>
		</div>

		{#if pills.length || whyLine || p.changeNote}
			<hr class="my-3 border-hairline" />

			{#if pills.length}
				<div class="flex min-w-0 flex-wrap gap-1.5" role="list" aria-label="Session facts">
					{#each pills as pill (pill.text)}
						<span class="min-w-0 max-w-full break-words rounded-full border border-badge bg-badge-wash px-2.5 py-1 text-xs font-medium text-badge" role="listitem">{pill.text}</span>
					{/each}
				</div>
			{/if}

			{#if whyLine}
				<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-steel">{whyLine}</p>
			{/if}

			{#if p.changeNote}
				<p class="mt-2 line-clamp-2 text-xs leading-relaxed text-signal-ink">{p.changeNote}</p>
			{/if}
		{/if}

		<hr class="my-3 border-hairline" />

		<div class="mt-auto flex items-center gap-2 pt-3">
			<span class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide {statusClass}">{statusLabel}</span>
			{#if metaLine}<p class="tabular min-h-10 min-w-0 line-clamp-2 text-sm {logged ? 'text-ink' : 'text-steel'} sm:min-h-5 sm:line-clamp-1">{metaLine}</p>{/if}
		</div>
	</div>

	{#if editable}
		<div class="relative z-20 mt-4 flex shrink-0 items-center gap-2">
			{#if status === 'done'}
				{#if onLog}
					<button
						type="button"
						onclick={onLog}
						class="flex-1 rounded-md px-4 py-2 text-sm text-steel hover:text-signal-ink"
					>
						Edit details
					</button>
				{/if}
			{:else if status === 'skipped'}
				{#if onUnskip}
					<button
						type="button"
						onclick={onUnskip}
						class="btn-outline flex-1 rounded-md border border-hairline-strong px-4 py-3 text-sm text-steel hover:border-signal hover:text-signal-ink"
					>
						Un-skip
					</button>
				{/if}
				{#if onLog}
					<button
						type="button"
						onclick={onLog}
						class="btn-outline flex-1 rounded-md border border-hairline-strong px-4 py-3 text-sm hover:border-signal hover:text-signal-ink"
					>
						Log it
					</button>
				{/if}
			{:else}
				{#if onStart && session.prescription?.workout}
					<button
						type="button"
						onclick={onStart}
						class="flex-1 rounded-md bg-ink px-4 py-3 text-sm font-medium text-paper hover:opacity-90"
					>
						{status === 'in-progress' ? 'Resume' : 'Start'}
					</button>
				{/if}
				{#if onLog}
					<button
						type="button"
						onclick={onLog}
						class="btn-outline flex-1 rounded-md border border-hairline-strong px-4 py-3 text-sm hover:border-signal hover:text-signal-ink"
					>
						Log it
					</button>
				{/if}
			{/if}
			{#if onRemove}
				<button
					type="button"
					onclick={onRemove}
					aria-label="Remove this workout"
					class="shrink-0 rounded-md border border-hairline-strong px-3 py-3 text-sm text-steel hover:border-danger hover:text-danger"
				>
					✕
				</button>
			{/if}
		</div>
	{/if}

	{#if editable && status === 'in-progress' && onCancelProgress}
		<button
			type="button"
			onpointerdown={startCancel}
			onpointerup={stopCancel}
			onpointerleave={stopCancel}
			onpointercancel={stopCancel}
			class="touch-none select-none relative z-20 mt-2 w-full overflow-hidden rounded-md border border-hairline px-4 py-2 text-xs text-steel hover:border-danger hover:text-danger"
		>
			<span class="absolute inset-y-0 left-0 bg-danger/15 transition-[width] duration-100 ease-linear" style="width: {cancelHold}%" aria-hidden="true"></span>
			<span class="relative">{cancelHold > 0 ? 'Keep holding to reset…' : 'Hold to reset this workout'}</span>
		</button>
	{/if}
</article>
