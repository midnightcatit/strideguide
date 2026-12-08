<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { store, ensurePlan, refreshPlan, planProfileName } from '$lib/planStore.svelte';
	import { fmtDistance, prefs } from '$lib/prefs.svelte';
	import { metricOrigin } from '$lib/metrics';
	import { formatIsoDay, planWeekOpenIso, type ClientWeek } from '$lib/plan';
	import { composeWeekWhy } from '@strideguide/shared/plan';
	import { weekBlurb, isFinalising } from '$lib/weekNarration';
	import { narrationPun } from '$lib/narrationPuns';
	import { today } from '$lib/today.svelte';
	import { TRAINING_LOAD } from '$lib/chartPalette';
	import Card from '$lib/components/Card.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SectionHeader from '$lib/components/SectionHeader.svelte';
	import ProgressRing from '$lib/components/ProgressRing.svelte';
	import ProportionBar from '$lib/components/charts/ProportionBar.svelte';
	import LoadModelCard from '$lib/components/LoadModelCard.svelte';
	import PlanError from '$lib/components/PlanError.svelte';

	/**
	 * The plan overview: the whole race plan in one place. The ring shows where the
	 * plan stands, the phase bar and its legend show how the block is shaped, the
	 * race day is named, and every week is listed with its focus, its own stored
	 * summary, its reason and its volume. Opened from the plan-progress card on the
	 * Progress page.
	 */
	onMount(() => void ensurePlan());

	const from = $derived(metricOrigin(page.url.searchParams.get('from')));
	const todayIso = $derived(today.iso);
	const plan = $derived(store.plan);
	const weeks = $derived(plan?.weeks ?? []);
	const totalWeeks = $derived(weeks.length);
	// The engine's own notes about how the plan was shaped, stored with the plan
	// at generation and absent when the engine had nothing to say. Shown as
	// written: each one is already a plain sentence about this plan.
	const planWarnings = $derived(plan?.plan?.params?.warnings ?? []);

	const loggedIds = $derived(
		new Set(store.logs.filter((l) => l.sessionId).map((l) => l.sessionId as string)),
	);
	const plannedCount = $derived(weeks.reduce((n, w) => n + w.sessions.length, 0));
	const completedCount = $derived(
		weeks.reduce((n, w) => n + w.sessions.filter((s) => loggedIds.has(s.id)).length, 0),
	);
	const percent = $derived(plannedCount ? Math.round((completedCount / plannedCount) * 100) : 0);

	const todayWeek = $derived(
		weeks.find((w) => w.startDate && w.endDate && todayIso >= w.startDate && todayIso <= w.endDate),
	);

	// The plan's phases as one bar, deepening as the block loads: base is a faint
	// step, peak the strongest, a taper falls back, and recovery is lightest after
	// the race. Data over code, so a new phase name still draws.
	const PHASE_OPACITY: Record<string, number> = {
		base: 0.25,
		build: 0.5,
		peak: 0.85,
		taper: 0.4,
		recovery: 0.2,
	};
	const phaseSegments = $derived.by(() => {
		const segs: { phase: string; count: number; start: number; end: number }[] = [];
		weeks.forEach((w, i) => {
			const ph = w.phase ?? 'base';
			const last = segs[segs.length - 1];
			if (last && last.phase === ph) {
				last.count++;
				last.end = i;
			} else {
				segs.push({ phase: ph, count: 1, start: i, end: i });
			}
		});
		return segs;
	});
	const phaseBars = $derived(
		phaseSegments.map((s) => ({
			label: s.phase,
			value: s.count,
			opacity: PHASE_OPACITY[s.phase] ?? 0.4,
		})),
	);

	// One legend row per phase, tied to its bar segment: the swatch repeats the
	// segment's own strength (the same PHASE_OPACITY over TRAINING_LOAD), the
	// week span places it in the plan, and the dates say when it runs. Rows stay
	// in plan order, so reading down the list follows the bar left to right.
	const phaseLegend = $derived(
		phaseSegments.map((s) => {
			const first = weeks[s.start]!;
			const last = weeks[s.end]!;
			const weekSpan =
				s.count === 1 ? `week ${first.weekNumber}` : `weeks ${first.weekNumber}–${last.weekNumber}`;
			return {
				phase: s.phase,
				start: s.start,
				opacity: PHASE_OPACITY[s.phase] ?? 0.4,
				weekSpan,
				dates: weekRange(first.startDate, last.endDate),
			};
		}),
	);

	const targetDate = $derived(plan?.goal?.targetDate ?? null);
	const raceLabel = $derived(
		targetDate
			? formatIsoDay(targetDate, {
					weekday: 'long',
					month: 'long',
					day: 'numeric',
					year: 'numeric',
				})
			: null,
	);
	const daysToRace = $derived(
		targetDate
			? Math.max(
					0,
					Math.round(
						(Date.parse(`${targetDate}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / 86400000,
					),
				)
			: null,
	);

	function weekRange(start: string | null, end: string | null): string {
		if (!start || !end) return '';
		const f = (iso: string) => formatIsoDay(iso, { month: 'short', day: 'numeric' });
		return `${f(start)} to ${f(end)}`;
	}

	// Each week's reason, composed from the plan's own shape (see why.ts): what
	// the phase is for, how its volume moves, where its long run sits on the arc,
	// and what comes next. It is the fallback for a week whose model paragraph is
	// not stored yet. The long run's distance is read only to compare weeks, never
	// printed: fmtDistance converts it for display.
	const longRunKm = (w: ClientWeek): number =>
		w.sessions.find((s) => s.type === 'long')?.prescription?.targetDistanceKm ?? 0;
	const peakLongKm = $derived(Math.max(0, ...weeks.map(longRunKm)));
	const weekWhys = $derived.by(() => {
		const out = new Map<string, string>();
		weeks.forEach((w, i) => {
			const long = longRunKm(w);
			const prev = i > 0 ? weeks[i - 1] : undefined;
			const why = composeWeekWhy({
				phase: w.phase ?? undefined,
				volumeKm: w.targetVolumeKm ?? undefined,
				prevVolumeKm: prev?.targetVolumeKm ?? undefined,
				longKm: long,
				peakLongKm,
				longRunDips: !!prev && long > 0 && long < longRunKm(prev) - 0.05,
				nextPhase: weeks[i + 1]?.phase ?? undefined,
				isLast: i === weeks.length - 1,
			});
			if (why) out.set(w.id, why);
		});
		return out;
	});

	// The race's stored facts, so each week's "N weeks away" line is phrased live
	// from the target date rather than frozen into the stored paragraph.
	const raceGoal = $derived.by(() => {
		const goal = store.plan?.goal;
		const name = planProfileName();
		return goal?.targetDate && name ? { name, targetDate: goal.targetDate } : null;
	});

	// While the plan is still writing its week paragraphs, the page shows a light
	// cycling line instead of a bare spinner, and quietly re-reads until the
	// paragraphs land, or gives up after a few tries so a stuck finalise never
	// leaves the line running forever. After that the fallback text stands.
	const pending = $derived(isFinalising(plan?.plan?.params));
	let finaliseTicks = $state(0);
	let finaliseTimedOut = $state(false);
	let finaliseAttempts = 0;
	$effect(() => {
		if (!pending || finaliseTimedOut) return;
		finaliseAttempts = 0;
		const tick = setInterval(() => (finaliseTicks += 1), 1600);
		const poll = setInterval(() => {
			finaliseAttempts += 1;
			if (finaliseAttempts >= 6) {
				finaliseTimedOut = true;
				return;
			}
			void refreshPlan();
		}, 2500);
		return () => {
			clearInterval(tick);
			clearInterval(poll);
		};
	});
	const showFinalising = $derived(pending && !finaliseTimedOut);
</script>

<PageHeader title="Plan overview" {from} />

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else if !plan}
	<p class="mt-6 text-sm text-steel">No plan yet. <a href="/onboarding" class="text-signal-ink hover:underline">Build one →</a></p>
{:else}
	<section aria-labelledby="pl-ring" class="mb-7">
		<SectionHeader id="pl-ring" eyebrow="Where you are" meta="{percent}% · {completedCount} of {plannedCount} logged" />
		<Card>
			<div class="flex items-center gap-4">
				<ProgressRing {percent} size={96} stroke={9} />
				<div class="min-w-0">
					<p class="section-title">
						{#if todayWeek}
							Week {todayWeek.weekNumber} of {totalWeeks}
						{:else}
							{totalWeeks} weeks
						{/if}
					</p>
					{#if todayWeek?.phase}
						<p class="mt-0.5 text-sm text-steel">In the {todayWeek.phase} block</p>
					{/if}
					{#if daysToRace != null}
						<p class="mt-0.5 text-sm text-steel">{daysToRace} days to race</p>
					{/if}
				</div>
			</div>
		</Card>
	</section>

	{#if showFinalising}
		<section aria-labelledby="pl-finalising" class="mb-7">
			<Card>
				<div role="status" aria-live="polite" class="flex items-center gap-3">
					<span class="breathe h-2.5 w-2.5 shrink-0 rounded-full bg-signal-ink" aria-hidden="true"></span>
					<div>
						<p id="pl-finalising" class="text-sm font-medium">{narrationPun(finaliseTicks)}</p>
						<p class="mt-0.5 text-xs text-steel">Writing the story behind each week. This takes a moment.</p>
					</div>
				</div>
			</Card>
		</section>
	{/if}

	{#if planWarnings.length}
		<section aria-labelledby="pl-notes" class="mb-7">
			<SectionHeader id="pl-notes" eyebrow="About this plan" />
			<Card>
				<div class="space-y-2">
					{#each planWarnings as w (w)}
						<p class="text-sm leading-relaxed">{w}</p>
					{/each}
				</div>
			</Card>
		</section>
	{/if}

	{#if phaseSegments.length > 1}
		<section aria-labelledby="pl-phases" class="mb-7">
			<SectionHeader id="pl-phases" eyebrow="Phases" meta="{totalWeeks} weeks" />
			<Card>
				<ProportionBar segments={phaseBars} color={TRAINING_LOAD} height={10} ariaLabel="Plan phases, base to recovery" />
				<ul class="mt-3 space-y-1.5">
					{#each phaseLegend as s (s.start)}
						<li class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
							<span class="flex min-w-0 items-center gap-2">
								<span
									class="h-3 w-3 shrink-0 rounded-sm"
									style="background: {TRAINING_LOAD}; opacity: {s.opacity}"
									aria-hidden="true"
								></span>
								<span class="font-medium capitalize">{s.phase}</span>
								<span class="tabular text-steel">{s.weekSpan}</span>
							</span>
							{#if s.dates}
								<span class="tabular ml-auto shrink-0 text-steel">{s.dates}</span>
							{/if}
						</li>
					{/each}
				</ul>
				<p class="mt-2 text-xs text-steel">Base and recovery are the faintest steps, peak the strongest, so the bar reads as one block loading up, then easing after the race.</p>
			</Card>
		</section>
	{/if}

	<section aria-labelledby="pl-race" class="mb-7">
		<SectionHeader id="pl-race" eyebrow="Race day" />
		<Card>
			{#if raceLabel}
				<p class="font-display text-lg font-medium">{raceLabel}</p>
				<p class="mt-0.5 text-sm text-steel">
					{daysToRace != null && daysToRace > 0 ? `${daysToRace} days to go.` : 'That day is here, or just past.'}
				</p>
			{:else}
				<p class="text-sm text-steel">No race date on this plan. It is built to keep you training well, not to peak for one day.</p>
			{/if}
		</Card>
	</section>

	<LoadModelCard />

	<section aria-labelledby="pl-weeks" class="mb-7">
		<SectionHeader id="pl-weeks" eyebrow="The weeks" meta="{totalWeeks} planned" />
		<Card>
			<ul class="divide-y divide-hairline">
				{#each weeks as w (w.id)}
					{@const openIso = planWeekOpenIso(w.startDate, prefs.weekStart)}
					<li class="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
						<div class="min-w-0">
							<p class="text-sm font-medium">
								Week {w.weekNumber}
								{#if w.id === todayWeek?.id}
									<span class="ml-1.5 rounded-full bg-signal-wash px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-signal-ink">Now</span>
								{/if}
							</p>
							{#if w.focus}
								<p class="mt-0.5 break-words text-sm text-steel">{w.focus}</p>
							{/if}
							{#if weekBlurb(w, weekWhys.get(w.id), { goal: raceGoal, from: w.startDate })}
								<p class="mt-0.5 break-words text-xs leading-relaxed text-steel">{weekBlurb(w, weekWhys.get(w.id), { goal: raceGoal, from: w.startDate })}</p>
							{/if}
							<p class="tabular mt-0.5 text-xs text-steel">
								{weekRange(w.startDate, w.endDate)}{#if w.phase} · {w.phase}{/if}
							</p>
						</div>
						<div class="flex shrink-0 items-start gap-1">
							<div class="text-right">
								{#if w.targetVolumeKm}
									<p class="tabular text-sm">{fmtDistance(w.targetVolumeKm)}</p>
								{/if}
								<p class="text-[11px] text-steel">
									{w.sessions.length} {w.sessions.length === 1 ? 'session' : 'sessions'}
								</p>
							</div>
							{#if openIso}
								<!-- Opens this week on the Today page, at the runner's own week
								     start. The arrow marks it as leaving the card; the 44px
								     tap target keeps it reachable without tapping the row. -->
								<a
									href={`/today?date=${openIso}`}
									aria-label={`Open week ${w.weekNumber} in Today`}
									class="tap-target -mt-1 -mr-1 shrink-0 rounded-lg text-steel hover:text-signal-ink"
								>
									<svg
										class="h-4 w-4"
										viewBox="0 0 20 20"
										fill="none"
										stroke="currentColor"
										stroke-width="1.8"
										stroke-linecap="round"
										stroke-linejoin="round"
										aria-hidden="true"
									>
										<path d="M7 13 13 7" />
										<path d="M8.5 7H13v4.5" />
									</svg>
								</a>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</Card>
	</section>
{/if}
