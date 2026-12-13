<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.10.5.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'WardrobesCTA', updated);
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
	class="border-t border-border-light bg-surface-warm px-4 py-14 sm:px-6 sm:py-20 lg:py-section xl:px-1"
>
	<div
		class="mx-auto max-w-4xl text-center opacity-0 transition-all duration-700"
		use:reveal={"animate-fade-up"}
	>
		<EditableField
			fieldKey="WardrobesCTA.heading"
			label="Заголовок"
			value={editableText(data?.heading, 'Закажите расчет стоимости')}
			{isEditable}
			onSave={(v) => saveField('heading', v)}
			class="block"
		>
			{#snippet children(displayValue)}
				<h2
					class="mb-6 text-section-title text-primary md:mb-8"
					style="font-family: var(--font-heading);"
				>
					<RichText value={displayValue} />
				</h2>
			{/snippet}
		</EditableField>

		<button
			class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-primary bg-primary px-5 py-4 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-transparent hover:text-primary sm:w-auto sm:px-8"
			type="button"
			data-metrika-goal="pages_wardrobes_wardrobescta_open"
			data-goal-action="open"
			onclick={() => {
				if (!isEditable) openPromo2Form('showroom', 'Расчёт стоимости шкафа');
			}}
		>
			<EditableField
				fieldKey="WardrobesCTA.ctaText"
				label="Кнопка"
				value={editableText(data?.ctaText, 'Запись в салон')}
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
