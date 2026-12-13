<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.11.3.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'ShowroomsCTA', updated);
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
	class="relative overflow-hidden bg-primary py-14 sm:py-20 lg:py-section"
>
	<div
		class="absolute inset-0 opacity-[0.03]"
		style="background-image: url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E');"
	></div>

	<div class="relative mx-auto max-w-4xl px-4 text-center sm:px-6 xl:px-1">
		<div class="opacity-0 transition-all duration-700" use:reveal={"animate-fade-up"}>
			<EditableField
				fieldKey="ShowroomsCTA.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Нет времени на поездку в салон?')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2
						class="text-section-title text-on-primary"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="ShowroomsCTA.description"
				label="Описание"
				value={editableText(
					data?.description,
					'Закажите выезд дизайнера на дом абсолютно бесплатно.'
				)}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mx-auto mt-6 max-w-2xl text-prose text-on-primary">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>

			<div class="mt-8 flex flex-wrap items-center justify-center gap-4 sm:mt-10">
				<button
					class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-primary-accent bg-primary-accent px-5 py-4 text-center text-xs tracking-[0.15em] text-on-primary-accent uppercase transition-all duration-500 hover:bg-primary-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-accent sm:w-auto sm:px-8"
					type="button"
					data-metrika-goal="pages_showrooms_showroomscta_open"
					data-goal-action="open"
					onclick={() => {
						if (!isEditable) openPromo2Form('home-designer', '');
					}}
				>
					<EditableField
						fieldKey="ShowroomsCTA.ctaText"
						label="Кнопка"
						value={editableText(data?.ctaText, 'Вызвать дизайнера')}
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
