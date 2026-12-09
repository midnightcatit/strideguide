<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ALL_MOVES,
		MUSCLE_GROUPS,
		groupByMuscleGroup,
		moveCategory,
		muscleGroupFor,
		workoutLengthLabel,
		type BodyPart,
		type MachineExercise,
	} from '@strideguide/shared/plan';
	import type { CustomWorkout } from '@strideguide/shared';
	import { api } from '$lib/api';
	import WorkoutComposer from '$lib/components/WorkoutComposer.svelte';
	import WorkoutFilter from '$lib/components/WorkoutFilter.svelte';
	import FilterChips from '$lib/components/FilterChips.svelte';
	import ScrollArea from '$lib/components/ScrollArea.svelte';
	import {
		FAVORITE_CATEGORIES,
		FAVORITE_CATEGORY_LABELS,
		bodyPartsInRefs,
		composerCategoryForFilter,
		customRef,
		filterFavoriteRefs,
		libraryRefs,
		matchesFavorite,
		resolveFavoriteRefs,
		type FavoriteCategory,
	} from '$lib/favorite-picker';

	let {
		favoriteMachines = $bindable<string[]>([]),
		favoriteWorkouts = $bindable<string[]>([]),
		section = 'both',
		embed = false,
		class: className = '',
	}: {
		favoriteMachines?: string[];
		favoriteWorkouts?: string[];
		section?: 'both' | 'machines' | 'workouts';
		/** Inside a step: the card fills the step's scroll region, the search and
		 *  filters stay put above a list that fills the rest, and the card's own
		 *  heading is left out because the step title already carries it. Settings
		 *  keeps the default, which lays the card out for a page that scrolls. */
		embed?: boolean;
		class?: string;
	} = $props();

	let machineQ = $state('');
	let workoutQ = $state('');
	let machineFilter = $state('all');
	let workoutFilter = $state<FavoriteCategory | 'all'>('all');
	let workoutPart = $state<BodyPart | 'all'>('all');

	// --- the runner's own workouts, from the #301 API ---
	let customWorkouts = $state<CustomWorkout[]>([]);
	let customLoading = $state(true);
	/** A load failure, shown in place of the list with a retry. */
	let customError = $state<string | null>(null);
	/** A delete failure, shown above the list so the list stays usable. */
	let mutationError = $state<string | null>(null);
	let pendingDeleteId = $state<string | null>(null);

	// --- the composer, opened for a new workout or an edit ---
	/** True while the composer sheet is open. */
	let composerOpen = $state(false);
	/** The workout the composer edits; null means a new one from a preset. */
	let composerWorkout = $state<CustomWorkout | null>(null);
	/** The category a new workout opens in, following the filter the runner is browsing. */
	const newWorkoutCategory = $derived(composerCategoryForFilter(workoutFilter));

	onMount(() => {
		// The machines section never shows the runner's own workouts, so skip the
		// request when it is the only section on screen.
		if (section !== 'machines') void loadCustomWorkouts();
	});

	async function loadCustomWorkouts() {
		customLoading = true;
		try {
			customWorkouts = (await api.listCustomWorkouts()).workouts;
			customError = null;
		} catch (e) {
			customError = e instanceof Error ? e.message : 'Could not load your workouts.';
		} finally {
			customLoading = false;
		}
	}

	/** Every catalog move that belongs to the machines category, once each. */
	const machineOptions = $derived.by(() => {
		const seen = new Set<string>();
		const out: MachineExercise[] = [];
		for (const m of ALL_MOVES) {
			if (moveCategory(m) !== 'machines') continue;
			if (seen.has(m.name)) continue;
			seen.add(m.name);
			out.push(m);
		}
		return out;
	});

	/**
	 * The muscle groups that actually hold a machine, in the shared catalog
	 * order. Other only shows when a machine has no mapped muscle, so the chip
	 * row never carries an empty group.
	 */
	const machineGroups = $derived.by(() => {
		const present = new Set(machineOptions.map((m) => muscleGroupFor(m)));
		return MUSCLE_GROUPS.filter((g) => present.has(g));
	});

	const machineFilters = $derived<{ key: string; label: string }[]>([
		{ key: 'all', label: 'All' },
		...machineGroups.map((g) => ({ key: g as string, label: g })),
	]);

	/** The category chips a runner reads: All, then a run, strength, mobility or recovery pick. */
	const workoutCategoryOptions = $derived<{ key: FavoriteCategory | 'all'; label: string }[]>([
		{ key: 'all', label: 'All' },
		...FAVORITE_CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
	]);

	// The body-part row shows for the categories that file their entries by body
	// part. A run or the All list keeps category-only, so the row never offers a
	// part a run cannot carry.
	const showWorkoutParts = $derived(workoutFilter === 'strength' || workoutFilter === 'mobility');
	const activeWorkoutPart = $derived(showWorkoutParts ? workoutPart : 'all');

	const machineTokens = $derived(tokens(machineQ));
	const workoutTokens = $derived(tokens(workoutQ));

	const shownMachines = $derived(
		machineOptions.filter((m) => {
			if (machineFilter !== 'all' && muscleGroupFor(m) !== machineFilter) return false;
			return machineTokens.every((t) => m.name.toLowerCase().includes(t));
		}),
	);

	const shownMachineGroups = $derived(groupByMuscleGroup(shownMachines));

	/** The whole library, filtered by the category chip, the body part and the search. */
	const shownRecipes = $derived(
		filterFavoriteRefs(libraryRefs(), workoutFilter, workoutTokens, activeWorkoutPart),
	);

	/** The parts present in the category-matched library, so a chip is never empty. */
	const recipeParts = $derived(
		bodyPartsInRefs(filterFavoriteRefs(libraryRefs(), workoutFilter, workoutTokens, 'all')),
	);

	/** The runner's own workouts, filtered the same way. */
	const shownCustom = $derived(
		customWorkouts.filter((w) => matchesFavorite(customRef(w), workoutFilter, workoutTokens)),
	);

	/** The saved picks, resolved to labels in the order they were saved. */
	const pickedRefs = $derived(resolveFavoriteRefs(favoriteWorkouts, customWorkouts));

	const pickedMachines = $derived(machineOptions.filter((m) => favoriteMachines.includes(m.name)));

	function tokens(text: string): string[] {
		return text
			.trim()
			.toLowerCase()
			.split(/\s+/)
			.filter((t) => t.length > 0);
	}

	/** Flip a value in a list, returning a new list so the bound prop updates. */
	function toggle(list: string[], value: string): string[] {
		return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
	}

	function toggleMachine(name: string) {
		favoriteMachines = toggle(favoriteMachines, name);
	}

	function toggleWorkout(id: string) {
		favoriteWorkouts = toggle(favoriteWorkouts, id);
	}

	/** Open the composer on a new workout, seeded from the category preset. */
	function openCreate() {
		composerWorkout = null;
		composerOpen = true;
	}

	/** Open the composer on a workout of the runner's own, to edit its items. */
	function openEdit(workout: CustomWorkout) {
		composerWorkout = workout;
		composerOpen = true;
	}

	function closeComposer() {
		composerOpen = false;
		composerWorkout = null;
	}

	/**
	 * Fold a workout the composer saved back into the list. An edit replaces the
	 * row in place; a new workout is appended, so the list keeps its order.
	 */
	function handleSaved(workout: CustomWorkout) {
		customWorkouts = customWorkouts.some((w) => w.id === workout.id)
			? customWorkouts.map((w) => (w.id === workout.id ? workout : w))
			: [...customWorkouts, workout];
	}

	async function confirmDelete(id: string) {
		pendingDeleteId = null;
		mutationError = null;
		try {
			await api.deleteCustomWorkout(id);
			customWorkouts = customWorkouts.filter((w) => w.id !== id);
			if (favoriteWorkouts.includes(id)) {
				favoriteWorkouts = favoriteWorkouts.filter((f) => f !== id);
			}
		} catch (e) {
			mutationError = e instanceof Error ? e.message : 'Could not delete the workout. Try again.';
		}
	}
</script>

<!-- The grouped machine list, shared by the page-scrolling card and the
     step-filling one; only the wrapper around it differs. -->
{#snippet machineList()}
	{#each shownMachineGroups as group (group.group)}
		<div>
			<h4 class="px-1 text-xs font-medium text-steel">{group.group}</h4>
			<ul class="mt-1 grid grid-cols-1 gap-1">
				{#each group.moves as m (m.name)}
					{@const picked = favoriteMachines.includes(m.name)}
					<li>
						<button
							type="button"
							aria-pressed={picked}
							onclick={() => toggleMachine(m.name)}
							class="no-press flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm {picked
								? 'border-signal-ink bg-signal-wash'
								: 'border-hairline hover:border-signal-ink'}"
						>
							<span class="min-w-0">
								<span class="block truncate">{m.name}</span>
								<span class="mt-0.5 line-clamp-2 text-xs text-steel sm:line-clamp-1">{m.muscles.join(', ')}</span>
							</span>
							{#if picked}
								<span class="shrink-0 text-signal-ink" aria-hidden="true">✓</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
{/snippet}

<!-- Everything below the workouts header: the runner's own list, its note, and
     the library. In a step this whole run scrolls together under the fixed
     search, filters and New workout button. -->
{#snippet workoutBody()}
	{#if mutationError}
		<p role="alert" class="mt-2 text-xs text-danger">{mutationError}</p>
	{/if}

	{#if customLoading}
		<p class="mt-2 text-xs text-steel">Loading your workouts...</p>
	{:else if customError}
		<div class="mt-2 flex items-center gap-2">
			<p class="text-xs text-danger">{customError}</p>
			<button
				type="button"
				onclick={() => void loadCustomWorkouts()}
				class="min-h-11 shrink-0 rounded-lg border border-hairline px-3 text-xs text-steel hover:border-steel"
			>
				Try again
			</button>
		</div>
	{:else if shownCustom.length === 0}
		<p class="mt-2 text-xs text-steel">
			{workoutQ || workoutFilter !== 'all'
				? 'No workouts of yours match.'
				: 'You have no workouts of your own yet.'}
		</p>
	{:else}
		<ul class="mt-2 grid gap-1">
			{#each shownCustom as w (w.id)}
				{@const ref = customRef(w)}
				{@const picked = favoriteWorkouts.includes(w.id)}
				<li
					class="flex items-stretch gap-2 rounded-xl border p-2 {picked
						? 'border-signal-ink bg-signal-wash'
						: 'border-hairline'}"
				>
					<button
						type="button"
						aria-pressed={picked}
						onclick={() => toggleWorkout(w.id)}
						class="no-press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-1 text-left"
					>
						{#if ref.imagePath}
							<img
								src={ref.imagePath}
								alt=""
								loading="lazy"
								class="h-12 w-12 shrink-0 rounded-lg border border-hairline object-cover"
							/>
						{:else}
							<span
								aria-hidden="true"
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-hairline bg-sunken text-xs text-steel"
							>
								·
							</span>
						{/if}
						<span class="min-w-0">
							<span class="block truncate font-display font-medium">{w.name}</span>
							<span class="mt-0.5 block text-xs text-steel">{FAVORITE_CATEGORY_LABELS[ref.category]}</span>
						</span>
						{#if picked}
							<span class="ml-auto shrink-0 text-signal-ink" aria-hidden="true">✓</span>
						{/if}
					</button>
					{#if pendingDeleteId === w.id}
						<button
							type="button"
							onclick={() => confirmDelete(w.id)}
							class="min-h-11 shrink-0 rounded-lg bg-danger px-3 text-xs font-medium text-paper"
						>
							Delete
						</button>
						<button
							type="button"
							onclick={() => (pendingDeleteId = null)}
							class="min-h-11 shrink-0 rounded-lg border border-hairline px-3 text-xs text-steel hover:border-steel"
						>
							Keep
						</button>
					{:else}
						<button
							type="button"
							onclick={() => openEdit(w)}
							aria-label="Edit {w.name}"
							class="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hairline text-xs text-steel hover:border-steel"
						>
							Edit
						</button>
						<button
							type="button"
							onclick={() => (pendingDeleteId = w.id)}
							aria-label="Delete {w.name}"
							class="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hairline text-xs text-steel hover:border-danger hover:text-danger"
						>
							×
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	<p class="mt-2 text-xs text-steel">
		Saved to your account. The plan does not use them yet.
	</p>

	<!-- The full workout library, with the curated named recipes tagged. -->
	<h4 class="mt-5 eyebrow font-medium">Library</h4>
	<p class="mt-0.5 text-xs text-steel">
		Every session in the library. Curated picks are marked.
	</p>
	{#if shownRecipes.length === 0}
		<p class="mt-2 text-xs text-steel">No library workouts match. Try another word or filter.</p>
	{:else}
		<ul class="mt-2 grid gap-2">
			{#each shownRecipes as ref (ref.id)}
				{@const picked = favoriteWorkouts.includes(ref.id)}
				<li>
					<button
						type="button"
						aria-pressed={picked}
						onclick={() => toggleWorkout(ref.id)}
						class="no-press flex w-full items-center gap-3 rounded-xl border p-3 text-left {picked
							? 'border-signal-ink bg-signal-wash'
							: 'border-hairline hover:border-signal-ink'}"
					>
						{#if ref.imagePath}
							<img
								src={ref.imagePath}
								alt=""
								loading="lazy"
								class="h-12 w-12 shrink-0 rounded-lg border border-hairline object-cover"
							/>
						{:else}
							<span
								aria-hidden="true"
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-hairline bg-sunken text-xs text-steel"
							>
								·
							</span>
						{/if}
						<span class="min-w-0 flex-1">
							<span class="flex flex-wrap items-baseline gap-x-2">
								<span class="break-words text-sm font-display font-medium">{ref.title}</span>
								{#if ref.curated}
									<span class="rounded-full border border-badge bg-badge-wash px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-badge">Curated</span>
								{/if}
								{#if workoutLengthLabel(ref.durationMin)}
									<span class="tabular text-xs text-steel">· {workoutLengthLabel(ref.durationMin)}</span>
								{/if}
							</span>
							{#if ref.summary}
								<span class="mt-1 block text-xs leading-relaxed text-steel">{ref.summary}</span>
							{/if}
						</span>
						{#if picked}
							<span class="shrink-0 text-signal-ink" aria-hidden="true">✓</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div class="{embed ? 'flex min-h-0 flex-1 flex-col' : 'space-y-6'} {className}">
	{#if section !== 'workouts'}
	<section class="rounded-2xl border border-hairline bg-paper p-4 {embed ? 'flex min-h-0 flex-1 flex-col' : ''}">
		{#if !embed}
			<div class="flex items-baseline justify-between gap-3">
				<div>
					<h3 class="card-title">Favorite machines</h3>
					<p class="mt-0.5 text-xs text-steel">
						Pick the machines you enjoy. Strength sessions reach for these first when they fit.
					</p>
				</div>
				<span class="tabular shrink-0 text-xs text-steel">{favoriteMachines.length} selected</span>
			</div>
		{/if}

		<div class="relative mt-3 shrink-0">
			<input
				type="search"
				bind:value={machineQ}
				enterkeyhint="search"
				aria-label="Search machines"
				placeholder="Search machines"
				class="w-full rounded-xl border border-hairline bg-paper py-2 pl-3 pr-9 text-base text-ink placeholder:text-steel focus:border-signal-ink focus:outline-none sm:text-sm"
			/>
			{#if machineQ}
				<button
					type="button"
					onclick={() => (machineQ = '')}
					aria-label="Clear machine search"
					class="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-steel hover:bg-sunken hover:text-ink"
				>
					×
				</button>
			{/if}
		</div>

		<div class="shrink-0">
			<FilterChips
				options={machineFilters}
				bind:value={machineFilter}
				label="Filter machines by muscle group"
				class="mt-3"
			/>
		</div>

		{#if pickedMachines.length}
			<!-- A fixed-height strip: the picks grow sideways and scroll, so the
			     section never grows taller as you add more. `relative` keeps the
			     absolutely positioned screen-reader label inside the strip, so it
			     cannot spill past the viewport and widen the page. -->
			<div
				class="scroll-modern relative mt-3 flex h-16 shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden"
			>
				{#each pickedMachines as m (m.name)}
					<button
						type="button"
						onclick={() => toggleMachine(m.name)}
						class="no-press flex shrink-0 items-center gap-1.5 rounded-full border border-signal-ink bg-signal-wash px-3 py-1.5 text-xs font-medium text-signal-ink"
					>
						{m.name}
						<span aria-hidden="true">×</span>
						<span class="sr-only">Remove {m.name}</span>
					</button>
				{/each}
			</div>
		{/if}

		{#if shownMachines.length === 0}
			<p class="mt-3 text-xs text-steel">No machines match that search.</p>
		{:else if embed}
			<!-- Grouped by muscle, so a machine always shows under the body part a
			     runner would look for. Every machine appears under All. In a step
			     this list takes the height the card leaves over, so search and
			     filters stay put above it. -->
			<ScrollArea frameClass="mt-3 flex min-h-0 flex-1 flex-col" class="min-h-0 flex-1" label="Machines">
				<div class="space-y-3">{@render machineList()}</div>
			</ScrollArea>
		{:else}
			<!-- On the settings page the list sits on a page that scrolls, so it
			     gets its own bounded box and scrolls inside itself instead of
			     running the page long. Same affordance as a step, with a height
			     instead of the step's leftover space. chain lets a gesture at the
			     list edge carry on to the page, so the reader is not stuck here. -->
			<ScrollArea chain class="mt-3 max-h-64" label="Machines">
				<div class="space-y-3">{@render machineList()}</div>
			</ScrollArea>
		{/if}
	</section>
	{/if}

	{#if section !== 'machines'}
	<section class="rounded-2xl border border-hairline bg-paper p-4 {embed ? 'flex min-h-0 flex-1 flex-col' : ''}">
		{#if !embed}
			<div class="flex items-baseline justify-between gap-3">
				<div>
					<h3 class="card-title">Favorite workouts</h3>
					<p class="mt-0.5 text-xs text-steel">
						Pick the sessions you like. The plan names one of these when it fits the day.
					</p>
				</div>
				<span class="tabular shrink-0 text-xs text-steel">{pickedRefs.length} selected</span>
			</div>
		{/if}

		<div class="relative mt-3 shrink-0">
			<input
				type="search"
				bind:value={workoutQ}
				enterkeyhint="search"
				aria-label="Search workouts"
				placeholder="Search workouts"
				class="w-full rounded-xl border border-hairline bg-paper py-2 pl-3 pr-9 text-base text-ink placeholder:text-steel focus:border-signal-ink focus:outline-none sm:text-sm"
			/>
			{#if workoutQ}
				<button
					type="button"
					onclick={() => (workoutQ = '')}
					aria-label="Clear workout search"
					class="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-steel hover:bg-sunken hover:text-ink"
				>
					×
				</button>
			{/if}
		</div>

		<div class="mt-3 shrink-0">
			<WorkoutFilter
				categories={workoutCategoryOptions}
				bind:category={workoutFilter}
				bodyParts={recipeParts}
				bind:bodyPart={workoutPart}
				showBodyParts={showWorkoutParts}
			/>
		</div>

		{#if pickedRefs.length}
			<div
				class="scroll-modern relative mt-3 flex h-16 shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden"
			>
				{#each pickedRefs as ref (ref.id)}
					<button
						type="button"
						onclick={() => toggleWorkout(ref.id)}
						class="no-press flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-signal-ink bg-signal-wash px-3 text-xs font-medium text-signal-ink"
					>
						{ref.title}
						<span aria-hidden="true">×</span>
						<span class="sr-only">Remove {ref.title}</span>
					</button>
				{/each}
			</div>
		{/if}

		<!-- The runner's own workouts. These come from the #301 API and carry a
		     create, edit and delete flow. The row sits above the list, so in a
		     step the New workout button never scrolls out of reach. -->
		<div class="mt-4 flex shrink-0 items-center justify-between gap-2">
			<h4 class="eyebrow font-medium">Your workouts</h4>
			<button
				type="button"
				onclick={openCreate}
				disabled={customLoading}
				class="flex min-h-11 items-center gap-1 rounded-lg border border-dashed border-hairline-strong px-3 text-xs font-medium text-signal-ink hover:border-signal disabled:opacity-60"
			>
				＋ New workout
			</button>
		</div>

		{#if embed}
			<ScrollArea
				frameClass="mt-2 flex min-h-0 flex-1 flex-col"
				class="min-h-0 flex-1"
				label="Your workouts and the library"
			>
				{@render workoutBody()}
			</ScrollArea>
		{:else}
			<!-- The workouts list gets the same bounded box as the machines list, so
			     the settings page stays short and the filters and New workout button
			     above it never scroll away. chain lets a gesture at the list edge
			     carry on to the page. -->
			<ScrollArea chain class="mt-2 max-h-80" label="Your workouts and the library">
				{@render workoutBody()}
			</ScrollArea>
		{/if}
	</section>
	{/if}

	<!-- The composer, so a workout created or edited here is built the same way
	     as anywhere else: warm-up, main work and cool-down from the catalog. -->
	<WorkoutComposer
		open={composerOpen}
		workout={composerWorkout}
		category={newWorkoutCategory}
		context={{ favoriteMachines }}
		onSaved={handleSaved}
		onClose={closeComposer}
	/>
</div>
