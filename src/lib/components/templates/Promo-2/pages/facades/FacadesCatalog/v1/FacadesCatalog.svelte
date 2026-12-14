<script lang="ts">
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	// Артикул: 2.5.2.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
	import { resolveFacades } from '../data';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	let visible = $state(false);
	let sectionEl: HTMLElement;
	let itemVisibility = $state<Record<string, boolean>>({});

	const facades = $derived(resolveFacades(data));

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) {
						const id = (entry.target as HTMLElement).dataset.facadeId;
						if (id) itemVisibility = { ...itemVisibility, [id]: true };
					}
				});
			},
			{ threshold: 0.15 }
		);

		document.querySelectorAll('[data-facade-id]').forEach((el) => observer.observe(el));
		return () => observer.disconnect();
	});
</script>

<section class="relative bg-surface py-14 sm:py-20 lg:py-section" id="facades-catalog" bind:this={sectionEl}>
	<div class="p2-container mx-auto">
		<div class="mb-10 opacity-0 lg:mb-24" class:animate-fade-up={true}>
			<h2 class="text-section-title text-primary" style="font-family: var(--font-heading);">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="FacadesCatalog"
					path={['copy', 'body1']}
					fallback={'Коллекция'}
					label="Коллекция"
				/>
				<span class="text-secondary"
					><ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="FacadesCatalog"
						path={['copy', 'body2']}
						fallback={'фасадов'}
						label="фасадов"
					/></span
				>
			</h2>
		</div>

		<div class="flex flex-col gap-12 md:gap-16 lg:gap-32">
			{#each facades as facade, index}
				<div class="grid items-center gap-6 sm:gap-8 lg:grid-cols-2 lg:gap-20" data-facade-id={facade.id}>
					<!-- Image Side -->
					<div
						class="relative aspect-[16/9] overflow-hidden opacity-0 shadow-elevated lg:aspect-[4/3] {index % 2 !== 0
							? 'lg:order-last'
							: ''}"
						class:animate-fade-up={itemVisibility[facade.id]}
						style="animation-delay: 0.2s"
					>
						<ImageFallback
							imagePath={['facades', index, 'image']}
							imageDefaults={{ facades }}
							loading="lazy"
							src={facade.image || undefined}
							alt={facade.title}
							class="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
						/>
						<div
							class="absolute inset-0 bg-gradient-to-t from-primary/50 to-transparent lg:hidden"
						></div>
					</div>

					<!-- Content Side -->
					<div
						class="flex flex-col opacity-0"
						class:animate-fade-up={itemVisibility[facade.id]}
						style="animation-delay: 0.4s"
					>
						<h3 class="text-subsection-title text-primary" style="font-family: var(--font-heading);">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="FacadesCatalog"
								path={['facades', facades.indexOf(facade), 'title']}
								fallback={facade.title}
								label="Заголовок"
								defaults={{ facades }}
							/>
						</h3>
						<p class="mt-6 text-prose text-secondary">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="FacadesCatalog"
								path={['facades', facades.indexOf(facade), 'description']}
								fallback={facade.description}
								label="Описание"
								defaults={{ facades }}
								multiline
							/>
						</p>

						<!-- Specifications Table -->
						<div class="mt-8 border-t border-border-light pt-6 sm:mt-10">
							<dl class="flex flex-col gap-4">
								<div class="flex flex-col gap-1 border-b border-border-light/50 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
									<dt class="shrink-0 text-xs tracking-wider text-muted uppercase">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['copy', 'baseLabel']}
											fallback={'Материал основы'}
											label="Материал основы"
										/>
									</dt>
									<dd class="text-left text-sm font-medium text-primary sm:text-right">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['facades', facades.indexOf(facade), 'details', 'base']}
											fallback={facade.details.base}
											label="Текст"
											defaults={{ facades }}
										/>
									</dd>
								</div>
								<div class="flex flex-col gap-1 border-b border-border-light/50 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
									<dt class="shrink-0 text-xs tracking-wider text-muted uppercase">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['copy', 'coatingLabel']}
											fallback={'Покрытие'}
											label="Покрытие"
										/>
									</dt>
									<dd class="text-left text-sm font-medium text-primary sm:text-right">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['facades', facades.indexOf(facade), 'details', 'coating']}
											fallback={facade.details.coating}
											label="Текст"
											defaults={{ facades }}
										/>
									</dd>
								</div>
								<div class="flex flex-col gap-1 border-b border-border-light/50 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
									<dt class="shrink-0 text-xs tracking-wider text-muted uppercase">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['copy', 'thicknessLabel']}
											fallback={'Толщина'}
											label="Толщина"
										/>
									</dt>
									<dd class="text-left text-sm font-medium text-primary sm:text-right">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['facades', facades.indexOf(facade), 'details', 'thickness']}
											fallback={facade.details.thickness}
											label="Текст"
											defaults={{ facades }}
										/>
									</dd>
								</div>
								<div class="flex flex-col gap-1 pb-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
									<dt class="mt-0.5 shrink-0 text-xs tracking-wider text-muted uppercase">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['copy', 'sizeLabel']}
											fallback={'Размеры'}
											label="Размеры"
										/>
										<span class="text-[10px] opacity-70"
											><ContentText
												bind:data
												{editContext}
												{isEditable}
												componentType="FacadesCatalog"
												path={['copy', 'sizeRangeLabel']}
												fallback={'(мин / макс)'}
												label="(мин / макс)"
											/></span
										>
									</dt>
									<dd class="text-left text-sm font-medium text-primary sm:text-right">
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['facades', facades.indexOf(facade), 'details', 'minSize']}
											fallback={facade.details.minSize}
											label="Текст"
											defaults={{ facades }}
										/>
										<span class="mx-1 text-xs text-muted">—</span>
										<ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="FacadesCatalog"
											path={['facades', facades.indexOf(facade), 'details', 'maxSize']}
											fallback={facade.details.maxSize}
											label="Текст"
											defaults={{ facades }}
										/>
									</dd>
								</div>
							</dl>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</div>
</section>
