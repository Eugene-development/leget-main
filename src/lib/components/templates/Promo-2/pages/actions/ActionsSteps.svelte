<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.8.5.1 — см. docs/architecture/component-articles-map.md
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

	async function saveSteps(updated: typeof defaultSteps) {
		if (!editContext) return;
		const updatedData = { ...data, steps: updated };
		await saveComponentData(editContext, 'ActionsSteps', updatedData);
		data = updatedData;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	const defaultSteps = [
		{
			num: '01',
			title: 'Выберите акцию',
			text: 'Изучите текущие предложения и выберите подходящую для вашего проекта. Позвоните нам или запишитесь онлайн.'
		},
		{
			num: '02',
			title: 'Получите консультацию',
			text: 'Наш дизайнер приедет к вам и разработает проект с учётом всех пожеланий. Бесплатно и в удобное время.'
		},
		{
			num: '03',
			title: 'Оформите заказ',
			text: 'Подпишите договор, и мы приступим к производству. Гарантированная цена, никаких скрытых доплат.'
		}
	];

	const steps = $derived(
		Array.isArray(data?.steps) && (data.steps as unknown[]).length > 0
			? (data.steps as typeof defaultSteps)
			: defaultSteps
	);

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.2 }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	class="relative -mt-8 bg-surface-warm pt-20 pb-14 sm:-mt-12 sm:pt-28 sm:pb-20 lg:-mt-20 lg:pt-40 lg:pb-section"
	bind:this={sectionEl}
>
	<div class="p2-container mx-auto">
		<!-- Header -->
		<div
			class="mb-10 text-center opacity-0 transition-all duration-700 md:mb-16"
			use:reveal={"animate-fade-up"}
		>
			<EditableField
				fieldKey="ActionsSteps.label"
				label="Лейбл"
				value={editableText(data?.label, 'Просто')}
				{isEditable}
				onSave={async (v) => {
					if (!editContext) return;
					const updated = { ...data, label: v };
					await saveComponentData(editContext, 'ActionsSteps', updated);
					data = updated;
				}}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-secondary uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="ActionsSteps.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Как получить скидку')}
				{isEditable}
				onSave={async (v) => {
					if (!editContext) return;
					const updated = { ...data, heading: v };
					await saveComponentData(editContext, 'ActionsSteps', updated);
					data = updated;
				}}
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

			<EditableField
				fieldKey="ActionsSteps.description"
				label="Описание"
				value={editableText(
					data?.description,
					'Воспользоваться акцией легко — всего 3 шага до вашей новой мебели по выгодной цене'
				)}
				{isEditable}
				multiline
				onSave={async (v) => {
					if (!editContext) return;
					const updated = { ...data, description: v };
					await saveComponentData(editContext, 'ActionsSteps', updated);
					data = updated;
				}}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mx-auto mt-4 max-w-lg text-prose text-secondary">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>
		</div>

		<!-- Steps -->
		<div class="grid gap-5 md:grid-cols-3 md:gap-8">
			{#each steps as step, i}
				<div
					class="group relative flex flex-col gap-4 border border-border-light bg-white p-5 opacity-0 shadow-card transition-all duration-500 hover:-translate-y-1 hover:shadow-elevated sm:p-6 md:gap-6 md:p-8 lg:p-10"
					use:reveal={"animate-fade-up"}
					style="animation-delay: {0.15 + i * 0.15}s"
				>
					<!-- Step number -->
					<span
						class="text-4xl font-light text-border-medium sm:text-5xl lg:text-7xl"
						style="font-family: var(--font-heading);"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="ActionsSteps"
							path={['steps', steps.indexOf(step), 'num']}
							fallback={step.num}
							label="Текст"
							defaults={{ steps }}
							richText={false}
						/>
					</span>
					<div>
						<h3
							class="text-card-title text-primary transition-colors duration-300 group-hover:text-secondary"
							style="font-family: var(--font-heading);"
						>
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="ActionsSteps"
								path={['steps', steps.indexOf(step), 'title']}
								fallback={step.title}
								label="Заголовок"
								defaults={{ steps }}
							/>
						</h3>
						<p class="mt-3 text-prose text-secondary">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="ActionsSteps"
								path={['steps', steps.indexOf(step), 'text']}
								fallback={step.text}
								label="Описание"
								defaults={{ steps }}
								multiline
							/>
						</p>
					</div>
					<!-- Connector arrow -->
					{#if i < steps.length - 1}
						<div
							class="absolute top-1/2 -right-4 hidden -translate-y-1/2 text-border-medium md:block"
						>
							<svg
								class="h-6 w-6"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
								/>
							</svg>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</div>
</section>
