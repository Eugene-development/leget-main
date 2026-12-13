<script lang="ts">
	import type { stories } from './illustrations';
	let { story, time }: { story: (typeof stories)[string]; time: number } = $props();
	function progress(start: number) {
		const p = Math.min(1, Math.max(0, (time - start) / 3.5));
		return p * p * (3 - 2 * p);
	}
	const shapes = $derived(story.draw(progress(6), progress(12)));
</script>

<svg viewBox="0 0 600 300" role="img" aria-label={story.title}>
	{#each shapes as s, i (i)}
		<g transform="rotate({s.angle} {s.x + s.w / 2} {s.y + s.h / 2})">
			{#if s.paint !== 'none' && s.w > 0 && s.h > 0}
				<rect class={s.paint} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.radius} />
			{/if}
			{#if s.label}
				<text
					x={s.x + s.w / 2}
					y={s.y + s.h / 2}
					dy=".35em"
					text-anchor="middle"
					class:inverse={['blue', 'warm', 'ink', 'error'].includes(s.paint)}>{s.label}</text
				>
			{/if}
		</g>
	{/each}
</svg>

<style>
	.paper,
	.light {
		fill: var(--study-bg);
		stroke: var(--study-text);
		stroke-width: 2;
	}
	.light {
		fill: color-mix(in srgb, var(--ds-link-700) 14%, var(--study-bg));
	}
	.blue {
		fill: var(--ds-link-700, var(--study-button));
	}
	.warm {
		fill: var(--ds-university-accent-deep, var(--study-muted));
	}
	.ink {
		fill: var(--study-text);
	}
	.error {
		fill: var(--study-danger);
	}
	text {
		font-size: 23px;
		font-weight: 600;
		fill: var(--study-text);
	}
	.inverse {
		fill: var(--study-on-button);
	}
</style>
