<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.14.3.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'Advantages', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	const defaultStats = [
		{ value: '500+', label: 'выполненных проектов' },
		{ value: '14', label: 'дней — средний срок' },
		{ value: '5', label: 'лет гарантии' },
		{ value: '0%', label: 'переплата по рассрочке' }
	];

	const defaultFeatures = [
		'Собственное производство полного цикла',
		'Европейская фурнитура: Hettich, Blum, Egger',
		'Бесплатный 3D дизайн-проект',
		'Доставка и профессиональный монтаж',
		'Работаем без предоплаты',
		'Фиксируем цену в договоре'
	];

	const stats = $derived(
		Array.isArray(data?.stats) && (data.stats as unknown[]).length > 0
			? (data.stats as typeof defaultStats)
			: defaultStats
	);

	const features = $derived(
		Array.isArray(data?.features) && (data.features as unknown[]).length > 0
			? (data.features as string[])
			: defaultFeatures
	);

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((e) => {
					if (e.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.2, rootMargin: '0px 0px -80px 0px' }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	class="relative overflow-hidden bg-surface-warm py-14 md:py-section-sm lg:py-section"
	bind:this={sectionEl}
>
	<div class="p2-container mx-auto">
		<div class="grid gap-10 md:gap-14 lg:grid-cols-2 lg:gap-20">
			<!-- Left: stats -->
			<div class="opacity-0 transition-all duration-700" use:reveal={"animate-fade-up"}>
				<EditableField
					fieldKey="Advantages.label"
					label="Лейбл"
					value={editableText(data?.label, 'Наши преимущества')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<span class="text-[11px] tracking-[0.3em] text-secondary uppercase"
							><RichText value={displayValue} /></span
						>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="Advantages.title"
					label="Заголовок"
					value={editableText(data?.title, 'Цифры говорят за нас')}
					{isEditable}
					onSave={(v) => saveField('title', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="mt-3 text-section-title text-primary"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<!-- Stats grid -->
				<div class="mt-8 grid grid-cols-2 gap-5 sm:mt-12 sm:gap-8">
					{#each stats as stat, i}
						<div
							class="opacity-0"
							use:reveal={"animate-fade-up"}
							style="animation-delay: {0.3 + i * 0.1}s"
						>
							<div
								class="text-3xl font-light text-secondary lg:text-4xl"
								style="font-family: var(--font-heading);"
							>
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="Advantages"
									path={['stats', stats.indexOf(stat), 'value']}
									fallback={stat.value}
									label="Текст"
									defaults={{ stats }}
									richText={false}
								/>
							</div>
							<div class="mt-1 text-sm text-muted">
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="Advantages"
									path={['stats', stats.indexOf(stat), 'label']}
									fallback={stat.label}
									label="Текст"
									defaults={{ stats }}
								/>
							</div>
						</div>
					{/each}
				</div>
			</div>

			<!-- Right: features list -->
			<div
				class="opacity-0 transition-all duration-700"
				use:reveal={"animate-slide-right"}
				style="animation-delay: 0.2s"
			>
				<p class="mb-8 text-[11px] tracking-[0.3em] text-secondary uppercase">
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="Advantages"
						path={['copy', 'featuresHeading']}
						fallback={'Что вы получаете'}
						label="Что вы получаете"
						multiline
					/>
				</p>
				<div class="flex flex-col gap-0">
					{#each features as feature, i}
						<div
							class="flex items-center gap-4 border-b border-border-light py-5 opacity-0 first:border-t"
							use:reveal={"animate-fade-up"}
							style="animation-delay: {0.3 + i * 0.08}s"
						>
							<div class="h-px w-6 shrink-0 bg-accent"></div>
							<span class="text-prose text-primary"
								><ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="Advantages"
									path={['features', features.indexOf(feature)]}
									fallback={feature}
									label="Текст"
									defaults={{ features }}
								/></span
							>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
</section>
