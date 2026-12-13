<script lang="ts">
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.9.1.1 — см. docs/architecture/component-articles-map.md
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
	class="relative flex min-h-hero-fold items-center justify-center overflow-hidden bg-primary text-white"
>
	<div class="absolute inset-0 z-0">
		<ImageFallback
			imagePath={['image']}
			src={String(
				data?.image ??
					'https://storage.yandexcloud.net/leget-main/templates/promo-2/kitchens-hero-20261105.webp'
			)}
			alt="Премиальные кухни"
			class="h-full w-full object-cover"
		/>
		<div
			class="absolute inset-0 bg-gradient-to-b from-primary/70 via-primary/60 to-primary/85"
		></div>
	</div>

	<div class="relative z-10 p2-container mx-auto py-14 text-center sm:py-20 sm:pb-28">
		<div class="mb-4 opacity-0 sm:mb-6" class:animate-fade-up={visible} style="animation-delay: 0.3s">
			<EditableField
				fieldKey="Hero.label"
				label="Лейбл"
				value={editableText(data?.label, 'Мебельная фабрика')}
				{isEditable}
				onSave={(v) => saveField('label', v)}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-white/70 uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>
		</div>

		<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.5s">
			<EditableField
				fieldKey="Hero.title"
				label="Заголовок"
				value={editableText(data?.title, 'Создание вашей идеальной кухни')}
				{isEditable}
				onSave={(v) => saveField('title', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h1
						class="mb-4 text-page-title text-white uppercase sm:mb-6"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h1>
				{/snippet}
			</EditableField>
		</div>

		<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.7s">
			<EditableField
				fieldKey="Hero.description"
				label="Описание"
				value={editableText(
					data?.description,
					'От детального проектирования до бережной сборки — каждый этап контролируется нашими специалистами'
				)}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mx-auto max-w-3xl text-prose font-light text-white/80">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>
		</div>

		<div class="mt-8 opacity-0 sm:mt-10" class:animate-fade-up={visible} style="animation-delay: 0.9s">
			<button
				class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-white bg-white px-5 py-4 text-center text-xs tracking-[0.15em] text-primary uppercase transition-all duration-500 hover:bg-transparent hover:text-white sm:w-auto sm:px-8"
				type="button"
				data-metrika-goal="pages_kitchens_hero_open"
				data-goal-action="open"
				onclick={() => {
					if (!isEditable) openPromo2Form('kitchen-project', '');
				}}
			>
				<EditableField
					fieldKey="Hero.ctaText"
					label="Кнопка"
					value={editableText(data?.ctaText, 'Спроектировать кухню')}
					{isEditable}
					onSave={(v) => saveField('ctaText', v)}
				>
					{#snippet children(displayValue)}
						<RichText value={displayValue} />
					{/snippet}
				</EditableField>
				<svg
					class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					stroke-width="1.5"
				>
					<path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
				</svg>
			</button>
		</div>
	</div>

	<!-- Scroll Indicator -->
	<div
		class="absolute bottom-10 left-1/2 hidden -translate-x-1/2 opacity-0 sm:block"
		class:animate-fade-up={visible}
		style="animation-delay: 1.3s"
	>
		<div class="flex flex-col items-center gap-2">
			<span class="text-[10px] tracking-[0.3em] text-white/40 uppercase"
				><ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Hero"
					path={['copy', 'scrollHint']}
					fallback={'Листайте'}
					label="Листайте"
				/></span
			>
			<div class="h-10 w-px bg-gradient-to-b from-white/40 to-transparent"></div>
		</div>
	</div>
</section>
