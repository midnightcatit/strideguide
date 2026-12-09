<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { formatClock } from '@strideguide/shared/units';
	import type { SessionWhy } from '@strideguide/shared';
	import { SHORT_WHY, findDrill, findMove, mediaForMove, exerciseImageForName, moveAvailable, resolveMoveName, withRestCards, type MachineExercise } from '@strideguide/shared/plan';
	import { api } from '$lib/api';
	import EyeIcon from 'phosphor-svelte/lib/EyeIcon';
	import NotePencilIcon from 'phosphor-svelte/lib/NotePencilIcon';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import SkipForwardIcon from 'phosphor-svelte/lib/SkipForwardIcon';
	import SwapIcon from 'phosphor-svelte/lib/SwapIcon';
	import { collapseRests, localIso, type ClientBlock, type ClientLog, type ClientSession, type ClientStep } from '$lib/plan';
	import { fmtDistance, fmtPaceBand, fmtStepDistance, sessionLabel } from '$lib/prefs.svelte';
	import IntensityLadder from '$lib/components/IntensityLadder.svelte';
	import InfoButton from '$lib/components/InfoButton.svelte';
	import ExerciseDetail from '$lib/components/ExerciseDetail.svelte';
	import PreviewSheet from '$lib/components/PreviewSheet.svelte';
	import NotesSheet from '$lib/components/NotesSheet.svelte';
	import MoveSwapSheet from '$lib/components/MoveSwapSheet.svelte';
	import { mergeSessionWhy } from '$lib/sessionWhy';
	import { loadAdviceNote } from '$lib/strengthLoad';
	import { isStarted } from '$lib/started.svelte';
	import { store, weekForSession, planProfileName, reloadPlan } from '$lib/planStore.svelte';
	import { prefs, setFavoriteMachines } from '$lib/prefs.svelte';
	import { getMoveOverrides, setMoveOverride } from '$lib/moveOverrides.svelte';
	import { modal } from '$lib/actions';

	let {
		session,
		eyebrow = '',
		logged,
		skipped = false,
		readOnly = false,
		asPage = false,
		onClose,
		onLog,
		onStart,
		onSkip,
		onUnskip,
		onNotes,
	}: {
		session: ClientSession;
		eyebrow?: string;
		logged?: ClientLog | null;
		skipped?: boolean;
		/** True for a day past the edit window: view only, no start, log or skip. */
		readOnly?: boolean;
		/** True when this is a route, so it renders in flow instead of as an overlay. */
		asPage?: boolean;
		onClose: () => void;
		onLog?: () => void;
		onStart?: () => void;
		onSkip?: () => void;
		onUnskip?: () => void;
		/** When set, Notes opens a route instead of the in-place sheet. */
		onNotes?: () => void;
	} = $props();

	const p = $derived(session.prescription ?? {});
	// The race line is phrased live from the plan's stored goal and the session's
	// own week start, so the count is never a frozen snapshot. Null when the plan
	// has no race or the session is not on a stored week.
	const raceContext = $derived.by(() => {
		const goal = store.plan?.goal;
		const name = planProfileName();
		const from = weekForSession(session)?.startDate ?? null;
		if (!goal?.targetDate || !name || !from) return null;
		return { goal: { name, targetDate: goal.targetDate }, from };
	});
	/** The workout with rest cards explicit, so one shape reaches every view. */
	const workout = $derived(withRestCards(p.workout));
	const band = $derived(fmtPaceBand(p.targetPaceSecPerKm));
	const dist = $derived(p.targetDistanceKm ?? workout?.totalDistanceKm);
	const minutes = $derived(session.durationMin ?? workout?.estimatedDurationMin);
	/** The content column. As a page it spans wider than the sheet measure. */
	const col = $derived(
		asPage ? 'mx-auto w-full max-w-3xl px-4' : 'mx-auto w-full max-w-2xl px-4',
	);

	let why = $state<Awaited<ReturnType<typeof api.explanation>> | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let showAllSources = $state(false);
	let showAllRows = $state(false);
	let showWhyDetail = $state(false);
	let showPreview = $state(false);
	let showNotes = $state(false);
	const titleId = `detail-title-${crypto.randomUUID()}`;
	/** The note shown on the card, seeded from the plan and updated after a save. */
	let savedNote = $state(untrack(() => session.notes ?? ''));
	const statusLabel = $derived(
		skipped ? 'Skipped' : logged ? 'Done' : isStarted(session.id) ? 'In progress' : 'Not started',
	);

	/** Close the whole card, but leave it open while a sheet is on top of it. */
	function closeFromBackdrop() {
		if (!showPreview && !showNotes) onClose();
	}

	/** Notes opens a route when one is given, otherwise the in-place sheet. */
	function openNotes() {
		if (onNotes) onNotes();
		else showNotes = true;
	}

	/** A line that ties the session to what the runner told us at setup. */
	const personal = $derived.by(() => {
		const b = (store.plan?.goal?.baseline ?? {}) as Record<string, unknown>;
		const acts = [
			...(Array.isArray(b.crossTraining) ? (b.crossTraining as string[]) : []),
			...(typeof b.customActivity === 'string' && b.customActivity ? [b.customActivity] : []),
		];
		const event = (typeof b.eventName === 'string' && b.eventName) || prefs.eventName || '';
		if (event && acts.length)
			return `You are training for ${event} and you also do ${acts.join(', ')}. We built this around both, and the reasoning below comes from that.`;
		if (event)
			return `You are training for ${event}. We built this session with that in mind, and the reasoning below comes from that.`;
		return '';
	});

	/** Plain-English meaning of each step, so "What's to come" is not just labels. */
	const STEP_INFO: Record<string, string> = {
		'Warm-up jog': 'An easy jog to raise your heart rate and warm the muscles before the hard work.',
		'Dynamic warm-up': 'Moving drills like leg swings and skips that wake up the joints before you run. No long holds here.',
		'Cool-down jog': 'An easy jog to bring your heart rate down after the session.',
		'Cool-down stretches': 'Gentle holds of about 30 to 45 seconds each, to settle the muscles you used.',
		'Recovery jog': 'An easy jog between hard efforts, to bring your breathing back down before the next one.',
		Set: 'One round of the work below, repeated as many times as the block says.',
		Circuit: 'A round of the moves listed, done one after another, then repeated.',
		Tempo: 'A steady run at a comfortably hard pace, between easy running and a race effort. Breathing is strong and you can speak a few words.',
		Threshold: 'The pace just below where your legs start to burn. Training here lifts the pace you can hold.',
		Interval: 'Short, hard repeats with recovery between them, run faster than race pace. They raise your aerobic ceiling.',
		'Goal pace': 'Reps at the pace you want on race day, to rehearse how it should feel.',
		'Hill rep': 'A hard climb of about a minute, then walk or jog down to recover. Builds power and strength-endurance.',
		Stride: 'A short, relaxed burst of speed, about 20 seconds, building to near your top speed. It is not a sprint.',
		'Easy run': 'A relaxed run at a conversational pace. You can speak in full sentences the whole way.',
		'Long run': 'The longest run of the week, kept easy and even. It builds the endurance everything else rests on.',
		'Steady run': 'A run a little quicker than easy, but still controlled, to teach you to hold a pace.',
		'Recovery run': 'A very slow jog to help you bounce back between harder days.',
		Recovery: 'An easy jog between hard efforts, to bring your breathing back down before the next one.',
		'Loosen up': 'A few moving drills to wake up the joints before the stretches.',
		'Mobility stretches': 'Gentle holds of about 30 to 45 seconds each, to keep or build your range.',
		'Cross-train': 'Low-impact aerobic work, easy and continuous, that builds fitness without the running impact.',
	};

	/** A plain description for any step row, so every row can explain itself. */
	function rowInfo(label: string): string {
		if (STEP_INFO[label]) return STEP_INFO[label]!;
		const move = findMove(label);
		if (move) return `${move.why} Feel it in the ${move.muscles.join(', ')}.`;
		const drill = findDrill(label);
		if (drill) return drill.why;
		return 'Part of this session. Follow the cue and keep the movement controlled.';
	}

	/**
	 * The demo and cues for a step, when it names a drill or a move we hold
	 * detail for. A drill or move carries its demo inside its structure row, so
	 * it is listed once instead of a second time in a section of its own.
	 */
	function stepDetail(label: string) {
		const move = findMove(label);
		if (move) {
			return {
				name: move.name,
				media: mediaForMove(move.name),
				// A move with no two-pose demo still has a still, so the drilldown
				// shows the exercise rather than nothing at all.
				imagePath: exerciseImageForName(move.name),
				why: move.why,
				works: `Works your ${move.muscles.join(' and ')}. ${move.feel}`,
				form: move.form,
				mistakes: move.mistakes,
				avoidLabel: 'Avoid' as const,
			};
		}
		const drill = findDrill(label);
		if (drill) {
			return {
				name: drill.name,
				media: mediaForMove(drill.name),
				imagePath: exerciseImageForName(drill.name),
				why: drill.why,
				works: `${drill.feel} Targets ${drill.targets.join(', ')}.`,
				form: drill.form,
				mistakes: drill.mistakes,
				avoidLabel: 'Watch for' as const,
			};
		}
		return null;
	}

	let openRow = $state<string | null>(null);

	onMount(async () => {
		try {
			why = await api.explanation(session.type);
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	});

	const lead = $derived(SHORT_WHY[session.type as keyof typeof SHORT_WHY] ?? session.purpose ?? '');
	// The plan writes the opening weeks' reasons at creation; the rest are written
	// on demand when the session is first opened, then cached on the server. The
	// engine's structural reason shows instantly and stays as the fallback, so
	// nothing ever blocks or shows an empty why.
	const baseWhy = $derived(mergeSessionWhy(p, raceContext));
	let serverWhy = $state<SessionWhy | null>(null);
	let whyAskedFor = $state<string | null>(null);
	$effect(() => {
		const id = session.id;
		if (whyAskedFor === id) return;
		whyAskedFor = id;
		serverWhy = null;
		// The opener already carries the model's wording: nothing to ask for.
		if (p.whyText && Object.keys(p.whyText).length > 0) return;
		void api
			.generateSessionWhys([id])
			.then((res) => {
				const w = res.whys.find((x) => x.sessionId === id)?.whyText ?? null;
				if (w && Object.keys(w).length > 0) serverWhy = w;
			})
			.catch(() => {
				// The structural reason already stands; nothing to show.
			});
	});
	const whyParts = $derived(
		baseWhy || serverWhy ? { ...(baseWhy ?? {}), ...(serverWhy ?? {}) } : null,
	);

	/** One row per stage, so a repeated set reads once. */
	interface RunInfo {
		distance: string | null;
		pace: string | null;
		time: string | null;
		zone: string | null;
		rpe: string | null;
	}

	interface Row {
		label: string;
		target: string;
		repeat?: number;
		run?: RunInfo | null;
		sub?: { label: string; target: string; run?: RunInfo | null }[];
	}

	const rows = $derived.by<Row[]>(() => {
		const out: Row[] = [];
		for (const block of (workout?.blocks ?? []) as ClientBlock[]) {
			const drill = block.steps.every((s) => s.kind === 'warmup' || s.kind === 'cooldown');
			// Rest cards stay out of the list: they are part of the player's flow,
			// and consecutive sets of a move merge back into one row.
			const work = collapseRests(block.steps as ClientStep[]);
			if (drill && block.steps.length > 1) {
				out.push({
					label: block.label ?? 'Drills',
					target: `${block.steps.length} drills`,
					sub: block.steps.map((s) => ({ label: s.label, target: stepTarget(s), run: runInfoFor(s) })),
				});
			} else if ((block.repeat ?? 1) > 1) {
				out.push({
					label: block.label ?? 'Set',
					target: `× ${block.repeat}`,
					repeat: block.repeat,
					sub: work.map((s) => ({ label: s.label, target: stepTarget(s), run: runInfoFor(s) })),
				});
			} else if (work.length > 1) {
				out.push({
					label: block.label ?? 'Block',
					target: `${work.length} moves`,
					sub: work.map((s) => ({ label: s.label, target: stepTarget(s), run: runInfoFor(s) })),
				});
			} else {
				const s = work[0];
				if (s) out.push({ label: s.label, target: stepTarget(s), run: runInfoFor(s) });
			}
		}
		return out;
	});

	const visibleRows = $derived(showAllRows ? rows : rows.slice(0, 5));

	/** This session's move swaps, keyed by the prescribed move name. */
	const ov = $derived(getMoveOverrides(session.id));
	/** The move to show for a prescribed move: its swap when the runner made one. */
	function shown(name: string): string {
		return resolveMoveName(name, ov);
	}
	/** A strength move the row names, or undefined for a drill, a run or a set label. */
	function rowMove(label: string): MachineExercise | undefined {
		return findMove(shown(label));
	}
	/** True when the runner's kit cannot do the move a row now shows. */
	function moveDisabled(label: string): boolean {
		const m = findMove(shown(label));
		return !!m && !moveAvailable(m, prefs.equipmentItems, prefs.machineItems);
	}

	let swapSlot = $state<string | null>(null);
	/** The prescribed move the open sheet is replacing, shown under its swap. */
	const swapCurrent = $derived(swapSlot ? shown(swapSlot) : '');
	/** A failed plan change from "use this from now on", with the move to retry. */
	let planChangeError = $state<{ name: string; message: string } | null>(null);
	/** Swap the move for this session only. */
	function pickThisTime(name: string) {
		if (readOnly) return;
		if (swapSlot) setMoveOverride(session.id, swapSlot, name);
	}
	/** Swap the move and rewrite the plan, so future strength sessions use it too. */
	function pickFromNowOn(name: string) {
		if (readOnly) return;
		if (swapSlot) setMoveOverride(session.id, swapSlot, name);
		void applyPlanChange(name);
	}
	/**
	 * Rebuild the plan to prefer a move. Kept apart from the session swap, so a
	 * failure here leaves the swap in place and can be retried on its own.
	 */
	async function applyPlanChange(name: string) {
		planChangeError = null;
		try {
			const favorites = prefs.favoriteMachines ?? [];
			if (!favorites.includes(name)) void setFavoriteMachines([...favorites, name]);
			await api.adaptPlan({ preferMove: name, today: localIso(new Date()) });
			await reloadPlan();
		} catch (e) {
			planChangeError = {
				name,
				message: e instanceof Error ? e.message : 'Could not update your plan.',
			};
		}
	}
	function retryPlanChange() {
		if (planChangeError) void applyPlanChange(planChangeError.name);
	}

	/** Machines in the order they appear in the workout, under this session's swaps. */
	const machines = $derived.by<MachineExercise[]>(() => {
		const seen = new Set<string>();
		const out: MachineExercise[] = [];
		for (const block of workout?.blocks ?? []) {
			for (const s of block.steps) {
				if (!s.machine) continue;
				const name = shown(s.machine);
				if (seen.has(name)) continue;
				seen.add(name);
				const m = findMove(name);
				if (m) out.push(m);
			}
		}
		return out;
	});

	function sourceHref(doiUrl?: string): string | undefined {
		if (!doiUrl) return undefined;
		if (/^https?:\/\//.test(doiUrl)) return doiUrl;
		return `https://doi.org/${doiUrl}`;
	}

	function stepTarget(step: ClientStep): string {
		if (step.distanceM != null) {
			const d = fmtStepDistance(step.distanceM);
			const pace = fmtPaceBand(step.targetPaceSecPerKm);
			const compact = pace ? pace.replace(/\s+\/[a-z]+$/i, '') : '';
			return compact ? `${d} @ ${compact}` : d;
		}
		if (step.sets && step.reps) return `${step.sets} × ${step.reps}`;
		// A hold carries its rounds as `sets`, so its row reads as its dose.
		if (step.sets && step.sets > 1 && step.durationSec != null) return `${step.sets} × ${step.durationSec}s`;
		if (step.durationSec != null) return formatClock(step.durationSec);
		return '';
	}

	/** The run facts for a step that carries a distance or a pace target. */
	function runInfoFor(step: ClientStep): RunInfo | null {
		if (step.distanceM == null && step.targetPaceSecPerKm == null) return null;
		const zone = step.targetZone ?? (step.kind === 'work' ? p.targetZone : undefined) ?? null;
		const rpe = step.targetRpe ?? (step.kind === 'work' ? p.targetRpe : undefined);
		return {
			distance: step.distanceM != null ? fmtStepDistance(step.distanceM) : null,
			pace: fmtPaceBand(step.targetPaceSecPerKm),
			time: step.durationSec != null ? formatClock(step.durationSec) : null,
			zone,
			rpe: rpe ? `${rpe[0]} to ${rpe[1]}` : null,
		};
	}

	/** The run facts in the order a runner reads them. */
	function runFacts(run: RunInfo): { label: string; value: string }[] {
		const facts: { label: string; value: string }[] = [];
		if (run.distance) facts.push({ label: 'Distance', value: run.distance });
		if (run.pace) facts.push({ label: 'Pace', value: run.pace });
		if (run.time) facts.push({ label: 'Time', value: run.time });
		if (run.zone) facts.push({ label: 'Target zone', value: run.zone });
		if (run.rpe) facts.push({ label: 'Target RPE', value: run.rpe });
		return facts;
	}
</script>

<div
	class={asPage
		? 'flex flex-1 flex-col outline-none'
		: 'overlay-fade fixed inset-0 z-50 flex flex-col bg-paper outline-none'}
	role={asPage ? undefined : 'dialog'}
	aria-modal={asPage ? undefined : 'true'}
	aria-labelledby={asPage ? undefined : titleId}
	data-modal-panel
	tabindex="-1"
	use:modal={{ onClose: closeFromBackdrop, enabled: !asPage }}
>
	<!-- Coloured header band, tinted by the session's demand -->
	<div class="relative overflow-hidden bg-ink text-paper">
		<div
			class="pointer-events-none absolute inset-0 opacity-25 {session.modality === 'running' &&
			p.intensity === 'hard'
				? 'bg-signal'
				: 'bg-steel'}"
			aria-hidden="true"
		></div>
		{#if !asPage}
			<header class="relative mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 pt-3">
				<button type="button" onclick={onClose} class="-ml-2 flex h-11 items-center px-2 text-sm text-paper/90 hover:text-paper">
					‹ Back
				</button>
				<button type="button" onclick={onClose} aria-label="Close" class="tap-target rounded-md text-paper/90 hover:text-paper">
					✕
				</button>
			</header>
		{/if}
		<div class="relative {col} {asPage ? 'pb-6 pt-6' : 'pb-5 pt-1'}">
			{#if eyebrow}<p class="text-xs uppercase tracking-widest text-paper/70">{eyebrow}</p>{/if}
			<h1 id={titleId} class="page-title mt-1">{sessionLabel(session)}</h1>
			<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-paper/85">
				<span class="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide {skipped
					? 'bg-paper/10 text-paper/70'
					: logged
						? 'bg-ok text-paper'
						: 'bg-paper/15 text-paper/80'}">{statusLabel}</span>
				{#if dist}<span class="tabular">{fmtDistance(dist)}</span>{/if}
				{#if band}<span class="tabular">{band}</span>{/if}
				{#if minutes}<span class="tabular">{minutes} min</span>{/if}
			</div>

			<!-- Controls -->
			<div class="mt-4 flex gap-2">
				<button type="button" aria-haspopup="dialog" onclick={() => (showPreview = true)} class="flex flex-1 flex-col items-center gap-1 rounded-xl border border-paper/15 px-1 py-2 text-paper/85 hover:border-paper hover:text-paper">
					<EyeIcon class="h-4 w-4" aria-hidden="true" />
					<span class="text-[10px] uppercase tracking-wide">Preview</span>
				</button>
				<button type="button" aria-haspopup={asPage ? undefined : 'dialog'} onclick={openNotes} class="flex flex-1 flex-col items-center gap-1 rounded-xl border border-paper/15 px-1 py-2 text-paper/85 hover:border-paper hover:text-paper">
					<NotePencilIcon class="h-4 w-4" aria-hidden="true" />
					<span class="text-[10px] uppercase tracking-wide">Notes</span>
				</button>
				{#if !readOnly && skipped && onUnskip}
					<button type="button" onclick={onUnskip} class="flex flex-1 flex-col items-center gap-1 rounded-xl border border-paper/15 px-1 py-2 text-paper/85 hover:border-paper hover:text-paper">
						<ArrowCounterClockwiseIcon class="h-4 w-4" aria-hidden="true" />
						<span class="text-[10px] uppercase tracking-wide">Un-skip</span>
					</button>
				{:else if !readOnly && !logged && onSkip}
					<button type="button" onclick={onSkip} class="flex flex-1 flex-col items-center gap-1 rounded-xl border border-paper/15 px-1 py-2 text-paper/85 hover:border-paper hover:text-paper">
						<SkipForwardIcon class="h-4 w-4" aria-hidden="true" />
						<span class="text-[10px] uppercase tracking-wide">Skip</span>
					</button>
				{/if}
			</div>
		</div>
	</div>

	<div class={asPage ? 'flex-1' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain'}>
		<div class="{col} py-5 pb-8 reveal">
			{#if skipped}
				<p class="mb-3 rounded-lg bg-sunken p-3 text-sm text-steel">
					You skipped this one. It stays on your plan, marked as skipped. Un-skip it any time to bring it back.
				</p>
			{/if}
			{#if planChangeError}
				<div class="mb-3 rounded-lg border border-hairline bg-sunken p-3 text-sm" role="alert">
					<p>
						The session swap is saved, but your plan could not be updated. {planChangeError.message}
					</p>
					<button type="button" onclick={retryPlanChange} class="tap-target mt-1 text-signal-ink hover:underline">
						Try again
					</button>
				</div>
			{/if}
			<div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-steel">
				{#if p.timeStart}
					<span class="tabular">Starts {p.timeStart}</span>
				{/if}
				<IntensityLadder intensity={p.intensity} />
				{#if p.targetZone}
					<span class="flex items-center gap-1">
						{p.targetZone}
						<InfoButton
							term="Training zone"
							definition="Z1 to Z2 is an easy effort you can hold while talking in full sentences. Z3 to Z4 is comfortably hard, where you can speak only a few words at a time."
						/>
					</span>
				{/if}
				{#if p.targetRpe}
					<span class="flex items-center gap-1">
						RPE {p.targetRpe[0]} to {p.targetRpe[1]}
						<InfoButton
							term="RPE"
							definition="How hard the session should feel, on a scale of 1 to 10. One is a walk, ten is everything you have."
						/>
					</span>
				{/if}
				{#if p.focus}
					<span class="rounded-full border border-hairline bg-sunken px-2.5 py-1 text-xs font-medium text-steel">{p.focus}</span>
				{/if}
			</div>
			{#if p.targetPaceSecPerKm || p.targetZone}
				<p class="mt-2 text-xs text-steel">Paces and zones are set when your plan is built, so they hold until the plan is rebuilt.</p>
			{/if}
			{#if p.summary}<p class="mt-3 text-sm text-steel">{p.summary}</p>{/if}
			{#if p.why}
				<p class="mt-3 rounded-lg bg-signal-wash p-3 text-sm leading-relaxed text-signal-ink">{p.why}</p>
			{/if}

			<!-- Why this session: the plan's own reasoning, or the static one-liner -->
			<section class="mt-6" aria-labelledby="why">
				<h2 id="why" class="eyebrow">Why this session</h2>
				{#if personal}<p class="mt-2 text-[15px] leading-relaxed text-signal-ink">{personal}</p>{/if}
				{#if whyParts}
					{#if whyParts.role}<p class="mt-2 text-[15px] leading-relaxed">{whyParts.role}</p>{/if}
					{#if whyParts.dayReason}<p class="mt-2 text-[15px] leading-relaxed text-steel">{whyParts.dayReason}</p>{/if}
					{#if whyParts.planContext}<p class="mt-2 text-[15px] leading-relaxed text-steel">{whyParts.planContext}</p>{/if}
				{:else if lead}
					<p class="mt-2 text-[15px] leading-relaxed">{lead}</p>
				{/if}
				{#if p.changeNote}
					<p class="mt-2 text-[15px] leading-relaxed text-signal-ink">{p.changeNote}</p>
				{/if}
				{#if loading}
					<p class="mt-3 text-sm text-steel">Loading the reasoning…</p>
				{:else if failed}
					<p class="mt-3 text-sm text-steel">The explanation is unavailable right now.</p>
				{:else if why?.summary}
					{#if showWhyDetail}
						<p class="mt-3 text-[15px] leading-relaxed text-steel">{why.summary}</p>
						<button type="button" onclick={() => (showWhyDetail = false)} class="tap-target mt-2 text-sm text-signal-ink hover:underline">
							Show less
						</button>
					{:else}
						<button type="button" onclick={() => (showWhyDetail = true)} class="tap-target mt-2 text-sm text-signal-ink hover:underline">
							Why, in detail
						</button>
					{/if}
				{/if}
			</section>

			<!-- The runner's own note for this session, if they saved one -->
			{#if savedNote}
				<hr class="divider" />
				<section aria-labelledby="your-notes">
					<h2 id="your-notes" class="eyebrow">Your notes</h2>
					<p class="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{savedNote}</p>
					<button type="button" onclick={openNotes} class="tap-target mt-2 text-sm text-signal-ink hover:underline">
						Edit note
					</button>
				</section>
			{/if}

			<!-- The session structure: every step once, with its demo and cues where we have them -->
			{#if rows.length}
				<hr class="divider" />
				<section aria-labelledby="to-come">
					<h2 id="to-come" class="eyebrow">What's to come</h2>
					{#snippet runPanel(run: RunInfo, info: string)}
						<div class="expand-body sg-enter-up">
							<dl class="grid grid-cols-2 gap-x-4 gap-y-2">
								{#each runFacts(run) as fact (fact.label)}
									<div>
										<dt class="text-xs text-steel">{fact.label}</dt>
										<dd class="tabular mt-0.5 text-sm">{fact.value}</dd>
									</div>
								{/each}
							</dl>
							<p class="mt-3 text-xs leading-relaxed text-steel">{info}</p>
						</div>
					{/snippet}
					<ol class="mt-2 space-y-1.5">
						{#each visibleRows as row, i (i)}
							{@const label = shown(row.label)}
							{@const move = rowMove(row.label)}
							{@const info = rowInfo(label)}
							{@const detail = stepDetail(label)}
							{@const adviceNote = loadAdviceNote(label)}
							<li>
								<div class="flex items-stretch gap-1">
									<button
										type="button"
										onclick={() => (openRow = openRow === `r${i}` ? null : `r${i}`)}
										aria-expanded={openRow === `r${i}`}
										class="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-hairline px-3 py-3 text-left text-base hover:border-signal-ink hover:bg-sunken"
									>
										<span class="truncate font-medium">{label}</span>
										<span class="flex shrink-0 items-baseline gap-3">
											<span class="tabular text-sm text-steel">{row.target}</span>
											<span class="tabular text-sm text-steel" aria-hidden="true">{openRow === `r${i}` ? '−' : '+'}</span>
										</span>
									</button>
									{#if move && !readOnly}
										<button
											type="button"
											onclick={() => (swapSlot = row.label)}
											aria-label="Alternatives for {label}"
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hairline text-steel hover:border-signal-ink hover:text-signal-ink"
										>
											<SwapIcon class="h-5 w-5" aria-hidden="true" />
										</button>
									{/if}
								</div>
								{#if move && !readOnly && moveDisabled(row.label)}
									<p class="px-3 pt-1 text-xs leading-relaxed text-steel">
										You do not have this today. <button type="button" onclick={() => (swapSlot = row.label)} class="tap-target text-signal-ink hover:underline">Pick another move</button>
									</p>
								{/if}
								{#if adviceNote}
									<p class="px-3 pt-1 text-xs leading-relaxed text-steel">{adviceNote}</p>
								{/if}
								{#if openRow === `r${i}`}
									{#if detail}
										<div class="mt-1"><ExerciseDetail {...detail} /></div>
									{:else if row.run}
										{@render runPanel(row.run, info)}
									{:else}
										<p class="expand-body sg-enter-up text-xs leading-relaxed text-steel">{info}</p>
									{/if}
								{/if}
								{#if row.sub}
									<ul class="mt-2 space-y-1 pl-3 text-sm">
										{#each row.sub as s, si (si)}
											{@const slabel = shown(s.label)}
											{@const smove = rowMove(s.label)}
											{@const sinfo = rowInfo(slabel)}
											{@const sdetail = stepDetail(slabel)}
											{@const sAdvice = loadAdviceNote(slabel)}
											<li>
												<div class="flex items-stretch gap-1">
													<button
														type="button"
														onclick={() => (openRow = openRow === `s${i}-${si}` ? null : `s${i}-${si}`)}
														aria-expanded={openRow === `s${i}-${si}`}
														class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-hairline px-3 py-2 text-left hover:border-signal-ink hover:bg-sunken"
													>
														<span class="truncate">{slabel}</span>
														<span class="flex shrink-0 items-baseline gap-3">
															<span class="tabular text-steel">{s.target}</span>
															<span class="tabular text-steel" aria-hidden="true">{openRow === `s${i}-${si}` ? '−' : '+'}</span>
														</span>
													</button>
													{#if smove && !readOnly}
														<button
															type="button"
															onclick={() => (swapSlot = s.label)}
															aria-label="Alternatives for {slabel}"
															class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hairline text-steel hover:border-signal-ink hover:text-signal-ink"
														>
															<SwapIcon class="h-5 w-5" aria-hidden="true" />
														</button>
													{/if}
												</div>
												{#if smove && !readOnly && moveDisabled(s.label)}
													<p class="px-3 pt-1 text-xs leading-relaxed text-steel">
														You do not have this today. <button type="button" onclick={() => (swapSlot = s.label)} class="tap-target text-signal-ink hover:underline">Pick another move</button>
													</p>
												{/if}
												{#if sAdvice}
													<p class="px-3 pt-1 text-xs leading-relaxed text-steel">{sAdvice}</p>
												{/if}
												{#if openRow === `s${i}-${si}`}
													{#if sdetail}
														<div class="mt-1"><ExerciseDetail {...sdetail} /></div>
													{:else if s.run}
														{@render runPanel(s.run, sinfo)}
													{:else}
														<p class="expand-body sg-enter-up leading-relaxed">{sinfo}</p>
													{/if}
												{/if}
											</li>
										{/each}
									</ul>
								{/if}
							</li>
						{/each}
					</ol>
					{#if rows.length > 5}
						<button
							type="button"
							onclick={() => (showAllRows = !showAllRows)}
							aria-expanded={showAllRows}
							class="tap-target mt-2 text-sm text-signal-ink hover:underline"
						>
							{showAllRows ? 'Show less' : `View more (${rows.length - 5} more)`}
						</button>
					{/if}
				</section>
			{/if}

			<!-- Sources -->
			{#if why?.sources?.length}
				<hr class="divider" />
				<section aria-labelledby="sources">
					<h2 id="sources" class="eyebrow">Sources</h2>
					<ol class="mt-2 space-y-1 text-xs text-steel">
						{#each (showAllSources ? why.sources : why.sources.slice(0, 3)) as s, i (i)}
							<li class="flex gap-2">
								<span class="tabular shrink-0">[{i + 1}]</span>
								<span class="min-w-0">
									{#if sourceHref(s.doiUrl)}
										<a href={sourceHref(s.doiUrl)} target="_blank" rel="noopener" class="break-words hover:text-signal-ink">{s.title}</a>
									{:else}
										{s.title}
									{/if}
									{#if s.year}<span class="tabular"> ({s.year})</span>{/if}
								</span>
							</li>
						{/each}
					</ol>
					{#if why.sources.length > 3}
						<button
							type="button"
							onclick={() => (showAllSources = !showAllSources)}
							aria-expanded={showAllSources}
							class="tap-target mt-2 text-xs text-signal-ink hover:underline"
						>
							{showAllSources ? 'Show fewer sources' : `View all ${why.sources.length} sources`}
						</button>
					{/if}
					{#if why.kbVersion}<p class="mt-3 text-[11px] text-steel">Knowledge base {why.kbVersion}.</p>{/if}
				</section>
			{/if}
		</div>
	</div>

	{#if !readOnly}
		<!-- As a page the action row rides the bottom of the viewport, clearing
		     the phone tab bar and the home indicator, so Restart and Edit details
		     are always in reach. The overlay keeps its row at the foot of the card,
		     inside the fixed frame, with safe-area padding for the home bar. -->
		<footer
			class="border-t border-hairline bg-paper py-3 {asPage
				? 'sticky z-30 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom))] sm:bottom-0'
				: 'px-4'}"
			style={asPage ? undefined : 'padding-bottom: calc(0.75rem + env(safe-area-inset-bottom))'}
		>
			<div class={asPage ? `${col} flex gap-2` : 'mx-auto flex max-w-2xl gap-2'}>
				{#if onStart && workout}
					<button type="button" onclick={onStart} class="flex-1 rounded-md bg-ink px-4 py-3 text-sm font-medium text-paper hover:opacity-90">
						{logged ? 'Restart' : isStarted(session.id) ? 'Resume workout' : 'Start'}
					</button>
				{/if}
				{#if onLog}
					<button type="button" onclick={onLog} class="btn-outline flex-1 rounded-md border border-hairline px-4 py-3 text-sm hover:border-signal hover:text-signal-ink">
						{logged ? 'Edit details' : 'Log it'}
					</button>
				{/if}
			</div>
		</footer>
	{/if}

	<PreviewSheet
		open={showPreview}
		session={session}
		{machines}
		onClose={() => (showPreview = false)}
	/>

	<NotesSheet
		open={showNotes}
		session={session}
		onSaved={(notes) => (savedNote = notes)}
		onClose={() => (showNotes = false)}
	/>

	<!-- The swap sheet opens from a strength move's Alternatives control. The
	     primary pick swaps this session; the secondary one rewrites the plan. -->
	<MoveSwapSheet
		open={swapSlot != null}
		current={swapCurrent}
		items={prefs.equipmentItems}
		machines={prefs.machineItems}
		onPick={pickThisTime}
		onPickFromNowOn={pickFromNowOn}
		onClose={() => (swapSlot = null)}
	/>
</div>
