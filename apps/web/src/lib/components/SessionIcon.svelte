<script lang="ts">
	import type { Component } from 'svelte';
	import WaveSineIcon from 'phosphor-svelte/lib/WaveSineIcon';
	import RoadHorizonIcon from 'phosphor-svelte/lib/RoadHorizonIcon';
	import GaugeIcon from 'phosphor-svelte/lib/GaugeIcon';
	import PulseIcon from 'phosphor-svelte/lib/PulseIcon';
	import ChartBarIcon from 'phosphor-svelte/lib/ChartBarIcon';
	import MountainsIcon from 'phosphor-svelte/lib/MountainsIcon';
	import WaveTriangleIcon from 'phosphor-svelte/lib/WaveTriangleIcon';
	import TrendUpIcon from 'phosphor-svelte/lib/TrendUpIcon';
	import BarbellIcon from 'phosphor-svelte/lib/BarbellIcon';
	import PersonSimpleTaiChiIcon from 'phosphor-svelte/lib/PersonSimpleTaiChiIcon';
	import LeafIcon from 'phosphor-svelte/lib/LeafIcon';
	import PersonSimpleBikeIcon from 'phosphor-svelte/lib/PersonSimpleBikeIcon';
	import PersonSimpleWalkIcon from 'phosphor-svelte/lib/PersonSimpleWalkIcon';
	import CircleIcon from 'phosphor-svelte/lib/CircleIcon';

	/**
	 * The glyph a session draws for its type, so a card and its detail page read
	 * the same shape. Each type takes the Phosphor icon that fits it best, and a
	 * type with no entry falls back to a plain circle. The glyph is presentational
	 * and hidden from assistive tech.
	 */
	let { type, size = 'h-4 w-4' }: { type: string; size?: string } = $props();

	const ICONS: Record<string, Component> = {
		easy: WaveSineIcon,
		steady: WaveSineIcon,
		progression: WaveSineIcon,
		long: RoadHorizonIcon,
		tempo: GaugeIcon,
		threshold: PulseIcon,
		interval: ChartBarIcon,
		'race-pace': ChartBarIcon,
		race: ChartBarIcon,
		hills: MountainsIcon,
		fartlek: WaveTriangleIcon,
		strides: TrendUpIcon,
		'machine-circuit': BarbellIcon,
		'full-body-strength': BarbellIcon,
		mobility: PersonSimpleTaiChiIcon,
		recovery: LeafIcon,
		'cross-train': PersonSimpleBikeIcon,
		walk: PersonSimpleWalkIcon,
		'walk-run': PersonSimpleWalkIcon,
	};

	const Icon = $derived(ICONS[type] ?? CircleIcon);
</script>

<Icon class={size} aria-hidden="true" />
