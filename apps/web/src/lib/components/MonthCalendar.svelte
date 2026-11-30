<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import { fmtDistance, prefs } from '$lib/prefs.svelte';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { type ClientSession, addDaysIso, formatIsoDay, weekDayInitials } from '$lib/plan';
	import { monthGrid, monthLabel, shiftMonth } from '$lib/monthGrid';
	import { pressSettle, settleDecision } from '$lib/calendarCarousel';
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

	// The browsed month is kept in the route's `m` query, so a Back from a day
	// (the breadcrumb or the browser back) returns to the month the runner was
	// on instead of resetting to the current one. The offset is measured from the
	// current month and seeded from that query, once, at mount.
	function monthKey(year: number, month: number): string {
		return `${year}-${String(month + 1).padStart(2, '0')}`;
	}
	function monthKeyForOffset(offset: number): string {
		const [y, m] = today.iso.split('-').map(Number);
		const d = new Date(Date.UTC(y, m - 1 + offset, 1));
		return monthKey(d.getUTCFullYear(), d.getUTCMonth());
	}
	function monthOffsetFromUrl(): number {
		const raw = page.url.searchParams.get('m');
		if (!raw) return 0;
		const match = /^(\d{4})-(\d{2})$/.exec(raw);
		if (!match) return 0;
		const month = Number(match[2]) - 1;
		if (month < 0 || month > 11) return 0;
		const [y, m] = today.iso.split('-').map(Number);
		return (Number(match[1]) - y) * 12 + (month - (m - 1));
	}
	function syncMonthUrl(): void {
		if (typeof window === 'undefined') return;
		const key = monthKeyForOffset(monthOffset);
		if (page.url.searchParams.get('m') === key) return;
		const url = new URL(page.url);
		url.searchParams.set('m', key);
		replaceState(url, {});
	}

	let monthOffset = $state(monthOffsetFromUrl());
	// The carousel: which way a step moved, and whether it should slide. A swipe
	// moves on its own, so its step is not animated; the arrows and the arrow keys
	// slide the new month in on the shared motion tokens.
	let carouselEl = $state<HTMLDivElement | undefined>(undefined);
	let slideDir = $state<1 | -1>(1);
	let animated = $state(false);
	// The scroll position the carousel was last centred on. Scroll events while
	// the container is still sitting here are the programmatic recentre settling,
	// not a new gesture, so they must not advance the month again.
	let centredAt = 0;
	// Whether the current touch contact has already spent its one month. A long
	// drag can pause off-centre, be recentred under the finger by its own step,
	// then drift off-centre and pause again; the flag stops that second pause
	// from stepping a second month. It is cleared when a new contact begins.
	let steppedThisContact = false;
	const slideClass = $derived(slideDir < 0 ? 'sg-enter-week-left' : 'sg-enter-week-right');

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

	/** The month the carousel is centered on: the current month plus the offset. */
	const browsed = $derived.by(() => {
		const [y, m] = todayIso.split('-').map(Number);
		const d = new Date(Date.UTC(y, m - 1 + monthOffset, 1));
		return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
	});
	const browsedKey = $derived(monthKey(browsed.year, browsed.month));
	const monthTitle = $derived(monthLabel(browsed.year, browsed.month));

	/**
	 * The three carousel panes: the month before, the browsed month and the month
	 * after, each with its own grid. Only the browsed month is interactive; the
	 * peeks to either side are inert, so their days are never in the tab order.
	 */
	const panes = $derived.by(() => {
		return ([-1, 0, 1] as const).map((delta) => {
			const m = shiftMonth(browsed.year, browsed.month, delta);
			return {
				delta,
				key: monthKey(m.year, m.month),
				grid: monthGrid(m.year, m.month, prefs.weekStart),
			};
		});
	});

	/** The pressure, distance and marks for one day, read from its sessions. */
	function dayMeta(iso: string) {
		const sessions = byDate.get(iso) ?? [];
		const modSet = new Set<string>(sessions.map((s) => s.modality));
		return {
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
		};
	}

	/** A day opens its own page, carrying the browsed month as the view it came
	 * from, so the Calendar crumb returns to that month. */
	function dayHref(iso: string): string {
		return `/calendar/day/${iso}?from=${encodeURIComponent(`/calendar?m=${monthKeyForOffset(monthOffset)}`)}`;
	}

	onMount(() => {
		// A workout just added from the list's add route is revealed in the list.
		const reveal = page.url.searchParams.get('reveal');
		if (reveal) revealId = reveal;
		void ensurePlan();
	});

	/** Center the carousel on the browsed month, with no visible scroll. */
	function recenterCarousel() {
		const el = carouselEl;
		if (!el) return;
		centredAt = el.clientWidth;
		el.scrollTo({ left: centredAt, behavior: 'auto' });
	}

	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	function onCarouselScroll() {
		const el = carouselEl;
		if (!el) return;
		// The recentre scrolls the carousel itself. While it sits at the centre
		// it was just moved to, this scroll is that recentre settling, not a
		// swipe, so it must not be read as a gesture.
		if (Math.abs(el.scrollLeft - centredAt) <= 2) return;
		if (settleTimer) clearTimeout(settleTimer);
		settleTimer = setTimeout(settleCarousel, 110);
	}
	/**
	 * A new touch or pointer contact begins. It may advance one month. A settle
	 * left pending from the last contact is completed first, so a quick tap
	 * cannot strand the carousel on an inert adjacent pane. The pending settle
	 * is only completed when the carousel has come to rest on a pane; a press
	 * during the snap's return recentres without stepping, so a transient offset
	 * never changes the month. The guard is not reset on release: the trailing
	 * snap after a lift still belongs to the contact, and only a new press
	 * starts a new one.
	 */
	function onCarouselPointerDown() {
		if (settleTimer) {
			clearTimeout(settleTimer);
			settleTimer = undefined;
			flushPendingSettle();
		}
		steppedThisContact = false;
	}
	/**
	 * A wheel or trackpad scroll is its own gesture, not a touch contact, so it
	 * is not bound by the one-step-per-contact guard.
	 */
	function onCarouselWheel() {
		steppedThisContact = false;
	}
	/** Apply a settle decision: step the month if it moved, then re-centre. */
	function applySettle(step: -1 | 0 | 1, recentre: boolean) {
		if (!recentre) return;
		if (step !== 0) {
			animated = false;
			monthOffset += step;
			syncMonthUrl();
		}
		recenterCarousel();
	}
	/**
	 * Complete the settle a press interrupted. `pressSettle` only steps when the
	 * carousel already rests on a pane, so a press during the snap's return
	 * leaves the month alone and just re-centres.
	 */
	function flushPendingSettle() {
		const el = carouselEl;
		if (!el) return;
		const width = el.clientWidth;
		if (!width) return;
		const decision = pressSettle(el.scrollLeft, width, steppedThisContact);
		applySettle(decision.step, decision.recentre);
	}
	/**
	 * A swipe came to rest on a pane. A pane to either side means one month, and
	 * `settleDecision` clamps a hard swipe that carried two panes over to that
	 * same single month and allows at most one step per contact, so one gesture
	 * can never skip ahead. A spent contact that drifted off-centre again steps
	 * nothing but is still re-centred, so the carousel never rests on an inert
	 * adjacent pane. The step moves on its own, so it is not animated here.
	 */
	function settleCarousel() {
		const el = carouselEl;
		if (!el) return;
		const width = el.clientWidth;
		if (!width) return;
		const decision = settleDecision(el.scrollLeft, width, steppedThisContact);
		steppedThisContact = decision.stepped;
		applySettle(decision.step, decision.recentre);
	}

	/**
	 * The arrows and the arrow keys step one month. The new month slides in from
	 * the side the step came from, on the shared motion tokens, and the carousel
	 * stays centered, so the two paths agree. The slide is dropped under reduced
	 * motion by the app's global rule.
	 */
	function stepMonth(delta: number) {
		slideDir = delta < 0 ? -1 : 1;
		animated = true;
		monthOffset += delta;
		syncMonthUrl();
	}

	/** Today returns to the current month, with no slide. */
	function goToday() {
		if (monthOffset === 0) return;
		animated = false;
		monthOffset = 0;
		syncMonthUrl();
	}

	function onCarouselKeydown(e: KeyboardEvent) {
		// Only when the region itself has focus, so an arrow key on a focused day
		// link does not step the month out from under it.
		if (e.target !== e.currentTarget) return;
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			stepMonth(-1);
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			stepMonth(1);
		}
	}

	// Center the carousel when the month view mounts and after a resize, so the
	// browsed month stays under the finger or the pointer. It re-runs when the
	// element rebinds, which the month or list toggle does.
	$effect(() => {
		if (mode !== 'month') return;
		const el = carouselEl;
		if (!el) return;
		recenterCarousel();
		let observer: ResizeObserver | undefined;
		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(() => recenterCarousel());
			observer.observe(el);
		}
		return () => {
			observer?.disconnect();
			if (settleTimer) clearTimeout(settleTimer);
		};
	});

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
	class="sticky z-20 -mx-4 mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-hairline bg-paper px-4 py-1.5"
	style="top: calc(4rem + env(safe-area-inset-top))"
>
	<div class="relative w-44 min-w-[8rem] max-w-full shrink rounded-lg border border-hairline p-0.5" role="group" aria-label="Calendar view">
		<span class="pointer-events-none absolute inset-0.5 grid grid-cols-2" aria-hidden="true">
			<span class="calendar-thumb rounded-md bg-ink" style="transform: translateX({mode === 'list' ? '100%' : '0%'})"></span>
		</span>
		<div class="relative grid grid-cols-2">
			<button type="button" aria-pressed={mode === 'month'} onclick={() => setMode('month')} class="min-h-11 rounded-md px-2.5 text-xs {mode === 'month' ? 'font-medium text-paper' : 'text-steel hover:text-ink'}">Month</button>
			<button type="button" aria-pressed={mode === 'list'} onclick={() => setMode('list')} class="min-h-11 rounded-md px-2.5 text-xs {mode === 'list' ? 'font-medium text-paper' : 'text-steel hover:text-ink'}">List</button>
		</div>
	</div>
	{#if mode === 'month'}
		<div class="ml-auto flex shrink-0 items-center gap-1">
			<button type="button" onclick={() => stepMonth(-1)} aria-label="Previous month" class="flex h-11 w-11 items-center justify-center rounded-md text-steel hover:bg-sunken hover:text-ink">‹</button>
			{#if monthOffset !== 0}
				<button
					type="button"
					onclick={goToday}
					class="flex h-11 items-center justify-center whitespace-nowrap rounded-md px-3 text-xs font-medium text-signal-ink hover:bg-sunken"
				>Back to today</button>
			{/if}
			<button type="button" onclick={() => stepMonth(1)} aria-label="Next month" class="flex h-11 w-11 items-center justify-center rounded-md text-steel hover:bg-sunken hover:text-ink">›</button>
		</div>
	{/if}
</div>

<h2 class="font-display mt-4 text-lg font-semibold text-ink">{mode === 'month' ? monthTitle : 'Upcoming'}</h2>

{#key mode}
<div class="calendar-view">
{#if mode === 'month'}
	<div class="mx-auto mt-4 max-w-md">
	<!-- The weekday row is shared and fixed: the months scroll under it, so it
	     never repeats and the columns stay put. -->
	<div class="grid grid-cols-7 gap-1">
		{#each weekInitials as initial, i (i)}
			<span class="tabular py-1 text-center text-[10px] uppercase tracking-wide text-steel">{initial}</span>
		{/each}
	</div>
	<!-- A horizontal snap carousel: the previous, current and next month as
	     panes. A swipe moves one pane, and the settle clamps a hard swipe that
	     carried two panes over to a single month, so one gesture never skips
	     ahead. The panes are keyed by their fixed delta (-1, 0, 1) rather than
	     the month they show, so a step updates them in place and never resets
	     the scroll position the recentre relies on. The arrows and the arrow
	     keys step the same month, so the two paths agree; the peeks to either
	     side are inert. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		bind:this={carouselEl}
		class="scroll-modern flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
		role="group"
		aria-label="Month, swipe or use the arrow keys to change month"
		tabindex="0"
		onkeydown={onCarouselKeydown}
		onpointerdown={onCarouselPointerDown}
		onwheel={onCarouselWheel}
		onscroll={onCarouselScroll}
	>
		{#each panes as pane (pane.delta)}
			{@const isActive = pane.key === browsedKey}
			<div class="w-full shrink-0 snap-center snap-always overflow-hidden" inert={isActive ? undefined : true}>
				{#key pane.key}
				<div class="grid grid-cols-7 gap-1 {isActive && animated ? slideClass : ''}">
					{#each Array(pane.grid.leading) as _, i (i)}
						<span class="aspect-square min-h-11" aria-hidden="true"></span>
					{/each}
					{#each pane.grid.days as cell (cell.iso)}
						{@const meta = dayMeta(cell.iso)}
						{@const level = loadLevel(meta.load)}
						<a
							href={dayHref(cell.iso)}
							aria-label="{cell.iso}{meta.count ? `, ${meta.count} sessions` : ', rest'}{meta.modalities.length ? `, ${listWords(meta.modalities)}` : ''}{meta.km ? `, ${fmtDistance(meta.km)}` : ''}{meta.skipped ? ', a skipped session' : ''}"
							style="animation-delay: {Math.min(cell.day * 8, 260)}ms; background: {LOAD_RAMP[level]}; color: {rampText[level]}"
							class="reveal relative flex aspect-square min-h-11 flex-col items-center justify-center rounded-md border border-hairline transition-colors"
						>
							{#if meta.running || meta.strength || meta.mobility}
								<span class="flex h-2 items-center justify-center gap-0.5" aria-hidden="true">
									{#if meta.running}<ModalityMark modality="running" />{/if}
									{#if meta.strength}<ModalityMark modality="strength" />{/if}
									{#if meta.mobility}<ModalityMark modality="mobility" />{/if}
								</span>
							{/if}
							<span class="tabular text-xs leading-none">{cell.day}</span>
							{#if meta.km}<span class="tabular text-[9px] leading-none">{fmtDistance(meta.km)}</span>{/if}
							{#if meta.done}
								<span
									class="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full"
									style="background: {TRAINING_PROGRESS}"
									aria-hidden="true"
								></span>
							{/if}
							{#if meta.skipped}
								<span class="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full bg-steel" aria-hidden="true"></span>
							{/if}
							{#if cell.iso === todayIso}
								<span class="absolute bottom-1 h-0.5 w-4 rounded-full bg-signal-ink" aria-hidden="true"></span>
							{/if}
						</a>
					{/each}
					{#each Array(pane.grid.trailing) as _, i (i)}
						<span class="aspect-square min-h-11" aria-hidden="true"></span>
					{/each}
				</div>
				{/key}
			</div>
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
			definition="How much a day asks of you, from the length and intensity of its sessions. A stronger tint is a harder day. A running figure at the top of the day marks a run, a dumbbell marks strength and a stretching figure marks mobility. A green dot means it is done. A grey dot means it has a skipped session."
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
