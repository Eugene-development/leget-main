<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { blockTheme } from '$lib/utils/block-theme';
	import ServiceHeroBackdrop from './ServiceHeroBackdrop.svelte';
	import Content from './ServiceHeroContent.svelte';
	import { serviceHeroes, type HeroType } from './serviceHeroes';
	let {
		componentType,
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: PageComponentProps & { componentType: HeroType } = $props();
</script>

<section
	class="p1-surface studio relative isolate overflow-hidden"
	data-p1-theme={blockTheme(data, 'dark')}
>
	<ServiceHeroBackdrop {componentType} />
	<div class="spread mx-auto grid min-h-hero-fold max-w-[90rem] items-center">
		<div class="copy min-w-0">
			<Content {componentType} showBadge={false} bind:data {editContext} {isEditable} />
		</div>
		<div class="board relative">
			<div class="photo absolute inset-0 overflow-hidden rounded-3xl">
				<ImageFallback
					imagePath={['hero_image']}
					src={String(
						data.hero_image ??
							`https://storage.yandexcloud.net/leget-main/templates/promo-1/${serviceHeroes[componentType].image}`
					)}
					alt=""
					fetchpriority="high"
					class="h-full w-full object-cover object-[72%_center]"
				/>
			</div>
		</div>
	</div>
</section>

<style>
	.studio {
		container-type: inline-size;
	}
	.spread {
		padding: clamp(1.25rem, 5dvh, 4rem) min(5cqw, 5rem);
		gap: 6%;
		grid-template-columns: 44fr 50fr;
	}
	.copy {
		container-type: inline-size;
		overflow-wrap: anywhere;
	}
	.copy :global(h1) {
		font-size: min(var(--text-page-title), 12.8cqw);
		letter-spacing: -0.045em;
	}
	.copy :global(h1 > :last-child) {
		display: block;
		font-style: italic;
		font-weight: 400;
	}
	.copy :global(form) {
		margin-top: 1.75rem;
	}
	.copy :global(button[type='submit']) {
		border-radius: 999px;
	}
	.copy :global(button[type='submit'])::after {
		content: '↗' / '';
		display: inline-grid;
		place-items: center;
		width: 1.65em;
		height: 1.65em;
		margin-left: 0.85em;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 18%, transparent);
	}
	.board {
		align-self: stretch;
		isolation: isolate;
	}
	.board::before {
		content: '';
		position: absolute;
		inset: -0.6rem;
		border: 1px solid color-mix(in srgb, var(--color-ink-400) 32%, transparent);
		border-radius: calc(var(--radius-3xl) + 0.6rem);
	}
	@container (max-width: 59rem) {
		.spread {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(6rem, 1fr) auto;
			gap: 1.25rem;
			max-width: 42rem;
			padding: 1.25rem max(1.25rem, 5cqw);
		}
		.board {
			grid-row: 1;
			margin-inline: 0.5rem;
		}
		.copy :global(.mt-6),
		.copy :global(form) {
			margin-top: 1rem;
		}
		.copy :global(input),
		.copy :global(button[type='submit']) {
			padding-block: 0.75rem;
		}
		.photo :global(img) {
			object-position: 70% 36%;
		}
		.copy :global(.text-prose) {
			font-size: var(--text-base);
			line-height: 1.55;
		}
	}
	@container (max-width: 26rem) {
		.copy :global(button[type='submit'])::after {
			display: none;
		}
	}
	@media (max-height: 760px) {
		.copy :global(.text-prose) {
			font-size: var(--text-base);
			line-height: 1.45;
		}
		.copy :global(.mt-6),
		.copy :global(form) {
			margin-top: 0.75rem;
		}
		.spread {
			padding-block: 1rem;
		}
		@container (max-width: 40rem) {
			.spread {
				grid-template-rows: auto;
			}
			.board {
				display: none;
			}
		}
	}
	@media (max-height: 620px), (max-width: 23rem) {
		.copy :global(h1) {
			font-size: min(var(--text-page-title), 11cqw);
			line-height: 1.04;
		}
	}
	@media (max-height: 620px) {
		.copy :global(.text-prose) {
			font-size: var(--text-sm);
		}
		.copy :global(input),
		.copy :global(button[type='submit']) {
			padding-block: 0.625rem;
		}
		.copy :global(.p1-note) {
			margin-top: 0.5rem;
		}
		.spread {
			padding-block: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.photo :global(img),
		.copy :global(button[type='submit'])::after {
			transition: transform 0.85s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.board:hover .photo :global(img) {
			transform: scale(1.045);
		}
		.copy :global(button[type='submit']:hover)::after {
			transform: rotate(45deg);
		}
	}
</style>
