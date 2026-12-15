<script lang="ts">
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.10.1.1 — см. docs/architecture/component-articles-map.md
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
	class="relative grid border-b border-border-light bg-white lg:min-h-hero-fold lg:grid-cols-2"
>
	<!-- Left: text -->
	<div
		class="flex w-full shrink-0 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 lg:ml-auto lg:max-w-[calc(var(--p2-content-max)/2)] lg:py-16 lg:pr-12 xl:pr-20 xl:pl-8"
	>
		<div
			class="opacity-0 transition-all duration-700"
			class:animate-slide-right={visible}
			style="animation-delay: 0.1s"
		>
			<EditableField
				fieldKey="Hero.label"
				label="Лейбл"
				value={editableText(data?.label, 'Системы хранения')}
				{isEditable}
				onSave={(v) => saveField('label', v)}
			>
				{#snippet children(displayValue)}
					<span class="mb-4 block text-sm font-medium tracking-[0.2em] text-accent uppercase sm:mb-6 sm:tracking-[0.3em]">
						<RichText value={displayValue} />
					</span>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="Hero.title"
				label="Заголовок"
				value={editableText(data?.title, 'Идеальный порядок в каждой детали')}
				{isEditable}
				onSave={(v) => saveField('title', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h1
						class="mb-5 text-page-title text-primary lg:mb-8"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h1>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="Hero.description"
				label="Описание"
				value={editableText(
					data?.description,
					'Мы создаем уникальные встроенные и корпусные шкафы, которые становятся органичным продолжением вашей квартиры.'
				)}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mb-8 max-w-lg text-prose text-secondary lg:mb-12">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>

			<button
				class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-primary bg-primary px-5 py-4 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-transparent hover:text-primary sm:w-auto sm:px-8"
				type="button"
				data-metrika-goal="pages_wardrobes_hero_open"
				data-goal-action="open"
				onclick={() => {
					if (!isEditable) openPromo2Form('wardrobe-project', '');
				}}
			>
				<EditableField
					fieldKey="Hero.ctaText"
					label="Кнопка"
					value={editableText(data?.ctaText, 'Спроектировать шкаф')}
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

	<!-- Right: image -->
	<div class="relative aspect-[4/3] w-full overflow-hidden lg:aspect-auto">
		<ImageFallback
			imagePath={['image']}
			src={String(
				data?.image ??
					'https://storage.yandexcloud.net/leget-main/templates/promo-2/wardrobes-hero-20261105.webp'
			)}
			alt="Премиальная гардеробная"
			class="peer h-full w-full object-cover transition-transform duration-700 hover:scale-105"
		/>
		<div
			class="absolute inset-0 bg-primary/0 transition-colors duration-500 peer-[:not([data-image-reveal])]:hover:bg-primary/10"
		></div>
	</div>
</section>
