<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	// Артикул: 2.1.3.2 — см. docs/architecture/component-articles-map.md
	import type { AdvantagesLayout } from '../layout';
	let { advantageCount, statCount, intro, advantage, stat }: AdvantagesLayout = $props();
</script>

<section class="bg-surface-warm py-12 sm:py-16 lg:py-section">
	<div class="p2-container mx-auto wrap-anywhere">
		<div class="grid gap-x-8 gap-y-7 sm:grid-cols-2 sm:gap-y-12 xl:grid-cols-4">
			<div class="min-w-0 self-center opacity-0" use:reveal={'animate-fade-up'}>
				{@render intro()}
			</div>
			{#each { length: advantageCount } as _, i}
				<div
					class="group flex min-w-0 flex-col gap-5 border-t border-border-light pt-5 opacity-0 sm:gap-9"
					use:reveal={'animate-fade-up'}
				>
					{@render advantage(i)}
				</div>
			{/each}
		</div>
		{#if statCount}
			<div
				class="mt-10 grid grid-cols-2 gap-x-5 gap-y-7 border-y border-border-light py-8 sm:mt-16 sm:grid-cols-3 xl:grid-cols-6"
			>
				{#each { length: statCount } as _, i}
					<div class="min-w-0 opacity-0" use:reveal={'animate-fade-up'}>
						{@render stat(i)}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>
