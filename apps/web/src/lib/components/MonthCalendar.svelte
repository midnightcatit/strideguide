<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { fmtDistance, prefs } from '$lib/prefs.svelte';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import {
		type ClientSession,
		addDaysIso,
		formatIsoDay,
		monthGridStartIso,
		weekDayInitials,
	} from '$lib/plan';
	import { groupDaysByWeek, type WeekSection } from '$lib/calendarWeeks';
	import { today } from '$lib/today.svelte';
	import { isSkipped } from '$lib/skipped.svelte';
	import { sessionHref } from '$lib/sessionNav';
	import MiniSessionCard from '$lib/components/MiniSessionCard.svelte';
	import InfoButton from '$lib/components/InfoButton.svelte';
	import ModalityMark from '$lib/components/ModalityMark.svelte';
	import { LOAD_RAMP, TRAINING_PROGRESS, loadRampTextChoices } from '$lib/chartPalette';

	// A stable order for a day's modalities in its accessible name, so the same
	// mix always reads the same way. Running, strength and mobility also get a
	// mark on the cell, in the same shapes the cards use; every modality is named
	// in the label.
	const MODALITY_WORDS: [string, string][] = [
		['running', 'running'],
		['walking', 'walking'],
		['strength', 'strength'],
		['mobility', 'mobility'],
		['recovery', 'recovery'],
		['cross-train', 'cross-training'],
	];
	function listWords(words: string[]): string {
		if (words.length <= 1) return words[0] ?? '';
		if (words.length === 2) return `${words[0]} and ${words[1]}`;
		return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
	}

	const todayIso = $derived(today.iso);

	// The calendar groups and labels by the runner's own week start, Monday by
	// default and Sunday when they set that. The plan's weeks are untouched:
	// each session still sits on its plan week's start plus its day offset.
	const weekInitials = $derived(weekDayInitials(prefs.weekStart));

	let monthOffset = $state(0);
	const MODE_KEY = 'sg:calendarMode';
	// The month or list choice is remembered with the other sg: prefs, so a
	// runner who left on list opens on list next time.
	function readMode(): 'month' | 'list' {
		if (typeof localStorage === 'undefined') return 'month';
		try {
			return localStorage.getItem(MODE_KEY) === 'list' ? 'list' : 'month';
		} catch {
			return 'month';
		}
	}
	let mode = $state<'month' | 'list'>(readMode());
	function setMode(next: 'month' | 'list') {
		mode = next;
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(MODE_KEY, next);
		} catch {
			// A private window can block storage; the choice still holds this visit.
		}
	}
	let revealId = $state<string | null>(null);
	let listEl = $state<HTMLDivElement | undefined>(undefined);

	const weeks = $derived(store.plan?.weeks ?? []);
	const loggedBySession = $derived(
		new Map(store.logs.filter((l) => l.sessionId).map((l) => [l.sessionId as string, l])),
	);

	/** All sessions keyed by ISO date. */
	const byDate = $derived.by(() => {
		const map = new Map<string, ClientSession[]>();
		for (const w of weeks) {
			if (!w.startDate) continue;
			for (const s of w.sessions) {
				const key = addDaysIso(w.startDate, s.day);
				const list = map.get(key) ?? [];
				list.push(s);
				map.set(key, list);
			}
		}
		return map;
	});

	/** Training pressure for one session: time under load, weighted by intensity. */
	function sessionLoad(s: ClientSession): number {
		const band =
			s.prescription?.intensity === 'hard' ? 3 : s.prescription?.intensity === 'steady' ? 2 : 1;
		return (s.durationMin ?? 30) * band;
	}
	function loadLevel(load: number): number {
		if (load <= 0) return 0;
		if (load < 45) return 1;
		if (load < 85) return 2;
		if (load < 130) return 3;
		return 4;
	}

	// The text colour for each ramp step, so the day number, the distance and the
	// modality marks stay readable on every step instead of a fixed ink that
	// washes out on the stronger fills. The step backgrounds are colour-mixes of
	// the load slot into paper, so their lightness moves with the theme; the
	// choice is computed from the live tokens rather than picked by eye. The
	// fallback is ink everywhere, which is right for the light theme, so the
	// server render and the first client paint agree; the effect settles the
	// strong step on paper just after mount in dark mode.
	const RAMP_TEXT_VAR = { ink: 'var(--ink)', paper: 'var(--paper)' } as const;
	let rampText = $state<string[]>(LOAD_RAMP.map(() => RAMP_TEXT_VAR.ink));
	onMount(() => {
		const read = () => {
			const style = getComputedStyle(document.documentElement);
			rampText = loadRampTextChoices(
				style.getPropertyValue('--chart-2'),
				style.getPropertyValue('--paper'),
				style.getPropertyValue('--ink'),
			).map((choice) => RAMP_TEXT_VAR[choice]);
		};
		read();
		const scheme = matchMedia('(prefers-color-scheme: dark)');
		scheme.addEventListener('change', read);
		const observer = new MutationObserver(read);
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
		return () => {
			scheme.removeEventListener('change', read);
			observer.disconnect();
		};
	});

	const monthCells = $derived.by(() => {
		const now = new Date();
		const first = new Date(Date.UTC(now.getFullYear(), now.getMonth() + monthOffset, 1));
		const y = first.getUTCFullYear();
		const m = first.getUTCMonth();
		// Back the grid up to the runner's week start, so the first column is
		// their first day and a Sunday-start runner gets Sunday-first rows.
		const start = new Date(`${monthGridStartIso(y, m, prefs.weekStart)}T00:00:00Z`);
		const cells: {
			iso: string;
			day: number;
			inMonth: boolean;
			isToday: boolean;
			load: number;
			km: number;
			count: number;
			done: boolean;
			skipped: boolean;
			running: boolean;
			strength: boolean;
			mobility: boolean;
			modalities: string[];
		}[] = [];
		for (let i = 0; i < 42; i++) {
			const d = new Date(start.getTime() + i * 86400000);
			const key = d.toISOString().slice(0, 10);
			const sessions = byDate.get(key) ?? [];
			const modSet = new Set<string>(sessions.map((s) => s.modality));
			cells.push({
				iso: key,
				day: d.getUTCDate(),
				inMonth: d.getUTCMonth() === m,
				isToday: key === todayIso,
				load: sessions.reduce((sum, s) => sum + sessionLoad(s), 0),
				km: sessions
					.filter((s) => s.modality === 'running')
					.reduce((sum, s) => sum + (s.prescription?.targetDistanceKm ?? 0), 0),
				count: sessions.length,
				done: sessions.some((s) => loggedBySession.has(s.id)),
				skipped: sessions.some((s) => isSkipped(s.id)),
				running: modSet.has('running'),
				strength: modSet.has('strength'),
				mobility: modSet.has('mobility'),
				modalities: MODALITY_WORDS.filter(([m]) => modSet.has(m)).map(([, w]) => w),
			});
		}
		return cells;
	});
	const monthLabel = $derived.by(() => {
		const now = new Date();
		const first = new Date(Date.UTC(now.getFullYear(), now.getMonth() + monthOffset, 1));
		return first.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
	});

	onMount(() => {
		// A workout just added from the list's add route is revealed in the list.
		const reveal = page.url.searchParams.get('reveal');
		if (reveal) revealId = reveal;
		void ensurePlan();
	});

	function stepMonth(delta: number) {
		monthOffset += delta;
	}

	/** Upcoming sessions from today, for the list view. */
	const listDays = $derived.by(() => {
		const dates = [...byDate.keys()].filter((d) => d >= todayIso).sort();
		return dates.slice(0, 45).map((d) => ({ date: d, sessions: byDate.get(d) ?? [] }));
	});
	/**
	 * The upcoming days grouped into the plan's own weeks, so a week header can
	 * divide one week from the next. The grouping follows the plan (weekNumber,
	 * phase), not the calendar month or the runner's week start.
	 */
	const listSections = $derived(groupDaysByWeek(listDays, weeks, todayIso));
	/** Total sessions in the list, so the reveal effect re-runs when one is added. */
	const listCount = $derived(listDays.reduce((n, day) => n + day.sessions.length, 0));
	// Bring a freshly added session into view in the list view, where the runner
	// already is. It waits for the card to render, scrolls the nearest edge into
	// view, then clears revealId.
	$effect(() => {
		const id = revealId;
		void listCount;
		if (!id || mode !== 'list' || !listEl) return;
		const node = listEl.querySelector(`[data-session-id="${CSS.escape(id)}"]`);
		if (!node) return;
		const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
		node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
		revealId = null;
	});
	function dateHeading(iso: string): string {
		return formatIsoDay(iso, { weekday: 'short', day: 'numeric', month: 'short' });
	}
	/**
	 * A week section's dates. A whole week reads as its full range, from the plan
	 * week's own start, even when its first workout is later in the week. A
	 * partial first week, which opens mid-week, reads from the day the list starts
	 * so it never claims days above it that are already past.
	 */
	function sectionRange(section: WeekSection<{ date: string }>): string {
		const start = section.week.startDate;
		if (!start) return '';
		const first = section.partial ? (section.days[0]?.date ?? start) : start;
		const last = addDaysIso(start, 6);
		const f = (iso: string) => formatIsoDay(iso, { weekday: 'short', day: 'numeric', month: 'short' });
		return `${f(first)} to ${f(last)}`;
	}
</script>

<!-- Sticky control bar, the second on the page. It holds only the view toggle
     and, in month view, the month arrows, so they stay reachable while the grid
     or list scrolls under it. The title moves into that scrolling content. -->
<div
	class="sticky z-20 -mx-4 mb-1 flex items-center justify-between gap-2 border-b border-hairline bg-paper px-4 py-1.5"
	style="top: calc(4rem + env(safe-area-inset-top))"
>
	<div class="relative w-44 min-w-0 max-w-full shrink rounded-lg border border-hairline p-0.5" role="group" aria-label="Calendar view">
		<span class="pointer-events-none absolute inset-0.5 grid grid-cols-2" aria-hidden="true">
			<span class="calendar-thumb rounded-md bg-ink" style="transform: translateX({mode === 'list' ? '100%' : '0%'})"></span>
		</span>
		<div class="relative grid grid-cols-2">
			<button type="button" aria-pressed={mode === 'month'} onclick={() => setMode('month')} class="min-h-11 rounded-md px-2.5 text-xs {mode === 'month' ? 'font-medium text-paper' : 'text-steel hover:text-ink'}">Month</button>
			<button type="button" aria-pressed={mode === 'list'} onclick={() => setMode('list')} class="min-h-11 rounded-md px-2.5 text-xs {mode === 'list' ? 'font-medium text-paper' : 'text-steel hover:text-ink'}">List</button>
		</div>
	</div>
	{#if mode === 'month'}
		<div class="flex shrink-0 items-center gap-1">
			<button type="button" onclick={() => stepMonth(-1)} aria-label="Previous month" class="flex h-11 w-11 items-center justify-center rounded-md text-steel hover:bg-sunken hover:text-ink">‹</button>
			<button type="button" onclick={() => (monthOffset = 0)} class="today-btn relative tabular px-2 text-xs text-steel hover:text-ink">Today</button>
			<button type="button" onclick={() => stepMonth(1)} aria-label="Next month" class="flex h-11 w-11 items-center justify-center rounded-md text-steel hover:bg-sunken hover:text-ink">›</button>
		</div>
	{/if}
</div>

<h2 class="font-display mt-4 text-lg font-semibold text-ink">{mode === 'month' ? monthLabel : 'Upcoming'}</h2>

{#key mode}
<div class="calendar-view">
{#if mode === 'month'}
	<div class="mx-auto mt-4 max-w-md">
	<div class="grid grid-cols-7 gap-1">
		{#each weekInitials as initial, i (i)}
			<span class="tabular py-1 text-center text-[10px] uppercase tracking-wide text-steel">{initial}</span>
		{/each}
		{#each monthCells as cell, i (cell.iso)}
			{@const level = loadLevel(cell.load)}
			<a
				href={`/calendar/day/${cell.iso}`}
				aria-label="{cell.iso}{cell.count ? `, ${cell.count} sessions` : ', rest'}{cell.modalities.length ? `, ${listWords(cell.modalities)}` : ''}{cell.km ? `, ${fmtDistance(cell.km)}` : ''}{cell.skipped ? ', a skipped session' : ''}"
				style="animation-delay: {Math.min(i * 8, 260)}ms; background: {LOAD_RAMP[level]}; color: {rampText[level]}"
				class="reveal relative flex aspect-square flex-col items-center justify-center rounded-md border transition-colors {cell.inMonth
					? 'border-hairline'
					: 'border-transparent opacity-40'}"
			>
				<span class="tabular text-xs">{cell.day}</span>
				{#if cell.km}<span class="tabular text-[9px]">{fmtDistance(cell.km)}</span>{/if}
				{#if cell.running}
					<span class="absolute left-1/2 top-1 -translate-x-1/2" aria-hidden="true"><ModalityMark modality="running" /></span>
				{/if}
				{#if cell.strength}
					<span class="absolute left-1 top-1" aria-hidden="true"><ModalityMark modality="strength" /></span>
				{/if}
				{#if cell.mobility}
					<span class="absolute right-1 top-1" aria-hidden="true"><ModalityMark modality="mobility" /></span>
				{/if}
				{#if cell.done}
					<span
						class="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full"
						style="background: {TRAINING_PROGRESS}"
						aria-hidden="true"
					></span>
				{/if}
				{#if cell.skipped}
					<span class="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full bg-steel" aria-hidden="true"></span>
				{/if}
				{#if cell.isToday}
					<span class="absolute bottom-1 h-0.5 w-4 rounded-full bg-signal-ink" aria-hidden="true"></span>
				{/if}
			</a>
		{/each}
	</div>
	<div class="mt-3 flex items-center justify-center gap-2 text-xs text-steel">
		<span>Less</span>
		{#each LOAD_RAMP as swatch, l (l)}
			<span class="h-3 w-3 rounded-[2px] border border-hairline" style="background: {swatch}" aria-hidden="true"></span>
		{/each}
		<span>More pressure</span>
		<span class="ml-2 h-1.5 w-1.5 rounded-full bg-steel" aria-hidden="true"></span>
		<span>Skipped</span>
		<InfoButton
			term="Pressure"
			definition="How much a day asks of you, from the length and intensity of its sessions. A stronger tint is a harder day. A running figure in the top middle marks a run, a dumbbell in the top left marks strength, and a stretching figure in the top right marks mobility. A green dot means it is done. A grey dot means it has a skipped session."
		/>
	</div>
	</div>
{:else}
	<div bind:this={listEl} class="mx-auto mt-4 max-w-2xl">
		{#each listSections as section (section.week.id)}
			<section class="week-section" aria-labelledby={`week-${section.week.weekNumber}`}>
				<header class="week-head">
					<span class="week-tick" aria-hidden="true"></span>
					<div class="min-w-0">
						<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
							<h3 id={`week-${section.week.weekNumber}`} class="font-display text-base font-semibold leading-none text-ink">
								Week {section.week.weekNumber}
							</h3>
							{#if section.week.phase}
								<span class="text-[11px] font-medium uppercase tracking-wide text-steel">{section.week.phase}</span>
							{/if}
							{#if section.partial}
								<span class="rounded-full bg-signal-wash px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-signal-ink">This week</span>
							{/if}
						</div>
						<p class="tabular mt-1 text-xs text-steel">{sectionRange(section)}</p>
					</div>
				</header>
				<div class="space-y-4">
					{#each section.days as day (day.date)}
						<section class="rounded-2xl border border-hairline bg-sunken/50 p-3 shadow-[0_1px_4px_rgba(25,28,34,0.07)]">
							<div class="flex items-center justify-between gap-2">
								<p class="tabular text-xs uppercase tracking-widest text-steel">{dateHeading(day.date)}</p>
								<button
									type="button"
									onclick={() => goto(`/calendar/add/${day.date}?back=${encodeURIComponent('/calendar')}`)}
									class="text-xs text-signal-ink hover:underline"
								>
									＋ Add
								</button>
							</div>
							<div class="relative mt-2">
								<div class="scroll-modern flex snap-x gap-2 overflow-x-auto pb-1">
									{#each day.sessions as s (s.id)}
										<div data-session-id={s.id} class="shrink-0 snap-start">
											<MiniSessionCard
												session={s}
												logged={loggedBySession.get(s.id) ?? null}
												onOpen={() => goto(sessionHref(s.id, '/calendar'))}
											/>
										</div>
									{/each}
								</div>
								<div
									class="pointer-events-none absolute inset-y-0 right-0 w-8"
									style="background: linear-gradient(to left, var(--sunken), transparent)"
									aria-hidden="true"
								></div>
							</div>
						</section>
					{/each}
				</div>
			</section>
		{/each}
	</div>
{/if}
</div>
{/key}

<style>
	/*
	 * The month or list view fades and rises a few pixels when the toggle
	 * switches, so the change reads as motion rather than a hard swap. The
	 * sliding thumb under the active label uses the same motion tokens. Both are
	 * dropped under prefers-reduced-motion, leaving an instant state change.
	 */
	.calendar-view {
		animation: calendar-view-in var(--dur-2) var(--ease-out) both;
	}
	@keyframes calendar-view-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.calendar-thumb {
		transition: transform var(--dur-2) var(--ease-out);
	}
	/*
	 * The Today label is a small pill between two 44px arrows, so on a phone its
	 * own box is short of the touch minimum. A centred pseudo-element widens the
	 * hit area to the same 44px without growing the label or the bar, the pattern
	 * the info icon already uses.
	 */
	.today-btn::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--tap-min);
		height: var(--tap-min);
		transform: translate(-50%, -50%);
	}
	/*
	 * Each week is one block in the list. A week after the first is pushed clear
	 * of the cards above it and opens with a hairline rule, so the eye reads a new
	 * plan week starting rather than one more card. The first week keeps the space
	 * under the Upcoming heading with no rule of its own. The accent tick beside
	 * the week number is the app's mark colour, used here to flag a boundary.
	 */
	.week-section + .week-section {
		margin-top: 1.75rem;
	}
	.week-head {
		display: flex;
		align-items: stretch;
		gap: 0.625rem;
		padding-top: 1rem;
		margin-bottom: 0.75rem;
		border-top: 1px solid var(--hairline);
	}
	.week-section:first-child .week-head {
		padding-top: 0;
		border-top: 0;
	}
	.week-tick {
		flex: none;
		width: 3px;
		border-radius: 9999px;
		background: var(--signal);
	}
	@media (prefers-reduced-motion: reduce) {
		.calendar-view {
			animation: none;
		}
		.calendar-thumb {
			transition: none;
		}
	}
</style>
