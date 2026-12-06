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
	class="relative grid min-h-[calc(100vh-64px)] border-border-light bg-white lg:min-h-[calc(100vh-120px)] lg:grid-cols-2 lg:border-b"
>
	<!-- Left: text -->
	<div class="flex shrink-0 flex-col justify-center px-8 py-16 lg:px-20">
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
					<span class="mb-6 block text-sm font-medium tracking-[0.3em] text-accent uppercase">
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
						class="mb-8 text-page-title text-primary"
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
					<p class="mb-12 max-w-lg text-prose text-secondary">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>

			<button
				class="group inline-flex items-center gap-3 rounded-sm border border-primary bg-primary px-8 py-4 text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-transparent hover:text-primary"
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
					class="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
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
	<div class="relative hidden overflow-hidden lg:block">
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
