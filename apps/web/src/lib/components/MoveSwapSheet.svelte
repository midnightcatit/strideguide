<script lang="ts">
	import { ALL_MOVES, alternateMoves, moveAvailable, type MachineExercise } from '@strideguide/shared/plan';
	import { modal } from '$lib/actions';
	import { sheetOverlay, sheetPanel } from '$lib/motion';

	/**
	 * Swap a strength move. The closest alternatives for the same movement pattern
	 * come first (two or three, when the runner's kit supports them); a runner
	 * whose equipment is missing can open the full list and pick any move they can
	 * actually do, so the prescription is a starting point, not a cage.
	 *
	 * Tapping a move swaps it for this session. When `onPickFromNowOn` is given,
	 * the sheet also offers "Use this from now on", which picks a move to keep in
	 * the plan, behind an inline confirm so the two scopes never blur.
	 */
	let {
		open,
		current,
		items,
		machines,
		onPick,
		onPickFromNowOn,
		onClose,
	}: {
		open: boolean;
		/** The move being replaced, so it is left out of both lists. */
		current: string;
		items?: string[];
		machines?: string[];
		onPick: (name: string) => void;
		/** When set, the sheet offers applying the choice to the whole plan. */
		onPickFromNowOn?: (name: string) => void;
		onClose: () => void;
	} = $props();

	const titleId = `swap-title-${crypto.randomUUID()}`;
	let showAll = $state(false);
	/** True once the runner asked to change the plan, not only this session. */
	let planMode = $state(false);
	/** The move chosen for the plan, waiting on the confirm. */
	let pending = $state<string | null>(null);

	// The sheet stays mounted between moves, so a plan choice from the last move
	// must not carry into the next: clear it whenever the sheet opens or closes.
	let wasOpen = false;
	$effect(() => {
		if (open !== wasOpen) {
			wasOpen = open;
			planMode = false;
			pending = null;
		}
	});

	const alternates = $derived(alternateMoves(current, items, machines, 3));

	const PATTERN_LABEL: Record<string, string> = {
		squat: 'Squat',
		hinge: 'Hip hinge',
		'knee-extension': 'Knee extension',
		'knee-flexion': 'Knee flexion',
		'posterior-chain': 'Hips',
		calf: 'Calf',
		push: 'Push',
		pull: 'Pull',
		core: 'Core',
		plyometric: 'Power',
		cardio: 'Conditioning',
	};
	const PATTERN_ORDER = [
		'squat',
		'hinge',
		'knee-extension',
		'knee-flexion',
		'posterior-chain',
		'calf',
		'push',
		'pull',
		'core',
		'plyometric',
		'cardio',
	];

	const allMoves = $derived(
		ALL_MOVES.filter((m) => m.name !== current && moveAvailable(m, items, machines)),
	);
	const groups = $derived.by(() => {
		const out: { label: string; moves: MachineExercise[] }[] = [];
		for (const pattern of PATTERN_ORDER) {
			const moves = allMoves.filter((m) => m.pattern === pattern);
			if (moves.length) out.push({ label: PATTERN_LABEL[pattern] ?? pattern, moves });
		}
		return out;
	});

	function pick(name: string) {
		// In plan mode the tap chooses the move to keep, then the confirm appears;
		// otherwise it swaps the move for this session and closes.
		if (planMode && onPickFromNowOn) {
			pending = name;
			return;
		}
		onPick(name);
		onClose();
	}

	function cancelPlanMode() {
		pending = null;
		planMode = false;
	}

	function confirmFromNowOn() {
		if (!pending || !onPickFromNowOn) return;
		onPickFromNowOn(pending);
		onClose();
	}
</script>

{#if open}
	<div
		class="sg-sheet fixed inset-0 flex items-end justify-center"
		role="dialog"
		aria-modal="true"
		aria-labelledby={titleId}
		use:modal={{ onClose }}
	>
		<button type="button" aria-label="Close" data-modal-backdrop onclick={onClose} class="absolute inset-0 bg-ink/40" transition:sheetOverlay></button>
		<div
			data-modal-panel
			tabindex="-1"
			class="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-t-2xl border-t border-hairline bg-paper outline-none"
			transition:sheetPanel
		>
			<div class="flex-1 overflow-y-auto overscroll-contain px-4 pt-3">
				<div class="mx-auto mb-2 h-1 w-10 rounded-full bg-hairline" aria-hidden="true"></div>
				<div class="flex items-start justify-between gap-3">
					<div class="min-w-0">
						<p class="eyebrow">Alternatives</p>
						<h2 id={titleId} class="mt-0.5 truncate font-display text-lg font-medium">{current}</h2>
					</div>
					<button type="button" onclick={onClose} aria-label="Close" class="tap-target -mr-1 shrink-0 rounded-full text-steel hover:text-ink">✕</button>
				</div>
				<p class="mt-1 text-sm text-steel">Not got this machine? Pick another move. The weight resets to a fresh starting point for whatever you choose.</p>

				{#if planMode}
					<div class="mt-3 rounded-lg border border-signal-ink bg-signal-wash p-3">
						<p class="text-sm font-medium text-signal-ink">
							{pending ? `Use ${pending} from now on?` : 'From now on: pick the move to keep.'}
						</p>
						<p class="mt-1 text-xs leading-relaxed text-signal-ink">
							{pending
								? 'Future strength sessions will lean toward it when it fits. This one changes now.'
								: 'Pick a move below and your plan will lean toward it ahead.'}
						</p>
						{#if pending}
							<div class="mt-3 flex gap-2">
								<button
									type="button"
									onclick={confirmFromNowOn}
									class="flex-1 rounded-md bg-ink px-3 py-2.5 text-sm font-medium text-paper hover:opacity-90"
								>
									Use from now on
								</button>
								<button
									type="button"
									onclick={cancelPlanMode}
									class="flex-1 rounded-md border border-hairline-strong px-3 py-2.5 text-sm hover:border-signal hover:text-signal-ink"
								>
									Cancel
								</button>
							</div>
						{:else}
							<button
								type="button"
								onclick={cancelPlanMode}
								class="tap-target mt-2 text-sm text-signal-ink hover:underline"
							>
								Cancel
							</button>
						{/if}
					</div>
				{/if}

				{#if alternates.length}
					<section class="mt-4" aria-labelledby="swap-alt">
						<h3 id="swap-alt" class="eyebrow">Closest alternatives</h3>
						<ul class="mt-2 space-y-1.5">
							{#each alternates as m (m.name)}
								<li>
									<button
										type="button"
										onclick={() => pick(m.name)}
										class="flex w-full items-center justify-between gap-3 rounded-lg border border-hairline px-3 py-3 text-left hover:border-signal-ink hover:bg-sunken {pending === m.name
											? 'border-signal-ink'
											: ''}"
									>
										<span class="min-w-0">
											<span class="block truncate font-medium">{m.name}</span>
											<span class="block truncate text-xs text-steel">{m.muscles.join(', ')}</span>
										</span>
										<span class="shrink-0 rounded-full border border-hairline bg-sunken px-2 py-0.5 text-[10px] uppercase tracking-wide text-steel">{PATTERN_LABEL[m.pattern] ?? m.pattern}</span>
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if onPickFromNowOn && !planMode}
					<button
						type="button"
						onclick={() => (planMode = true)}
						class="tap-target mt-4 w-full rounded-md border border-hairline px-3 py-3 text-sm font-medium text-signal-ink hover:border-signal-ink"
					>
						Use this from now on
					</button>
					<p class="mt-1 text-xs text-steel">Your plan leans toward it, so future strength sessions prefer it when it fits.</p>
				{/if}

				<button
					type="button"
					onclick={() => (showAll = !showAll)}
					aria-expanded={showAll}
					class="tap-target mt-4 text-sm text-signal-ink hover:underline"
				>
					{showAll ? 'Hide the full list' : 'Choose any other move'}
				</button>

				{#if showAll}
					<div class="mt-2 space-y-4 pb-2">
						{#each groups as group (group.label)}
							<section>
								<h3 class="eyebrow">{group.label}</h3>
								<ul class="mt-1 space-y-1">
									{#each group.moves as m (m.name)}
										<li>
											<button
												type="button"
												onclick={() => pick(m.name)}
												class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sunken {pending === m.name
													? 'bg-sunken'
													: ''}"
											>
												<span class="truncate">{m.name}</span>
												<span class="shrink-0 truncate text-xs text-steel">{m.muscles.join(', ')}</span>
											</button>
										</li>
									{/each}
								</ul>
							</section>
						{/each}
					</div>
				{/if}
				<div class="h-3"></div>
			</div>
		</div>
	</div>
{/if}
