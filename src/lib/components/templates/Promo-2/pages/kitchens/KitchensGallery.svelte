<script lang="ts">
	import { reportZovGalleryPhotoOpen } from '$lib/yandex-direct/site-behavior';
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.9.2.1 — см. docs/architecture/component-articles-map.md
	import ProductCatalogModal from '../_shared/ProductCatalogModal.svelte';
	import GalleryPhotoDialog from '../_shared/GalleryPhotoDialog.svelte';
	import GallerySectionLinks from '../_shared/GallerySectionLinks.svelte';
	import GalleryScrollButton from '../_shared/GalleryScrollButton.svelte';
	import { scrollGallery } from '../_shared/gallery-scroll';
	import type { CatalogProduct } from '../_shared/product-catalog';
	import FavoriteButton from '../../favorites/FavoriteButton.svelte';
	import {
		favoriteVariant,
		readFavorites,
		sameFavorite,
		type FavoriteVariant
	} from '../../favorites/storage';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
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

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'KitchensGallery', updated);
		data = updated;
	}

	// Catalog rows supplied by RenderPage; an empty collection stays empty.
	const items = $derived(Array.isArray(data?.items) ? (data.items as CatalogProduct[]) : []);
	let managingProducts = $state(false);
	function productsChanged(next: CatalogProduct[]) {
		data = { ...data, items: next };
	}

	let selectedPhoto = $state<{ item: FavoriteVariant; image: string } | null>(null);

	function openPhoto(event: MouseEvent, project: CatalogProduct) {
		const image =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.parentElement?.querySelector('img')
				: null;
		if (!image?.currentSrc) return;
		selectedPhoto = { item: favoriteVariant('kitchen', project), image: image.currentSrc };
		const { item } = selectedPhoto;
		const saved = readFavorites().find((entry) => sameFavorite(entry, item));
		reportZovGalleryPhotoOpen(event, item.id, saved?.savedAt);
	}

	let visible = $state(false);
	let canScrollLeft = $state(false);
	let sectionEl: HTMLElement;
	let scrollContainer: HTMLElement;

	function scrollLeft() {
		scrollGallery(scrollContainer, -1);
	}

	function scrollRight() {
		scrollGallery(scrollContainer, 1);
	}

	onMount(() => {
		let inViewport = false;
		let pointerDown = false;
		let autoScrollTimer: ReturnType<typeof setTimeout>;

		function restartAutoScroll() {
			clearTimeout(autoScrollTimer);
			autoScrollTimer = setTimeout(() => {
				if (
					inViewport &&
					!document.hidden &&
					!pointerDown &&
					!isEditable &&
					!selectedPhoto &&
					!managingProducts
				) {
					const maxScroll = scrollContainer.scrollWidth - scrollContainer.clientWidth;
					if (maxScroll > 1) {
						if (scrollContainer.scrollLeft >= maxScroll - 1) {
							scrollContainer.scrollTo({ left: 0, behavior: 'smooth' });
						} else {
							scrollRight();
						}
					}
				}
				restartAutoScroll();
			}, 4000);
		}

		function pauseForPointer() {
			pointerDown = true;
			clearTimeout(autoScrollTimer);
		}

		function resumeAfterPointer() {
			if (!pointerDown) return;
			pointerDown = false;
			restartAutoScroll();
		}

		scrollContainer.addEventListener('scroll', restartAutoScroll, { passive: true });
		sectionEl.addEventListener('wheel', restartAutoScroll, { passive: true });
		sectionEl.addEventListener('keydown', restartAutoScroll);
		sectionEl.addEventListener('click', restartAutoScroll);
		sectionEl.addEventListener('pointerdown', pauseForPointer, { passive: true });
		window.addEventListener('pointerup', resumeAfterPointer);
		window.addEventListener('pointercancel', resumeAfterPointer);
		document.addEventListener('visibilitychange', restartAutoScroll);
		restartAutoScroll();

		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					inViewport = entry.isIntersecting;
					if (entry.isIntersecting) visible = true;
					restartAutoScroll();
				});
			},
			{ threshold: 0.1 }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => {
			observer.disconnect();
			clearTimeout(autoScrollTimer);
			scrollContainer.removeEventListener('scroll', restartAutoScroll);
			sectionEl.removeEventListener('wheel', restartAutoScroll);
			sectionEl.removeEventListener('keydown', restartAutoScroll);
			sectionEl.removeEventListener('click', restartAutoScroll);
			sectionEl.removeEventListener('pointerdown', pauseForPointer);
			window.removeEventListener('pointerup', resumeAfterPointer);
			window.removeEventListener('pointercancel', resumeAfterPointer);
			document.removeEventListener('visibilitychange', restartAutoScroll);
		};
	});
</script>

<section
	data-zov-gallery
	bind:this={sectionEl}
	class="bg-surface-warm py-14 sm:py-20 lg:py-section"
>
	<div class="p2-container mx-auto">
		<div class="mb-10 text-center">
			<div class="opacity-0 transition-all duration-700" use:reveal={'animate-fade-up'}>
				<EditableField
					fieldKey="KitchensGallery.label"
					label="Лейбл"
					value={editableText(data?.label, 'Галерея')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<div class="mb-4 text-sm font-medium tracking-[0.2em] text-accent uppercase">
							<RichText value={displayValue} />
						</div>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="KitchensGallery.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Наши гарнитуры')}
					{isEditable}
					onSave={(v) => saveField('heading', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="mb-6 text-section-title text-primary uppercase"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="KitchensGallery.description"
					label="Описание"
					value={String(
						data?.description === undefined
							? 'Ознакомьтесь с вариантами решений для вашей кухни.'
							: (data.description ?? '')
					)}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mx-auto max-w-2xl text-prose font-light text-secondary">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>
			</div>
		</div>

		{#if isEditable && editContext?.licenseId}
			<div class="mb-6 flex justify-end">
				<button
					type="button"
					onclick={() => (managingProducts = true)}
					data-goal-ignore="Управление товарами владельцем сайта"
					class="min-h-11 rounded-lg border border-border-light bg-surface-warm px-5 py-2 text-sm text-primary transition-colors hover:bg-primary hover:text-on-dark focus-visible:outline-2 focus-visible:outline-accent"
				>
					Управлять кухнями
				</button>
			</div>
		{/if}
		{#if items.length === 0}
			<p class="py-12 text-center text-secondary">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="KitchensGallery"
					path={['copy', 'body1']}
					fallback={'Кухонь пока нет.'}
					label="Кухонь пока нет."
					multiline
				/>{isEditable ? ' Добавьте товары через «Управлять кухнями».' : ''}
			</p>
		{/if}
		{#if items.length > 1}
			<div
				data-zov-gallery-controls
				class="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:gap-4 {items.length <= 3
					? 'lg:hidden'
					: ''}"
			>
				{#if canScrollLeft}
					<GalleryScrollButton direction="left" {isEditable} onclick={scrollLeft}>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="KitchensGallery"
							path={['copy', 'scrollLeftText']}
							fallback={'Листайте влево'}
							label="Листайте влево"
						/>
					</GalleryScrollButton>
				{/if}
				<GalleryScrollButton direction="right" {isEditable} onclick={scrollRight}>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="KitchensGallery"
						path={['copy', 'scrollRightText']}
						fallback={'Листайте вправо'}
						label="Листайте вправо"
					/>
				</GalleryScrollButton>
			</div>
		{/if}

		<div class="relative">
			<div
				data-zov-gallery-rail
				bind:this={scrollContainer}
				onscroll={() => (canScrollLeft = scrollContainer.scrollLeft > 1)}
				class="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-4 overflow-x-auto scroll-smooth px-4 pb-6 sm:-mx-6 sm:scroll-pl-6 sm:gap-6 sm:px-6 md:pb-12 lg:mx-0 lg:scroll-pl-0 lg:gap-8 lg:px-0"
			>
				{#each items as project, i (project.id)}
					<div
						class="group relative flex min-w-[82vw] snap-start snap-always flex-col overflow-hidden rounded-2xl bg-white opacity-0 shadow-soft transition-all duration-500 hover:-translate-y-2 hover:shadow-elevated sm:min-w-[75vw] md:min-w-[45vw] lg:block lg:aspect-[4/3] lg:w-[calc((100%-64px)/3)] lg:min-w-[calc((100%-64px)/3)] lg:snap-normal"
						use:reveal={'animate-fade-up'}
						style="animation-delay: {0.1 + i * 0.05}s"
					>
						<div class="relative aspect-[4/3] w-full shrink-0 overflow-hidden lg:h-full">
							<ImageFallback
								imageRole="preview"
								loading="lazy"
								src={project.image}
								alt={project.title}
								class="peer h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
							/>
							<div class="absolute top-3 right-3 z-20 sm:top-4 sm:right-4">
								<FavoriteButton item={favoriteVariant('kitchen', project)} />
							</div>
							{#if !isEditable}
								<button
									type="button"
									onclick={(event) => openPhoto(event, project)}
									data-goal-ignore="Просмотр фотографии кухни без формы"
									aria-label={`Открыть фото: ${project.title}`}
									class="absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent lg:rounded-2xl"
								></button>
							{/if}
							<div
								class="pointer-events-none absolute inset-0 bg-primary/0 transition-colors duration-500 peer-[:not([data-image-reveal])]:group-hover:bg-primary/5"
							></div>
						</div>
						<div
							class="flex-1 bg-white p-4 sm:p-5 lg:absolute lg:right-0 lg:bottom-0 lg:left-0 lg:z-20 lg:translate-y-full lg:bg-white/90 lg:p-6 lg:backdrop-blur-md lg:transition-transform lg:duration-500 lg:group-hover:translate-y-0 lg:group-hover:delay-[2s]"
						>
							<h3
								class="mb-1.5 text-card-title text-primary lg:mb-2"
								style="font-family: var(--font-heading);"
							>
								{project.title}
							</h3>
							<p class="text-sm text-secondary">{project.description}</p>
						</div>
					</div>
				{/each}
			</div>
		</div>
		<GallerySectionLinks
			bind:data
			{editContext}
			{isEditable}
			componentType="KitchensGallery"
			labels={{
				facades: 'Фасадные материалы',
				furniture: 'Фурнитура и аксессуары',
				equipment: 'Комплектация мебели'
			}}
		/>
	</div>
</section>

{#if managingProducts && isEditable && editContext?.licenseId}
	<ProductCatalogModal
		licenseId={editContext.licenseId}
		kind="kitchen"
		onclose={() => (managingProducts = false)}
		onchanged={productsChanged}
	/>
{/if}

{#if selectedPhoto}
	<GalleryPhotoDialog {...selectedPhoto} onclose={() => (selectedPhoto = null)} />
{/if}
