<script lang="ts">
	import '$lib/components/templates/Promo-2/glass.css';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.11.1.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { richTextToPlainText } from '$lib/utils/rich-text';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	const entranceImage =
		'https://storage.yandexcloud.net/leget-main/templates/promo-2/showrooms-zov-centered-20261215.webp';
	const previousImages = new Map([
		[
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/showrooms-zov-entrance-20261215.webp',
			entranceImage
		],
		[
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/showrooms-hero-20261105.webp',
			entranceImage
		]
	]);

	const ctaText = $derived.by(() => {
		const text = editableText(data?.ctaText, 'Адреса салонов');
		const plainText = richTextToPlainText(text).trim();
		return plainText === 'Выбрать салон' || plainText === 'Посмотреть карту'
			? 'Адреса салонов'
			: text;
	});

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.1 }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	bind:this={sectionEl}
	class="relative min-h-[70svh] overflow-hidden bg-primary md:min-h-[90svh]"
	id="showrooms-hero"
>
	<!-- Background Image -->
	<div class="absolute inset-0">
		<ImageFallback
			imagePath={['image']}
			src={String(data?.image ?? entranceImage)}
			srcAliases={previousImages}
			alt="Вход в мебельный салон ЗОВ"
			class="h-full w-full object-cover origin-top object-[57%_0%] transition-transform duration-[2s] {visible
				? 'scale-105'
				: ''}"
		/>
		<div
			class="absolute inset-0 bg-linear-to-r from-primary/90 via-primary/60 to-transparent"
		></div>
	</div>

	<!-- Content -->
	<div
		class="relative z-10 flex min-h-[70svh] items-center pt-[24svh] pb-12 md:min-h-[90svh] md:py-24"
	>
		<div class="p2-container mx-auto w-full">
			<div
				data-ds-surface="primary"
				class:p2-glass-enter={!isEditable}
				class="hero-glass relative isolate max-w-xl rounded-2xl border border-white/25 bg-primary/90 p-5 shadow-[0_20px_60px] shadow-primary/20 backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter:blur(1px)]:bg-primary/45 sm:p-6 md:p-10"
			>
				<div
					class="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-linear-to-br from-white/20 via-white/5 to-transparent"
					aria-hidden="true"
				></div>
				<div class="p2-glass-copy">
					<EditableField
						fieldKey="Hero.title"
						label="Заголовок"
						value={editableText(data?.title, 'Наши салоны')}
						{isEditable}
						onSave={(v) => saveField('title', v)}
						class="block"
					>
						{#snippet children(displayValue)}
							<h1 class="text-page-title text-white" style="font-family: var(--font-heading);">
								<RichText value={displayValue} />
							</h1>
						{/snippet}
					</EditableField>
				</div>

				<div class="p2-glass-copy">
					<EditableField
						fieldKey="Hero.description"
						label="Описание"
						value={editableText(
							data?.description,
							'Посетите один из наших фирменных салонов. Оцените качество материалов вживую.'
						)}
						{isEditable}
						multiline
						onSave={(v) => saveField('description', v)}
						class="block"
					>
						{#snippet children(displayValue)}
							<p class="mt-6 text-prose text-white/90">
								<RichText value={displayValue} />
							</p>
						{/snippet}
					</EditableField>
				</div>

				<div class="p2-glass-action mt-6 md:mt-10">
					<a
						href={String(data?.ctaLink ?? '#network-section')}
						class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-secondary bg-secondary px-5 py-4 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-transparent sm:w-auto sm:px-8"
					>
						<EditableField
							fieldKey="Hero.ctaText"
							label="Кнопка"
							value={ctaText}
							{isEditable}
							onSave={(v) => saveField('ctaText', v)}
						>
							{#snippet children(displayValue)}
								<RichText value={displayValue} />
							{/snippet}
						</EditableField>
						<svg
							class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-y-1"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="1.5"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3"
							/>
						</svg>
					</a>
				</div>
			</div>
		</div>
	</div>

	<!-- Scroll Indicator -->
	<div
		class="absolute bottom-10 left-1/2 hidden -translate-x-1/2 sm:block"
		class:p2-glass-hint={!isEditable}
	>
		<div class="flex flex-col items-center gap-2">
			<span class="text-xs tracking-[0.3em] text-white/50 uppercase"
				><ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Hero"
					path={['copy', 'scrollHint']}
					fallback={'Вниз'}
					label="Вниз"
				/></span
			>
			<div class="h-10 w-px bg-gradient-to-b from-white/50 to-transparent"></div>
		</div>
	</div>
</section>

<style>
	.hero-glass::before {
		content: '';
		position: absolute;
		inset: 6px;
		border-radius: max(0px, calc(var(--radius-2xl) - 6px));
		border: 1px solid rgb(255 255 255 / 26%);
		pointer-events: none;
	}

	@media (prefers-reduced-transparency: reduce) {
		.hero-glass {
			background: var(--color-primary);
			backdrop-filter: none;
		}
	}
</style>
