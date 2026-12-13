<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.6.4.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'FurnitureCTA', updated);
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
	class="relative overflow-hidden bg-primary py-14 sm:py-20 lg:py-section"
	bind:this={sectionEl}
>
	<!-- Decorative Background -->
	<div class="absolute top-0 left-0 h-40 w-40 border border-white/5 opacity-50"></div>
	<div class="absolute right-0 bottom-0 h-64 w-64 border border-white/5 opacity-50"></div>

	<div class="relative p2-container mx-auto text-center">
		<div class="opacity-0" use:reveal={"animate-fade-up"}>
			<EditableField
				fieldKey="FurnitureCTA.eyebrow"
				label="Надпись"
				value={editableText(data?.eyebrow, 'Консультация')}
				{isEditable}
				onSave={(v) => saveField('eyebrow', v)}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-accent uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="FurnitureCTA.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Поможем выбрать лучшую систему для вашей мебели')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2
						class="mx-auto mt-6 max-w-2xl text-section-title text-white"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>

			<p class="mx-auto mt-6 max-w-xl text-prose text-white/60">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="FurnitureCTA"
					path={['copy', 'body1']}
					fallback={'Наши дизайнеры подберут фурнитуру, которая идеально подойдет под ваши потребности, дизайн-проект и бюджет.'}
					label="Наши дизайнеры подберут фурнитуру, которая идеально подой…"
					multiline
				/>
			</p>

			<div class="mt-8 flex flex-wrap items-center justify-center gap-4 sm:mt-10">
				<button
					class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-accent bg-accent px-5 py-4 text-center text-xs tracking-[0.15em] text-primary uppercase transition-all duration-500 hover:border-accent-light hover:bg-accent-light sm:w-auto sm:px-8"
					type="button"
					data-metrika-goal="pages_furniture_furniturecta_open"
					data-goal-action="open"
					onclick={() => {
						if (!isEditable) openPromo2Form('showroom', 'Подбор фурнитуры');
					}}
				>
					<EditableField
						fieldKey="FurnitureCTA.ctaText"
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
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
						/>
					</svg>
				</button>
			</div>
		</div>
	</div>
</section>
