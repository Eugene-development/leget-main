<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.1.5.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'HomeCTA', updated);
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
			{ threshold: 0.25, rootMargin: '0px 0px -100px 0px' }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	class="relative overflow-hidden bg-primary py-14 sm:py-20 lg:py-section"
	bind:this={sectionEl}
>
	<div class="absolute top-0 left-0 h-32 w-32 border border-white/5 lg:h-64 lg:w-64"></div>
	<div class="absolute right-0 bottom-0 h-48 w-48 border border-white/5 lg:h-80 lg:w-80"></div>

	<div class="relative mx-auto max-w-3xl px-4 text-center sm:px-6 xl:px-1">
		<div class="opacity-0" use:reveal={"animate-fade-up"}>
			<EditableField
				fieldKey="HomeCTA.label"
				label="Лейбл"
				value={editableText(data?.label, 'Начните сейчас')}
				{isEditable}
				onSave={(v) => saveField('label', v)}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-primary-accent uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="HomeCTA.heading"
				label="Заголовок"
				value={String(data?.heading ?? '')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2
						class="mt-4 text-section-title text-on-primary"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="HomeCTA.description"
				label="Описание"
				value={String(data?.description ?? '')}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mx-auto mt-6 max-w-lg text-prose text-on-primary">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>

			<div class="mt-8 flex flex-col items-center justify-center gap-4 sm:mt-10">
				<EditableField
					fieldKey="HomeCTA.buttonText"
					label="Текст кнопки"
					value={editableText(data?.buttonText, 'Бесплатная консультация')}
					{isEditable}
					onSave={(v) => saveField('buttonText', v)}
					class="w-full sm:w-auto"
				>
					{#snippet children(displayValue)}
						<button
							class="group inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-sm border border-primary-accent bg-primary-accent px-5 py-4 text-center text-xs tracking-[0.15em] text-on-primary-accent uppercase transition-all duration-500 hover:border-primary-accent-hover hover:bg-primary-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-accent sm:w-auto sm:px-8"
							type="button"
							data-metrika-goal="pages_home_cta_open"
							data-goal-action="open"
							onclick={() => {
								if (!isEditable) openPromo2Form('consultation', '');
							}}
						>
							<RichText value={displayValue} />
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
					{/snippet}
				</EditableField>
			</div>
		</div>
	</div>
</section>
