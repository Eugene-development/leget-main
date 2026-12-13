<script lang="ts">
	import ImageFallback from '$lib/components/ImageFallback.svelte';

	let { src, isEditable }: { src: string; isEditable: boolean } = $props();
	let brightness = $state(85);
</script>

<div class="scene eq-photo">
	<div class="frame" style:--shade={(100 - brightness) * 0.008}>
		<ImageFallback
			imagePath={['image']}
			{src}
			alt="Освещение кухни"
			class="block h-full w-full object-cover"
			loading="lazy"
		/>
	</div>
	{#if !isEditable}
		<div class="dimmer">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M20 15.4A9 9 0 0 1 8.6 4 9 9 0 1 0 20 15.4Z" />
			</svg>
			<input
				type="range"
				min="0"
				max="100"
				bind:value={brightness}
				aria-label="Яркость фотографии кухни"
				aria-valuetext={`${brightness}%`}
				style:--level={`${brightness}%`}
			/>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<circle cx="12" cy="12" r="4" />
				<path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
			</svg>
		</div>
	{/if}
</div>

<style>
	.scene {
		position: relative;
		aspect-ratio: 1.3;
	}
	.frame,
	.frame::after {
		position: absolute;
		inset: 0;
	}
	.frame::after {
		content: '';
		background: var(--ds-scrim);
		opacity: var(--shade);
		pointer-events: none;
	}
	.dimmer {
		position: absolute;
		inset: auto 0 clamp(1rem, 3vw, 2.75rem);
		margin-inline: auto;
		width: min(80%, 19rem);
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.2rem 1.15rem;
		color: var(--ds-on-dark);
		background: color-mix(in srgb, var(--ds-scrim) 78%, transparent);
		border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
		border-radius: 2rem;
	}
	svg {
		width: 1.35rem;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-width: 1.45;
	}
	input {
		width: 100%;
		min-width: 0;
		height: 2.75rem;
		appearance: none;
		cursor: pointer;
		color: inherit;
		background: linear-gradient(
				to right,
				currentColor var(--level),
				color-mix(in srgb, currentColor 32%, transparent) var(--level)
			)
			center / 100% 2px no-repeat;
	}
	input:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: currentColor;
	}
	input::-moz-range-thumb {
		width: 1rem;
		height: 1rem;
		border: 0;
		border-radius: 50%;
		background: currentColor;
	}
	@media (min-width: 60rem) {
		.scene {
			grid-column: 2;
			grid-row: 1 / 3;
			aspect-ratio: auto;
			min-height: clamp(30rem, 44vw, 45rem);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.eq-in) .frame::after {
			animation: illuminate 1.6s var(--eq-ease) backwards;
		}
		@keyframes illuminate {
			from {
				opacity: 0.65;
			}
		}
	}
</style>
