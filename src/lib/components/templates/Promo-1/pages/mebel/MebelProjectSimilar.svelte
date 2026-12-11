<script lang="ts">
	// Артикул: 1.18.4.1 — см. docs/architecture/component-articles-map.md
	import { useImageEditing } from '$lib/utils/image-editing.svelte';
	const imageEditing = useImageEditing();
	import ImageFallback from '$lib/components/ImageFallback.svelte';

	let {
		data = {}
	}: {
		data: any;
	} = $props();

	const projects = $derived(data.projects || []);
	const categorySlug = $derived(data.categorySlug || '');
</script>

<div class="mebel-container mt-16 mb-16">
	<h2 class="mb-8 text-section-title text-balance text-ink-900">Другие проекты категории</h2>

	<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
		{#each projects as project}
			<a
				data-catalog-link="project" data-project-id={project.id} href="/mebel/{categorySlug}/{project.slug}"
				class="group relative overflow-hidden rounded-2xl bg-surface-raised shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
			>
				<div class="relative aspect-4/3 overflow-hidden">
					{#if project.images?.length > 0 || imageEditing?.editable || imageEditing?.read(['projectImages', String(project.id), '0'], '')}
						<ImageFallback
							imagePath={['projectImages', String(project.id), '0']}
							loading="lazy"
							src={project.images?.[0]?.url ?? ''}
							alt={project.value}
							class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
						/>
					{:else}
						<div class="flex h-full w-full items-center justify-center bg-ink-50">
							<svg
								class="h-10 w-10 text-ink-200"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="1"
									d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
								/>
							</svg>
						</div>
					{/if}

					<!-- Метки -->
					<div class="absolute inset-x-3 top-3 flex flex-wrap gap-1.5">
						{#if project.is_new}
							<span
								class="p1-note rounded-full bg-cat-2-500 px-2.5 py-1 font-bold text-on-accent shadow-md"
								>Новинка</span
							>
						{/if}
						{#if project.old_price && project.price && project.old_price > project.price}
							<span
								class="p1-note rounded-full bg-brand-500 px-2.5 py-1 font-bold text-on-accent shadow-md"
							>
								-{Math.round((1 - project.price / project.old_price) * 100)}%
							</span>
						{/if}
					</div>
				</div>

				<div class="p1-card-copy flex items-start justify-between gap-4 p-5">
					<h3
						class="p1-title-sub min-w-0 text-ink-900 transition-colors group-hover:text-link-600 text-card-title"
					>
						{project.value}
					</h3>
					<svg
						class="mt-0.5 h-5 w-5 shrink-0 text-ink-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-link-500"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
						/>
					</svg>
				</div>
			</a>
		{/each}
	</div>
</div>

<style>
	.mebel-container {
		max-width: 1536px;
		margin-left: auto;
		margin-right: auto;
		padding-left: 1rem;
		padding-right: 1rem;
	}

	@media (min-width: 1024px) {
		.mebel-container {
			padding-left: 360px;
		}
	}
</style>
