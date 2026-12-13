<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.13.4.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'DesignersSteps', updated);
		data = updated;
	}

	const defaultSteps = [
		{
			num: '01',
			title: 'Заполните заявку',
			text: 'Оставьте контактные данные и расскажите о своей деятельности. Это займёт не более 3 минут.'
		},
		{
			num: '02',
			title: 'Согласование условий',
			text: 'Менеджер свяжется с вами в течение одного рабочего дня и подберёт оптимальную программу.'
		},
		{
			num: '03',
			title: 'Подписание договора',
			text: 'Оформляем партнёрский договор: для студий — очно или через ЭДО, для фрилансеров — онлайн.'
		},
		{
			num: '04',
			title: 'Начало работы',
			text: 'Получаете доступ к личному кабинету, образцам и персональному менеджеру — и можно начинать.'
		}
	];

	const steps = $derived(
		Array.isArray(data?.steps) && (data.steps as unknown[]).length > 0
			? (data.steps as typeof defaultSteps)
			: defaultSteps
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

<section bind:this={sectionEl} class="py-14 md:py-section-sm lg:py-section" id="how-it-works-steps">
	<div class="p2-container mx-auto">
		<div class="mb-8 opacity-0 transition-all duration-700 md:mb-14" use:reveal={"animate-fade-up"}>
			<EditableField
				fieldKey="DesignersSteps.label"
				label="Лейбл"
				value={editableText(data?.label, 'Просто и быстро')}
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
				fieldKey="DesignersSteps.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Как стать партнёром')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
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
		</div>

		<div class="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
			{#each steps as step, i}
				<div
					class="opacity-0"
					use:reveal={"animate-fade-up"}
					style="animation-delay: {0.1 + i * 0.1}s"
				>
					<div class="mb-4 flex items-center gap-3 sm:mb-6">
						<span
							class="text-4xl leading-none font-light text-border-medium sm:text-5xl"
							style="font-family: var(--font-heading);"
						>
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersSteps"
								path={['steps', steps.indexOf(step), 'num']}
								fallback={step.num}
								label="Текст"
								defaults={{ steps }}
								richText={false}
							/>
						</span>
						{#if i < steps.length - 1}
							<div class="hidden h-px flex-1 bg-border-light lg:block"></div>
						{/if}
					</div>
					<h3 class="text-card-title text-primary" style="font-family: var(--font-heading);">
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="DesignersSteps"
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
							componentType="DesignersSteps"
							path={['steps', steps.indexOf(step), 'text']}
							fallback={step.text}
							label="Описание"
							defaults={{ steps }}
							multiline
						/>
					</p>
				</div>
			{/each}
		</div>
	</div>
</section>
