<script lang="ts">
	// Артикул: 2.1.2.1 — см. docs/architecture/component-articles-map.md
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

<!-- Styles Grid -->
<div class="grid gap-6 md:grid-cols-3">
	{#each { length: count } as _, i}
		<a
			{href}
			class="styles-card group relative min-w-0 overflow-hidden shadow-card transition-all duration-500 hover:-translate-y-1 hover:shadow-elevated"
			style="animation-delay: {0.2 + i * 0.15}s"
		>
			<!-- Image -->
			<div class="relative aspect-[4/3] overflow-hidden">
				{@render photo(i)}
				<div
					class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
				></div>
			</div>

			<!-- Content -->
			<div class="p-5 sm:p-6 lg:p-8">
				<h3 class="text-subsection-title wrap-break-word" style="font-family: var(--font-heading);">
					{@render title(i)}
				</h3>
				<p class="mt-2 text-prose wrap-break-word">
					{@render description(i)}
				</p>
			</div>
		</a>
	{/each}
</div>

<style>
	.styles-card {
		border: 0;
		background: var(--ds-color-surface-card);
		color: var(--ds-contrast-card-copy);
	}

	.styles-card:hover,
	.styles-card:focus-visible {
		background: var(--ds-color-primary);
		color: var(--ds-contrast-primary-copy);
	}

	.styles-card:focus-visible {
		outline: 2px solid var(--ds-c-accent-text);
		outline-offset: 3px;
	}
</style>
