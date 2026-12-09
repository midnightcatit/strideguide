<script lang="ts">
	import BadgeFrame from './BadgeFrame.svelte';

	/**
	 * One badge: a frame with a pictogram, a value under it, then the label. An
	 * earned badge is full strength; an unearned one greys out but keeps its
	 * place, so the grid never moves. An earned achievement shows its unlock day;
	 * the tier still in progress shows a small bar instead. The value and label
	 * reserve their lines, so a badge with a value and one without line up. The
	 * label is optional: a badge that reads its own name inside the frame (the
	 * personal records) passes none and shows only its value and day.
	 */
	let {
		shape,
		earned,
		label = null,
		value = null,
		dateLabel = null,
		progress = null,
		progressText = null,
		ariaLabel,
		children,
	}: {
		shape: 'hexagon' | 'shield';
		earned: boolean;
		label?: string | null;
		value?: string | null;
		dateLabel?: string | null;
		progress?: number | null;
		progressText?: string | null;
		ariaLabel?: string;
		children?: import('svelte').Snippet;
	} = $props();

	const pct = $derived(progress === null ? 0 : Math.round(Math.max(0, Math.min(1, progress)) * 100));
</script>

<div class="badge" role="img" aria-label={ariaLabel ?? label ?? undefined}>
	<BadgeFrame {shape} {earned}>
		{@render children?.()}
	</BadgeFrame>
	{#if value !== null}
		<p class="badge-value tabular {earned ? 'text-ink' : 'text-steel'}">{value}</p>
	{:else}
		<span class="badge-value" aria-hidden="true"></span>
	{/if}
	{#if label}
		<p class="badge-label {earned ? 'text-ink' : 'text-steel'}">{label}</p>
	{/if}
	{#if earned && dateLabel}
		<p class="badge-meta tabular text-steel">{dateLabel}</p>
	{:else if progress !== null}
		<div class="badge-progress" aria-hidden="true">
			<span class="badge-progress-fill" style="width: {pct}%"></span>
		</div>
		<p class="badge-meta tabular text-steel">{progressText ?? ''}</p>
	{:else}
		<p class="badge-meta text-steel" aria-hidden="true"></p>
	{/if}
</div>

<style>
	.badge {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.badge-value {
		display: block;
		min-height: 1.25rem;
		margin-top: 0.5rem;
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.25rem;
	}
	.badge-label {
		display: block;
		min-height: 2.25rem;
		font-size: 0.75rem;
		line-height: 1.125rem;
	}
	.badge-meta {
		display: block;
		min-height: 1rem;
		margin-top: 0.125rem;
		font-size: 0.6875rem;
		line-height: 1rem;
	}
	.badge-progress {
		width: 100%;
		max-width: 5rem;
		height: 4px;
		margin-top: 0.375rem;
		overflow: hidden;
		border-radius: 9999px;
		background: var(--hairline);
	}
	.badge-progress-fill {
		display: block;
		height: 100%;
		border-radius: 9999px;
		background: var(--signal-ink);
	}
</style>
