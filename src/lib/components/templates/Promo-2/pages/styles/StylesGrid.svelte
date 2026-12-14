<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { notifyError } from '$lib/utils/notify-error';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	// Артикул: 2.4.2.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import StyleImageActions from './StyleImageActions.svelte';
	import { resolveSiteLogoUrl } from '$lib/utils/watermark-download';
	import { page } from '$app/state';
	import { getContext } from 'svelte';
	import { editStore } from '$lib/stores/edit.svelte';
	import {
		EDITABLE_VISIBILITY_CONTEXT,
		HIDDEN_EDITABLE_FIELDS_KEY,
		type EditableVisibility
	} from '$lib/utils/editable-visibility.svelte';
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

	const defaultStyles = [
		{
			id: 'modern',
			name: 'Современный',
			description:
				'Чистые линии, минимализм, интегрированная техника и матовые текстуры для создания идеального пространства',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-modern-20261213.webp',
			tags: ['Минимализм', 'Hi-Tech', 'Матовость']
		},
		{
			id: 'classic',
			name: 'Классика',
			description:
				'Традиционные формы, резные фасады, обилие дерева и теплые оттенки для уюта и респектабельности',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-classic-20261213.webp',
			tags: ['Дерево', 'Резьба', 'Патина']
		},
		{
			id: 'loft',
			name: 'Лофт',
			description:
				'Индустриальный шик: бетон, кирпич, металл и брутальные формы, создающие стильное современное пространство',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-loft-20261213.webp',
			tags: ['Бетон', 'Металл', 'Брутальность']
		},
		{
			id: 'minimalist',
			name: 'Минимализм',
			description:
				'Лаконичность, строгая геометрия форм без лишних деталей, нейтральная палитра для создания просторного интерьера',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-minimalist-20261213.webp',
			tags: ['Лаконичность', 'Геометрия', 'Пространство']
		},
		{
			id: 'modern2',
			name: 'Модерн',
			description:
				'Плавные линии, элегантная асимметрия, сочетание природных мотивов и современных материалов в каждой детали',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-modern2-20261213.webp',
			tags: ['Плавные линии', 'Элегантность', 'Природа']
		},
		{
			id: 'retro',
			name: 'Ретро',
			description:
				'Винтажный шарм, смелые цветовые акценты, стилизованная техника и эстетика, отсылающая к ярким эпохам прошлого',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-retro-20261213.webp',
			tags: ['Винтаж', 'Акценты', 'Стилизация']
		},
		{
			id: 'neoclassic',
			name: 'Неоклассика',
			description:
				'Изящное сочетание традиционных элементов с современными материалами и светлыми интерьерными тонами',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-neoclassic-20261213.webp',
			tags: ['Изящность', 'Мрамор', 'Светлые тона']
		},
		{
			id: 'scandinavian',
			name: 'Скандинавский',
			description:
				'Максимум света и пространства, натуральные материалы, светлое дерево и функциональный лаконичный дизайн',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-scandinavian-20261213.webp',
			tags: ['Свет', 'Уют', 'Функциональность']
		},
		{
			id: 'provence',
			name: 'Прованс',
			description:
				'Французский кантри с пастельными тонами, винтажной фурнитурой и домашним теплом',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-provence-20261213-v2.webp',
			tags: ['Кантри', 'Винтаж', 'Уют']
		}
	];

	const styles = $derived(
		Array.isArray(data?.styles) && (data.styles as unknown[]).length > 0
			? (data.styles as typeof defaultStyles)
			: defaultStyles
	);

	const heroLogoUrl = $derived(
		resolveSiteLogoUrl(page.data, typeof data?._heroLogoUrl === 'string' ? data._heroLogoUrl : null)
	);

	const visibility = getContext<EditableVisibility | null>(EDITABLE_VISIBILITY_CONTEXT);
	let savingCard = $state<number | null>(null);
	let saveError = $state<{ card: number; message: string } | null>(null);
	const canEditTags = $derived(isEditable && !!editContext);
	const tagControlsDisabled = $derived(
		savingCard !== null || !!editStore.activeField || !!visibility?.isPending('styles')
	);

	async function changeTags(card: number, removeIndex?: number) {
		if (!canEditTags || !editContext || tagControlsDisabled) return;

		const tags = styles[card].tags ?? [];
		const nextTags =
			removeIndex === undefined
				? [...tags, 'Новая метка']
				: tags.filter((_, index) => index !== removeIndex);
		const updated: Record<string, unknown> = {
			...data,
			styles: styles.map((style, index) => (index === card ? { ...style, tags: nextTags } : style))
		};

		const hiddenFields = data[HIDDEN_EDITABLE_FIELDS_KEY];
		if (removeIndex !== undefined && Array.isArray(hiddenFields)) {
			const prefix = `styles.${card}.tags.`;
			// Ключи видимости привязаны к позиции метки в сохранённом списке.
			updated[HIDDEN_EDITABLE_FIELDS_KEY] = hiddenFields.flatMap((key) => {
				if (typeof key !== 'string' || !key.startsWith(prefix)) return [key];
				const index = Number(key.slice(prefix.length));
				if (index === removeIndex) return [];
				return [index > removeIndex ? `${prefix}${index - 1}` : key];
			});
		}

		savingCard = card;
		saveError = null;
		try {
			const id = await saveComponentData(editContext, 'StylesGrid', updated);
			if (!id) throw new Error('Сервер не подтвердил сохранение. Повторите попытку.');
			data = updated;
		} catch (cause) {
			saveError = { card, message: notifyError(cause, 'Не удалось сохранить метки.') };
		} finally {
			savingCard = null;
		}
	}

	function observeSection(section: HTMLElement) {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.1 }
		);
		observer.observe(section);
		return () => observer.disconnect();
	}
</script>

{#snippet removeTagSettings(card: number, tagIndex: number)}
	<button
		type="button"
		aria-label={`Удалить метку ${tagIndex + 1}`}
		title="Удалить метку"
		disabled={tagControlsDisabled}
		onclick={() => changeTags(card, tagIndex)}
		data-goal-ignore="удаление метки в редакторе"
		class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border-light text-secondary hover:border-secondary focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50 md:size-8"
	>
		<svg class="size-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
			<path
				d="m6 6 12 12M18 6 6 18"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
			/>
		</svg>
	</button>
{/snippet}

{#snippet addTagSettings(card: number)}
	<button
		type="button"
		disabled={tagControlsDisabled}
		onclick={() => changeTags(card)}
		data-goal-ignore="добавление метки в редакторе"
		class="min-h-11 cursor-pointer rounded-sm border border-dashed border-border-light px-3 py-1 text-xs text-secondary hover:border-secondary focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50 md:min-h-8"
	>
		{savingCard === card ? 'Сохраняем…' : 'Добавить метку'}
	</button>
{/snippet}

{#snippet tagErrorSettings(card: number)}
	{#if canEditTags && saveError?.card === card}
		<p class="mt-2 text-prose text-secondary" role="alert">{saveError.message}</p>
	{/if}
{/snippet}

<section id="styles-grid" class="p2-container mx-auto py-12 md:py-20" {@attach observeSection}>
	<div class="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10 lg:grid-cols-3 lg:gap-12">
		{#each styles as style, i (i)}
			<div
				class="group flex cursor-pointer flex-col opacity-0"
				use:reveal={"animate-fade-up"}
				style="animation-delay: {0.1 + i * 0.07}s"
			>
				<!-- Image container -->
				<div
					class="relative mb-6 aspect-[4/3] overflow-hidden rounded-sm transition-shadow duration-500 group-hover:shadow-elevated"
				>
					<ImageFallback
						imagePath={['styles', i, 'image']}
						imageDefaults={{ styles }}
						imageRole={savingCard !== null ? 'preview' : undefined}
						loading="lazy"
						src={style.image}
						alt={style.name}
						class="peer h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
					/>
					<!-- Subtle Hover Overlay -->
					<div
						class="pointer-events-none absolute inset-0 bg-black/5 opacity-0 transition-opacity duration-500 peer-[:not([data-image-reveal])]:group-hover:opacity-100"
					></div>
					<h2
						class="style-title-glass absolute bottom-3 left-3 z-10 max-w-[calc(100%-4.75rem)] text-sm leading-snug font-medium text-primary sm:text-base"
						style="font-family: var(--font-heading);"
					>
						<ContentText
							bind:data
							{editContext}
							isEditable={isEditable && savingCard === null}
							componentType="StylesGrid"
							path={['styles', styles.indexOf(style), 'name']}
							fallback={style.name}
							label="Заголовок"
							defaults={{ styles }}
						/>
					</h2>
					<StyleImageActions
						id={style.id}
						title={style.name}
						description={style.description}
						image={style.image}
						logoUrl={heroLogoUrl}
					/>
				</div>

				<!-- Content -->
				<div class="flex flex-grow flex-col text-center">
					<p class="mb-6 line-clamp-3 text-prose text-secondary">
						<ContentText
							bind:data
							{editContext}
							isEditable={isEditable && savingCard === null}
							componentType="StylesGrid"
							path={['styles', styles.indexOf(style), 'description']}
							fallback={style.description}
							label="Описание"
							defaults={{ styles }}
							multiline
						/>
					</p>

					<div class="mt-auto flex flex-wrap justify-center gap-2" class:items-center={canEditTags}>
						{#each style.tags ?? [] as tag, tagIndex (tagIndex)}
							<span class={canEditTags ? 'inline-flex items-center gap-1' : 'contents'}>
								<span
									class="rounded-sm border border-border-light bg-transparent px-3 py-1 text-xs text-muted transition-colors group-hover:border-secondary/40 group-hover:text-secondary"
								>
									<ContentText
										bind:data
										{editContext}
										isEditable={isEditable && savingCard === null}
										componentType="StylesGrid"
										path={['styles', i, 'tags', tagIndex]}
										fallback={tag}
										label="Метка"
										defaults={{ styles }}
									/>
								</span>
								{#if canEditTags}
									{@render removeTagSettings(i, tagIndex)}
								{/if}
							</span>
						{/each}
						{#if canEditTags}
							{@render addTagSettings(i)}
						{/if}
					</div>
					{@render tagErrorSettings(i)}
				</div>
			</div>
		{/each}
	</div>
</section>

<style>
	.style-title-glass {
		isolation: isolate;
		overflow: hidden;
		padding: 0.375rem 0.75rem;
		border-radius: var(--ds-radius-lg);
		border: 1px solid color-mix(in srgb, var(--ds-surface-raised) 42%, transparent);
		background-color: color-mix(in srgb, var(--ds-surface-raised) 46%, transparent);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--ds-surface-raised) 58%, transparent),
			inset 0 -1px 0 color-mix(in srgb, var(--ds-scrim) 10%, transparent),
			0 12px 32px -8px color-mix(in srgb, var(--ds-scrim) 28%, transparent);
		-webkit-backdrop-filter: blur(var(--ds-liquid-glass-blur))
			saturate(var(--ds-liquid-glass-saturation));
		backdrop-filter: blur(var(--ds-liquid-glass-blur)) saturate(var(--ds-liquid-glass-saturation));
	}

	.style-title-glass::before {
		position: absolute;
		z-index: -1;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
		content: '';
		opacity: 0.55;
		background: linear-gradient(
			145deg,
			color-mix(
					in srgb,
					var(--ds-surface-raised) calc(var(--ds-liquid-glass-specular) * 2),
					transparent
				)
				0%,
			transparent 52%,
			color-mix(in srgb, var(--ds-surface-raised) var(--ds-liquid-glass-specular), transparent) 100%
		);
	}

	@media (prefers-reduced-transparency: reduce) {
		.style-title-glass {
			background-color: var(--ds-surface-raised);
			-webkit-backdrop-filter: none;
			backdrop-filter: none;
		}
	}
</style>
