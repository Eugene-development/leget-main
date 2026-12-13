<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.9.5.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'KitchensCTA', updated);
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
	class="bg-primary px-4 py-14 text-center text-on-primary sm:px-6 sm:py-20 lg:py-section xl:px-1"
>
	<div
		class="mx-auto max-w-4xl opacity-0 transition-all duration-700"
		use:reveal={"animate-fade-up"}
	>
		<EditableField
			fieldKey="KitchensCTA.heading"
			label="Заголовок"
			value={editableText(data?.heading, 'Хотите заказать кухню?')}
			{isEditable}
			onSave={(v) => saveField('heading', v)}
			class="block"
		>
			{#snippet children(displayValue)}
				<h2 class="mb-6 text-section-title uppercase md:mb-8" style="font-family: var(--font-heading);">
					<RichText value={displayValue} />
				</h2>
			{/snippet}
		</EditableField>

		<EditableField
			fieldKey="KitchensCTA.description"
			label="Описание"
			value={editableText(
				data?.description,
				'Запишитесь в наши салоны для бесплатной консультации с дизайнером.'
			)}
			{isEditable}
			multiline
			onSave={(v) => saveField('description', v)}
			class="block"
		>
			{#snippet children(displayValue)}
				<p class="mx-auto mb-8 max-w-2xl text-prose font-light text-on-primary md:mb-10">
					<RichText value={displayValue} />
				</p>
			{/snippet}
		</EditableField>

		<button
			class="group inline-flex w-full items-center justify-center gap-2 rounded-sm border border-primary-accent bg-primary-accent px-5 py-4 text-center text-sm tracking-wider text-on-primary-accent transition-all duration-300 hover:bg-primary-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-accent sm:w-auto sm:px-8"
			type="button"
			data-metrika-goal="pages_kitchens_kitchenscta_open"
			data-goal-action="open"
			onclick={() => {
				if (!isEditable) openPromo2Form('showroom', 'Кухни');
			}}
		>
			<EditableField
				fieldKey="KitchensCTA.ctaText"
				label="Кнопка"
				value={editableText(data?.ctaText, 'Записаться в салон')}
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
</section>
