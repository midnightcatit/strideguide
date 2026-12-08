<script lang="ts">
	import type { VolumePoint } from '$lib/volumeSeries';

	/**
	 * The volume line: a smooth line over the range's points, dashed horizontal
	 * gridlines with a scale, and a label under the ticks. It measures its own
	 * width, so the line fills the card at any size and the labels stay legible
	 * from 320px up. It draws flat at zero rather than breaking when there is no
	 * distance, so an empty range reads as an empty line, not a blank.
	 */
	let {
		points,
		color,
		height = 170,
		formatY,
		ariaLabel,
	}: {
		points: VolumePoint[];
		color: string;
		height?: number;
		formatY: (km: number) => string;
		ariaLabel: string;
	} = $props();

	const PAD = { top: 14, right: 10, bottom: 26, left: 44 };
	// A compact chart (the volume preview, around 64px) draws fewer gridlines so
	// the 10px axis labels never overlap; a full-height chart keeps four steps.
	const gridSteps = $derived(height < 100 ? 2 : 4);
	let width = $state(288);

	const geom = $derived.by(() => {
		const n = points.length;
		const plotW = Math.max(1, width - PAD.left - PAD.right);
		const plotH = Math.max(1, height - PAD.top - PAD.bottom);
		const values = points.map((p) => (Number.isFinite(p.km) ? p.km : 0));
		const yMax = Math.max(1, ...values);
		const x = (i: number) => (n <= 1 ? PAD.left + plotW / 2 : PAD.left + (i * plotW) / (n - 1));
		const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH;

		const coords = values.map((v, i) => ({ x: x(i), y: y(v) }));

		let line = '';
		if (coords.length === 1) {
			line = `M${coords[0]!.x},${coords[0]!.y}`;
		} else if (coords.length > 1) {
			line = `M${coords[0]!.x},${coords[0]!.y}`;
			for (let i = 0; i < coords.length - 1; i++) {
				const p0 = coords[i - 1] ?? coords[i]!;
				const p1 = coords[i]!;
				const p2 = coords[i + 1]!;
				const p3 = coords[i + 2] ?? p2;
				const c1x = p1.x + (p2.x - p0.x) / 6;
				const c1y = p1.y + (p2.y - p0.y) / 6;
				const c2x = p2.x - (p3.x - p1.x) / 6;
				const c2y = p2.y - (p3.y - p1.y) / 6;
				line += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
			}
		}

		const baseline = PAD.top + plotH;
		const area =
			coords.length > 0
				? `${line} L${coords[coords.length - 1]!.x},${baseline} L${coords[0]!.x},${baseline} Z`
				: '';

		const grid = Array.from({ length: gridSteps + 1 }, (_, k) => {
			const gy = PAD.top + (k / gridSteps) * plotH;
			const value = yMax * (1 - k / gridSteps);
			return { y: gy, label: formatY(value) };
		});

		return { coords, line, area, baseline, grid };
	});
</script>

<div class="volume-line" bind:clientWidth={width} role="img" aria-label={ariaLabel}>
	<svg width={width} height={height} aria-hidden="true">
		{#each geom.grid as g (g.y)}
			<line
				x1={PAD.left}
				x2={width - PAD.right}
				y1={g.y}
				y2={g.y}
				stroke="var(--hairline)"
				stroke-width="1"
				stroke-dasharray="3 4"
			/>
			<text x={PAD.left - 6} y={g.y + 3} text-anchor="end" class="volume-axis">{g.label}</text>
		{/each}

		{#if geom.area}
			<path d={geom.area} fill={color} fill-opacity="0.1" stroke="none" />
		{/if}
		{#if geom.line}
			<path d={geom.line} fill="none" stroke={color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
		{/if}
		{#each geom.coords as c, i (i)}
			<circle cx={c.x} cy={c.y} r="2" fill={color} />
		{/each}

		{#each points as p, i (p.key)}
			{#if p.label}
				<text x={geom.coords[i]!.x} y={height - 8} text-anchor="middle" class="volume-axis">{p.label}</text>
			{/if}
		{/each}
	</svg>
</div>

<style>
	.volume-line {
		position: relative;
		width: 100%;
	}
	.volume-axis {
		fill: var(--steel);
		font-size: 10px;
		font-variant-numeric: tabular-nums;
	}
</style>
