<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		scenes,
		duration,
		children
	}: {
		scenes: ReadonlyArray<readonly [number, string, string]>;
		duration: number;
		children: Snippet<[number]>;
	} = $props();
	function clock(value: number) {
		return Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0');
	}
	let time = $state(0);
	let playing = $state(false);
	$effect(() => {
		if (time >= duration) {
			time = duration;
			playing = false;
		}
	});
	const scene = $derived(scenes.findLast(([start]) => time >= start) ?? scenes[0]);

	function toggle() {
		if (time >= duration) time = 0;
		playing = !playing;
	}

	$effect(() => {
		if (!playing) return;
		let last = performance.now();
		let frame = requestAnimationFrame(tick);
		function tick(now: number) {
			time = Math.min(duration, time + Math.max(0, now - last) / 1000);
			last = now;
			if (time >= duration) playing = false;
			else frame = requestAnimationFrame(tick);
		}
		return () => cancelAnimationFrame(frame);
	});
</script>

<figure>
	{@render children(time)}
	<div class="caption">
		<strong>{scene[1]}</strong>
		{scene[2]}
	</div>
	<div class="controls">
		<button type="button" onclick={toggle} data-goal-ignore="Управление анимацией урока">
			{playing ? 'Пауза' : time >= duration ? 'Повторить' : time ? 'Продолжить' : 'Смотреть'}
		</button>
		<input
			type="range"
			min="0"
			max={duration}
			step="0.1"
			bind:value={time}
			aria-label="Позиция в анимации"
			aria-valuetext="{Math.floor(time)} из {duration} секунд"
		/>
		<span>{clock(time)} / {clock(duration)}</span>
	</div>
</figure>

<style>
	figure {
		margin: 1.5rem 0;
		border: 1px solid var(--study-line);
		border-radius: 18px;
		overflow: hidden;
	}
	figure > :global(svg) {
		display: block;
		width: 100%;
		background: var(--study-soft);
	}
	.caption {
		padding: 1rem 5% 0;
		line-height: 1.5;
		overflow-wrap: anywhere;
		min-height: calc(1rem + 4.5em);
	}
	strong {
		display: block;
	}
	.controls {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		padding: 1rem 5%;
		font-size: 13px;
		font-weight: 600;
	}
	button {
		background: var(--study-button);
		color: var(--study-on-button);
		border-radius: 24px;
		cursor: pointer;
		min-height: 44px;
		width: 8em;
	}
	input {
		flex: 1;
		min-width: 0;
		accent-color: var(--study-button);
		cursor: pointer;
		height: 44px;
	}
	span {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	@media (max-width: 540px) {
		.caption {
			min-height: calc(1rem + 6em);
		}
		.controls {
			gap: 6px;
		}
	}
</style>
