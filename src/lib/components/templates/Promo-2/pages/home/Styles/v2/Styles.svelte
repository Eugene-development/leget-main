<script lang="ts">
	// Артикул: 2.1.2.2 — см. docs/architecture/component-articles-map.md
	import type { Snippet } from 'svelte';
	let {
		count,
		href,
		photo,
		title,
		description
	}: {
		count: number;
		href: string;
		photo: Snippet<[number]>;
		title: Snippet<[number]>;
		description: Snippet<[number]>;
	} = $props();
</script>

<div class="collection grid gap-6 lg:gap-8" class:pair={count === 2}>
	{#each { length: count } as _, i}
		<a {href} class="piece group grid min-w-0 overflow-hidden rounded-lg" class:feature={i === 0}>
			<div class="relative aspect-[4/3] w-full self-start overflow-hidden">
				<div class="absolute inset-0">{@render photo(i)}</div>
				<span
					class="pointer-events-none absolute right-4 bottom-4 grid size-10 place-items-center rounded-full bg-surface-card shadow-card"
				>
					<svg
						aria-hidden="true"
						class="h-5 w-8"
						viewBox="0 0 32 20"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
					>
						<path
							class="origin-center group-hover:scale-x-150 group-focus-visible:scale-x-150 motion-safe:transition-transform"
							d="M8 10h16"
						/>
						<path
							class="group-hover:translate-x-[4px] group-focus-visible:translate-x-[4px] motion-safe:transition-transform"
							d="M18 4l6 6-6 6"
						/>
					</svg>
				</span>
			</div>
			<div class="copy flex min-w-0 flex-col justify-center gap-3 p-5 sm:p-7">
				<h3 class="text-subsection-title wrap-anywhere" style="font-family: var(--font-heading)">
					{@render title(i)}
				</h3>
				<p class="text-prose wrap-anywhere">{@render description(i)}</p>
			</div>
		</a>
	{/each}
</div>

<style>
	.piece {
		background: var(--ds-color-surface-card);
		color: var(--ds-contrast-card-copy);
		grid-template-rows: auto 1fr;
	}
	.piece:focus-visible {
		outline: 2px solid var(--ds-c-accent-text);
		outline-offset: 4px;
	}
	.copy {
		container-type: inline-size;
	}
	.copy h3 {
		font-size: min(14cqi, calc(var(--ds-font-subsection-title-size) * 1.15));
	}
	@media (min-width: 40rem) {
		.piece:not(.feature) {
			align-self: start;
			grid-template-columns: 52% minmax(0, 1fr);
			grid-template-rows: auto;
		}
		.piece:not(.feature) .copy {
			padding: 1rem;
			gap: 0.5rem;
		}
		.piece:not(.feature) .copy p {
			font-size: clamp(0.9375rem, 6cqi, var(--ds-font-prose-size));
			line-height: 1.4;
		}
	}
	@media (min-width: 64rem) {
		.collection {
			grid-template-columns: 0.8fr 1.2fr;
		}
		.feature:nth-last-child(n + 3) {
			grid-row: span 2;
		}
		.feature:only-child,
		.piece:last-child:nth-child(even):nth-child(n + 4) {
			grid-column: 1/-1;
		}
		.pair .piece {
			grid-template-columns: 1fr;
			grid-template-rows: auto 1fr;
		}
	}
</style>
