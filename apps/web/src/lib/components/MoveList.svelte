<script lang="ts">
	import { mediaForMove, exerciseImageForName, type MachineExercise } from '@strideguide/shared/plan';
	import ExerciseDetail from '$lib/components/ExerciseDetail.svelte';
	import ExerciseThumb from '$lib/components/ExerciseThumb.svelte';

	/**
	 * The expandable move list for a strength session: each move opens to its
	 * demo, what it works, the cues and what to avoid. Used by the Preview sheet,
	 * so a move reads the same there.
	 */
	let { machines }: { machines: MachineExercise[] } = $props();

	let open = $state<string | null>(null);

	/** A still for the row: the exercise image, or the first demo frame. */
	function preview(name: string): string | undefined {
		return exerciseImageForName(name) ?? mediaForMove(name)?.start;
	}

	/** Plain-language line for a move, built from the researched catalog. */
	function line(m: MachineExercise): string {
		return `Works your ${m.muscles.join(' and ')}. ${m.feel}`;
	}
</script>

<ul class="space-y-1">
	{#each machines as m (m.name)}
		<li>
			<button
				type="button"
				onclick={() => (open = open === m.name ? null : m.name)}
				aria-expanded={open === m.name}
				class="flex w-full items-center justify-between gap-3 border-b border-hairline py-1 text-left text-sm hover:text-signal-ink"
			>
				<span class="flex min-w-0 items-center gap-3">
					<ExerciseThumb image={preview(m.name)} alt="" size="h-8 w-8" />
					<span class="truncate font-medium">{m.name}</span>
				</span>
				<span class="tabular shrink-0 text-xs text-steel">{open === m.name ? '−' : '+'}</span>
			</button>
			{#if open === m.name}
				<ExerciseDetail
					name={m.name}
					media={mediaForMove(m.name)}
					imagePath={exerciseImageForName(m.name)}
					why={m.why}
					works={line(m)}
					form={m.form}
					mistakes={m.mistakes}
					avoidLabel="Avoid"
				/>
			{/if}
		</li>
	{/each}
</ul>
