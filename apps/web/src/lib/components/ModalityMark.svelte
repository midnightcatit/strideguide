<script lang="ts">
	import type { Component } from 'svelte';
	import type { Modality } from '$lib/plan';
	import { modalityMarkKind, type ModalityMarkKind } from '$lib/modalityMark';
	import PersonSimpleRunIcon from 'phosphor-svelte/lib/PersonSimpleRunIcon';
	import PersonSimpleWalkIcon from 'phosphor-svelte/lib/PersonSimpleWalkIcon';
	import BarbellIcon from 'phosphor-svelte/lib/BarbellIcon';
	import PersonSimpleTaiChiIcon from 'phosphor-svelte/lib/PersonSimpleTaiChiIcon';
	import HeartbeatIcon from 'phosphor-svelte/lib/HeartbeatIcon';
	import PersonSimpleBikeIcon from 'phosphor-svelte/lib/PersonSimpleBikeIcon';

	/**
	 * A tiny marker for a session's modality, so the same session draws the same
	 * shape wherever it appears. The six marks come from Phosphor as one family:
	 * a running figure for a run, a walking figure for a walk, a barbell for
	 * strength, a stretching figure for mobility, a heartbeat for recovery and a
	 * bicycle for cross-training. The marker takes the size of the box around it
	 * and is presentational; the surface around it carries the meaning, so it is
	 * hidden from assistive tech.
	 */
	let {
		modality,
		type = null,
		size = 'h-2 w-2',
	}: { modality: Modality; type?: string | null; size?: string } = $props();

	const MARKS: Record<ModalityMarkKind, Component> = {
		run: PersonSimpleRunIcon,
		walk: PersonSimpleWalkIcon,
		strength: BarbellIcon,
		stretch: PersonSimpleTaiChiIcon,
		recovery: HeartbeatIcon,
		'cross-train': PersonSimpleBikeIcon,
	};

	const kind = $derived(modalityMarkKind(modality, type));
	const Mark = $derived(MARKS[kind]);
</script>

<Mark class={size} aria-hidden="true" />
