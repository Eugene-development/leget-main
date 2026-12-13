<script lang="ts">
	import type { Step } from './diagrams';
	let { rows, steps, time }: { rows: string[][]; steps: Step[]; time: number } = $props();
	const cols = $derived(Math.max(...rows.map((row) => row.length)));
	const w = $derived(560 / cols);
	const h = $derived(254 / rows.length);
	const path = $derived(steps[Math.min(steps.length - 1, Math.floor(time / 6))][0]);
	const progress = $derived(Math.min(1, (time % 6) / 4.5));
	const position = $derived(
		time >= steps.length * 6 ? path.length - 1 : progress * (path.length - 1)
	);
	const index = $derived(Math.floor(position));
	const start = $derived(path[index]);
	const end = $derived(path[index + 1] ?? start);
	function x(n: number) {
		return 20 + w * (n % cols);
	}
	function y(n: number) {
		return 23 + h * Math.floor(n / cols);
	}
	function move(from: number, to: number) {
		return from + (to - from) * (position - index);
	}
</script>

<svg viewBox="0 0 600 300" role="img" aria-label={rows.map((row) => row.join(', ')).join('. ')}>
	{#each rows as row, r (r)}
		{#each row as label, c (c)}
			{@const cell = r * cols + c}
			{@const swatch = /^#[0-9a-f]{6}$/i.test(label)}
			<g transform="translate({x(cell)} {y(cell)})">
				<rect
					x="4"
					y="4"
					width={w - 8}
					height={h - 8}
					rx="9"
					fill={swatch ? label : 'var(--study-bg)'}
					stroke="var(--study-line)"
				/>
				{#if path.slice(0, index + 1).includes(cell)}
					<rect
						x="4"
						y="4"
						width={w - 8}
						height={h - 8}
						rx="9"
						fill="none"
						stroke="var(--ds-link-700, currentColor)"
						stroke-width="4"
					/>
				{/if}
				{#if !swatch && label !== '·'}
					<text
						x={w / 2}
						y={h / 2}
						dy=".35em"
						font-size={Math.min(30, (w - 15) / (0.65 * label.length))}
						text-anchor="middle"
						font-weight="600"
						fill="currentColor">{label}</text
					>
				{/if}
			</g>
		{/each}
	{/each}
	<circle
		cx={move(x(start), x(end)) + w / 2}
		cy={move(y(start), y(end)) + h - 5}
		r={8 + 2 * Math.sin(time * 4)}
		fill="var(--ds-university-accent-deep,currentColor)"
		stroke="var(--study-bg)"
		stroke-width="2"
	/>
</svg>
