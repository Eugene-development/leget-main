<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	// Артикул: 2.1.3.1 — см. docs/architecture/component-articles-map.md
	import type { AdvantagesLayout } from '../layout';
	let { advantageCount, statCount, intro, advantage, stat }: AdvantagesLayout = $props();
</script>

<section class="relative overflow-hidden py-12 sm:py-16 lg:py-section">
	<!-- Subtle Background Pattern -->
	<div
		class="absolute inset-0 opacity-[0.03]"
		style="background-image: url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%232c2c2c\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E');"
	></div>

	<div class="relative p2-container mx-auto">
		<div class="grid gap-10 lg:grid-cols-2 lg:gap-20">
			<!-- Left: Header + Stats -->
			<div class="min-w-0 opacity-0 transition-all duration-700" use:reveal={'animate-fade-up'}>
				{@render intro()}

				<!-- Stats -->
				<div class="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:mt-12 sm:gap-8">
					{#each { length: statCount } as _, i}
						<div
							class="min-w-0 opacity-0"
							use:reveal={'animate-fade-up'}
							style="animation-delay: {0.3 + i * 0.1}s"
						>
							{@render stat(i)}
						</div>
					{/each}
				</div>
			</div>

			<!-- Right: Advantages List -->
			<div class="flex min-w-0 flex-col gap-0">
				{#each { length: advantageCount } as _, i}
					<div
						class="group flex gap-4 rounded-sm border-b border-border-light py-5 opacity-0 transition-colors duration-300 first:border-t hover:bg-surface-warm/50 sm:gap-6 sm:py-8 lg:px-6 xl:px-1"
						use:reveal={'animate-slide-right'}
						style="animation-delay: {0.2 + i * 0.15}s"
					>
						{@render advantage(i)}
					</div>
				{/each}
			</div>
		</div>
	</div>
</section>
