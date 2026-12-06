<script lang="ts">
	// Артикул: 1.1.6.5 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import { serviceOrderStore } from '$lib/stores/serviceOrder.svelte';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { editableText } from '$lib/utils/editable-text';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import {
		INCENTIVES_DEFAULT_GALLERY,
		INCENTIVES_DEFAULT_TEXT,
		INCENTIVES_DEFAULT_TITLE,
		resolveIncentivesGallery,
		type IncentiveGalleryItem
	} from '../data';
	import '../../../../theme.css';

	const photoDirectory =
		'https://storage.yandexcloud.net/leget-main/templates/promo-1/incentives/v4';
	const photos = [
		{
			file: 'price-estimate.webp',
			alt: 'Образцы отделки, калькулятор и чертёж мебели на рабочем столе'
		},
		{
			file: 'timeline-installation.webp',
			alt: 'Монтажник устанавливает фасад выдвижного ящика'
		},
		{
			file: 'quality-joinery.webp',
			alt: 'Крупный план точного стыка дубовой столешницы и мебельных фасадов'
		},
		{
			file: 'service-consultation.webp',
			alt: 'Дизайнер обсуждает с клиентом эскиз кухни и образцы отделки'
		}
	];

	const stockPhotos = new Map(
		INCENTIVES_DEFAULT_GALLERY.map(({ src, alt }, index) => [
			src,
			{ ...photos[index], stockAlt: alt }
		])
	);
	const srcAliases = new Map(
		Array.from(stockPhotos, ([src, { file }]) => [src, `${photoDirectory}/${file}`])
	);

	const STAGGER_DELAYS = [
		'var(--ds-motion-stagger-1)',
		'var(--ds-motion-stagger-2)',
		'var(--ds-motion-stagger-3)',
		'var(--ds-motion-stagger-4)'
	];

	type PlateVariant =
		| 'split-media-start'
		| 'stack-media-top'
		| 'stack-copy-top'
		| 'split-media-end';
	const PLATE_VARIANTS: readonly PlateVariant[] = [
		'split-media-start',
		'stack-media-top',
		'stack-copy-top',
		'split-media-end'
	];

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	const isLight = $derived(isLightBlock(data, 'light'));
	const gallery = $derived(resolveIncentivesGallery(data?.gallery));

	let gridEl = $state<HTMLDivElement | null>(null);
	let revealArmed = $state(false);
	let revealVisible = $state(false);

	onMount(() => {
		if (
			isEditable ||
			!gridEl ||
			!('IntersectionObserver' in window) ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			return;
		}

		// Если блок уже в видимой области при загрузке, не прячем контент повторно.
		const rect = gridEl.getBoundingClientRect();
		if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
			return;
		}

		revealArmed = true;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry?.isIntersecting) return;
				revealVisible = true;
				observer.disconnect();
			},
			{ threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
		);

		observer.observe(gridEl);
		return () => observer.disconnect();
	});

	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Incentives', updated);
		data = updated;
	}

	function saveGalleryItem(index: number, field: 'label' | 'description', value: string) {
		return saveField(
			'gallery',
			gallery.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item))
		);
	}
</script>

{#snippet mediaFrame(item: IncentiveGalleryItem, index: number)}
	{@const stockPhoto = stockPhotos.get(item.src)}
	<div class="bento-media p1-body">
		<ImageFallback
			imagePath={['gallery', index, 'src']}
			imageDefaults={{ gallery }}
			src={item.src}
			{srcAliases}
			alt={stockPhoto?.stockAlt === item.alt ? stockPhoto.alt : item.alt}
			loading="lazy"
			decoding="async"
			class="absolute inset-0 h-full w-full object-cover"
		/>
	</div>
{/snippet}

{#snippet copyChamber(item: IncentiveGalleryItem, index: number)}
	<div class="bento-copy p1-card-copy">
		<div class="bento-heading-group">
			<span class="bento-rule" aria-hidden="true"></span>
			<EditableField
				fieldKey={`Incentives.gallery.${index}.label`}
				label={`Название выгоды ${index + 1}`}
				value={item.label}
				{isEditable}
				onSave={(value) => saveGalleryItem(index, 'label', value)}
				class="block"
			>
				{#snippet children(value)}
					<h3 class="bento-card-title p1-title text-subsection-title text-balance">
						<RichText {value} />
					</h3>
				{/snippet}
			</EditableField>
		</div>

		<EditableField
			fieldKey={`Incentives.gallery.${index}.description`}
			label={`Описание выгоды ${index + 1}`}
			value={item.description}
			{isEditable}
			multiline
			onSave={(value) => saveGalleryItem(index, 'description', value)}
			class="block"
		>
			{#snippet children(value)}
				{#if value.trim() || isEditable}
					<div class="bento-card-desc p1-body">
						<RichText {value} />
					</div>
				{/if}
			{/snippet}
		</EditableField>
	</div>
{/snippet}

<section
	class="incentives-bento p1-surface-paper py-section-sm sm:py-section"
	data-p1-theme={isLight ? 'light' : 'dark'}
>
	<div class="mx-auto max-w-7xl px-6 lg:px-8">
		<header class="bento-head">
			<div class="bento-intro">
				<EditableField
					fieldKey="Incentives.title"
					label="Заголовок"
					value={editableText(data?.title, INCENTIVES_DEFAULT_TITLE)}
					{isEditable}
					onSave={(value) => saveField('title', value)}
					class="block"
				>
					{#snippet children(value)}
						<h2 class="bento-title p1-title text-section-title text-balance">
							<RichText {value} />
						</h2>
					{/snippet}
				</EditableField>

				<EditableField
					legacyHtml
					fieldKey="Incentives.text"
					label="Текст"
					value={editableText(data?.text, INCENTIVES_DEFAULT_TEXT)}
					{isEditable}
					multiline
					onSave={(value) => saveField('text', value)}
					class="bento-lead p1-body block text-prose"
				>
					{#snippet children(value)}
						<RichText {value} legacyHtml />
					{/snippet}
				</EditableField>
			</div>

			<div class="bento-action-col">
				<EditableField
					fieldKey="Incentives.ctaText"
					label="Текст кнопки"
					value={editableText(data?.ctaText, 'Получить консультацию')}
					{isEditable}
					onSave={(value) => saveField('ctaText', value)}
					class="inline-block"
				>
					{#snippet children(value)}
						{#if value.trim() || isEditable}
							<button
								type="button"
								data-metrika-goal="pages_home_incentives_v5_incentives_open_1"
								data-goal-label="Консультация (текст кнопки настраивается)"
								data-goal-action="open"
								onclick={() => serviceOrderStore.open('consultation')}
								class="bento-cta group inline-flex cursor-pointer items-center gap-3 rounded-full bg-accent-surface px-6 py-3.5 text-left text-base font-semibold text-on-accent hover:bg-accent-surface-deep"
							>
								<span class="wrap-anywhere">
									<RichText value={value || 'Получить консультацию'} />
								</span>
								<svg
									class="bento-cta-arrow size-4 shrink-0"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="1.75"
									aria-hidden="true"
								>
									<path stroke-linecap="round" stroke-linejoin="round" d="M4 12h15m-6-6 6 6-6 6" />
								</svg>
							</button>
						{/if}
					{/snippet}
				</EditableField>
			</div>
		</header>

		<div
			bind:this={gridEl}
			class="bento-grid"
			class:is-armed={revealArmed && !revealVisible}
			class:is-visible={revealVisible}
		>
			{#each gallery as item, index (index)}
				{@const variant = PLATE_VARIANTS[index] ?? 'stack-media-top'}
				<article
					class="bento-plate bento-plate--{variant}"
					style="--plate-delay: {STAGGER_DELAYS[index] ?? '0s'}"
				>
					{#if variant === 'stack-copy-top' || variant === 'split-media-end'}
						{@render copyChamber(item, index)}
						{@render mediaFrame(item, index)}
					{:else}
						{@render mediaFrame(item, index)}
						{@render copyChamber(item, index)}
					{/if}
				</article>
			{/each}
		</div>
	</div>
</section>

<style>
	.incentives-bento {
		container-type: inline-size;
	}

	/* ─── Шапка разворота ─────────────────────────────────────────────────── */
	.bento-head {
		display: grid;
		gap: calc(var(--spacing) * 6);
		margin-block-end: clamp(2rem, 3.2vw, 3rem);
	}

	.bento-intro {
		display: grid;
		min-width: 0;
		gap: calc(var(--spacing) * 4);
	}

	.bento-title {
		margin: 0;
		max-width: 22ch;
	}

	.bento-lead {
		margin: 0;
		max-width: 60ch;
	}

	.bento-action-col {
		display: flex;
		align-items: flex-end;
		justify-content: flex-start;
	}

	.bento-cta {
		min-height: 48px;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}

	.bento-cta:active {
		transform: translateY(1px);
	}

	.bento-cta:focus-visible {
		outline: 2px solid var(--p1-field-focus);
		outline-offset: 3px;
	}

	.bento-cta-arrow {
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}

	.bento-cta:hover .bento-cta-arrow {
		transform: translateX(3px);
	}

	/* ─── Сетка Bento ─────────────────────────────────────────────────────── */
	.bento-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: calc(var(--spacing) * 4);
	}

	.bento-plate {
		display: grid;
		min-width: 0;
		overflow: hidden;
		border-radius: var(--ds-radius-2xl);
		border: 1px solid var(--p1-border);
		background-color: var(--p1-card);
		transition: border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}

	.bento-plate:hover {
		border-color: color-mix(in oklab, var(--p1-accent) 36%, var(--p1-border));
	}

	/* На узком экране кадр всегда открывает карточку сверху, чтобы ритм чтения не ломался */
	.bento-media {
		position: relative;
		order: -1;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		border-block-end: 1px solid var(--p1-line);
	}

	.bento-media :global(img) {
		transition: transform var(--ds-motion-duration-ui-slow) var(--ds-motion-ease-ui);
	}

	.bento-plate:hover .bento-media :global(img) {
		transform: scale(1.035);
	}

	.bento-copy {
		display: flex;
		min-width: 0;
		flex-direction: column;
		justify-content: space-between;
		gap: calc(var(--spacing) * 4);
		padding: calc(var(--spacing) * 5) calc(var(--spacing) * 5) calc(var(--spacing) * 6);
	}

	.bento-heading-group {
		display: flex;
		flex-direction: column;
		gap: calc(var(--spacing) * 3);
	}

	.bento-rule {
		display: block;
		width: 1.75rem;
		height: 2px;
		border-radius: var(--ds-radius-full);
		background-color: var(--p1-accent);
		transition: width var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}

	.bento-plate:hover .bento-rule {
		width: 2.75rem;
	}

	.bento-card-title {
		margin: 0;
	}

	.bento-card-desc {
		margin: 0;
		font-size: var(--ds-font-compact-card-copy-size);
		line-height: var(--ds-font-prose-leading);
		max-width: 44ch;
	}

	/* ─── Планшет: 2 соразмерные колонки ──────────────────────────────────── */
	@container (min-width: 42rem) and (max-width: 63.99rem) {
		.bento-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: calc(var(--spacing) * 5);
		}

		.bento-copy {
			padding: calc(var(--spacing) * 6);
		}
	}

	/* ─── Десктоп: асимметричный замок 7+5 / 5+7 ──────────────────────────── */
	@container (min-width: 64rem) {
		.bento-head {
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: end;
			gap: calc(var(--spacing) * 10);
		}

		.bento-action-col {
			justify-content: flex-end;
		}

		.bento-grid {
			grid-template-columns: repeat(12, minmax(0, 1fr));
			gap: calc(var(--spacing) * 5);
		}

		.bento-media {
			order: unset;
			aspect-ratio: auto;
			border-block-end: 0;
		}

		.bento-copy {
			padding: calc(var(--spacing) * 6) calc(var(--spacing) * 7);
		}

		/* Плита 1 (7 колонок): широкий кадр слева, аргумент справа */
		.bento-plate--split-media-start {
			grid-column: span 7;
			grid-template-columns: minmax(0, 1.04fr) minmax(0, 0.96fr);
			min-height: 21.5rem;
		}

		.bento-plate--split-media-start .bento-media {
			min-height: 21.5rem;
			border-inline-end: 1px solid var(--p1-line);
		}

		/* Плита 2 (5 колонок): панорамный кадр сверху, тезис снизу */
		.bento-plate--stack-media-top {
			grid-column: span 5;
			grid-template-rows: 12.25rem minmax(0, 1fr);
			min-height: 21.5rem;
		}

		.bento-plate--stack-media-top .bento-media {
			border-block-end: 1px solid var(--p1-line);
		}

		/* Плита 3 (5 колонок): тезис сверху, фактурный крупный план снизу */
		.bento-plate--stack-copy-top {
			grid-column: span 5;
			grid-template-rows: minmax(0, 1fr) 12.25rem;
			min-height: 21.5rem;
		}

		.bento-plate--stack-copy-top .bento-media {
			border-block-start: 1px solid var(--p1-line);
		}

		/* Плита 4 (7 колонок): аргумент слева, живой кадр консультации справа */
		.bento-plate--split-media-end {
			grid-column: span 7;
			grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
			min-height: 21.5rem;
		}

		.bento-plate--split-media-end .bento-media {
			min-height: 21.5rem;
			border-inline-start: 1px solid var(--p1-line);
		}
	}

	/* ─── Сценарий появления ──────────────────────────────────────────────── */
	.bento-grid.is-armed .bento-plate {
		opacity: 0;
		transform: translateY(var(--ds-motion-lift));
	}

	.bento-grid.is-visible .bento-plate {
		animation: fade-up var(--ds-motion-duration) var(--ds-motion-ease) both;
		animation-delay: var(--plate-delay, 0s);
	}

	@media (prefers-reduced-motion: reduce) {
		.bento-cta,
		.bento-cta-arrow,
		.bento-plate,
		.bento-media :global(img),
		.bento-rule {
			transition: none;
		}

		.bento-cta:hover .bento-cta-arrow,
		.bento-plate:hover .bento-media :global(img) {
			transform: none;
		}

		.bento-grid.is-armed .bento-plate,
		.bento-grid.is-visible .bento-plate {
			opacity: 1;
			transform: none;
			animation: none;
		}
	}
</style>
