<script lang="ts">
	import { ALL_MOVES, alternateMoves, moveAvailable, type MachineExercise } from '@strideguide/shared/plan';
	import { modal } from '$lib/actions';
	import { sheetOverlay, sheetPanel } from '$lib/motion';

	/**
	 * Swap a strength move on the log row. The closest alternatives for the same
	 * movement pattern come first (two or three, when the runner's kit supports
	 * them); a runner whose equipment is missing can open the full list and pick
	 * any move they can actually do, so the prescription is a starting point, not
	 * a cage.
	 */
	let {
		open,
		current,
		items,
		machines,
		onPick,
		onClose,
	}: {
		open: boolean;
		/** The move being replaced, so it is left out of both lists. */
		current: string;
		items?: string[];
		machines?: string[];
		onPick: (name: string) => void;
		onClose: () => void;
	} = $props();

	const titleId = `swap-title-${crypto.randomUUID()}`;
	let showAll = $state(false);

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
		onPick(name);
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
					<div>
						<p class="tabular text-xs uppercase tracking-widest text-steel">Swap move</p>
						<h2 id={titleId} class="mt-0.5 font-display text-lg font-medium">{current}</h2>
					</div>
					<button type="button" onclick={onClose} aria-label="Close" class="tap-target -mr-1 rounded-full text-steel hover:text-ink">✕</button>
				</div>
				<p class="mt-1 text-sm text-steel">Pick a move that suits your kit. The weight resets to a fresh starting point for whatever you choose.</p>

				{#if alternates.length}
					<section class="mt-4" aria-labelledby="swap-alt">
						<h3 id="swap-alt" class="tabular text-xs uppercase tracking-widest text-steel">Closest alternatives</h3>
						<ul class="mt-2 space-y-1.5">
							{#each alternates as m (m.name)}
								<li>
									<button
										type="button"
										onclick={() => pick(m.name)}
										class="flex w-full items-center justify-between gap-3 rounded-lg border border-hairline px-3 py-3 text-left hover:border-signal-ink hover:bg-sunken"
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
								<h3 class="tabular text-xs uppercase tracking-widest text-steel">{group.label}</h3>
								<ul class="mt-1 space-y-1">
									{#each group.moves as m (m.name)}
										<li>
											<button
												type="button"
												onclick={() => pick(m.name)}
												class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sunken"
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
