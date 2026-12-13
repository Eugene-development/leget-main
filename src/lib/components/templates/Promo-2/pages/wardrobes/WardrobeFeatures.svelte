<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.10.3.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'WardrobeFeatures', updated);
		data = updated;
	}

	const defaultFeatures = [
		{
			title: 'Точные замеры',
			desc: 'Лазерное 3D-сканирование помещения для идеального встраивания',
			colSpan: 'md:col-span-2'
		},
		{
			title: 'Премиум фурнитура',
			desc: 'Бесшумное скольжение и доводчики от ведущих брендов',
			colSpan: 'md:col-span-1'
		},
		{
			title: 'Надежные материалы',
			desc: 'Экологичные плиты европейского стандарта высокой плотности',
			colSpan: 'md:col-span-1'
		},
		{
			title: 'Сложная архитектура',
			desc: 'Проектируем наполнение, учитывая ваш гардероб и обувь до мелочей',
			colSpan: 'md:col-span-2'
		}
	];

	const features = $derived(
		Array.isArray(data?.features) && (data.features as unknown[]).length > 0
			? (data.features as typeof defaultFeatures)
			: defaultFeatures
	);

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

<section bind:this={sectionEl} class="p2-container mx-auto py-14 sm:py-20 lg:py-section">
	<div
		class="mb-10 text-center opacity-0 transition-all duration-700 md:mb-16"
		use:reveal={"animate-fade-up"}
	>
		<EditableField
			fieldKey="WardrobeFeatures.heading"
			label="Заголовок"
			value={editableText(data?.heading, 'Безупречное качество от замера до установки')}
			{isEditable}
			onSave={(v) => saveField('heading', v)}
			class="block"
		>
			{#snippet children(displayValue)}
				<h2 class="text-section-title text-primary" style="font-family: var(--font-heading);">
					<RichText value={displayValue} />
				</h2>
			{/snippet}
		</EditableField>
	</div>

	<div class="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-3">
		{#each features as feature, i}
			<div
				class="relative flex flex-col justify-end overflow-hidden rounded-2xl bg-white p-6 pt-16 opacity-0 shadow-soft transition-shadow duration-300 hover:shadow-elevated sm:rounded-3xl sm:p-8 sm:pt-20 md:min-h-[250px] md:p-10 md:pt-24 {feature.colSpan}"
				use:reveal={"animate-fade-up"}
				style="animation-delay: {0.1 + i * 0.1}s"
			>
				<div
					class="absolute top-5 right-5 text-4xl font-normal text-secondary sm:top-6 sm:right-6 sm:text-5xl md:top-8 md:right-8 md:text-6xl"
					style="font-family: var(--font-heading);"
				>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="WardrobeFeatures"
						path={['features', i, 'number']}
						fallback={String(i + 1).padStart(2, '0')}
						label="Номер преимущества"
						richText={false}
						defaults={{ features }}
					/>
				</div>
				<h3 class="mb-3 text-card-title text-primary" style="font-family: var(--font-heading);">
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="WardrobeFeatures"
						path={['features', features.indexOf(feature), 'title']}
						fallback={feature.title}
						label="Заголовок"
						defaults={{ features }}
					/>
				</h3>
				<p class="text-prose text-secondary">
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="WardrobeFeatures"
						path={['features', features.indexOf(feature), 'desc']}
						fallback={feature.desc}
						label="Описание"
						defaults={{ features }}
						multiline
					/>
				</p>
			</div>
		{/each}
	</div>
</section>
