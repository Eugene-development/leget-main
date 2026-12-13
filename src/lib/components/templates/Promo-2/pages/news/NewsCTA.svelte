<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.3.3.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'NewsCTA', updated);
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
	class="relative overflow-hidden border-t border-border-light bg-surface-warm py-12 sm:py-16 lg:py-20"
	bind:this={sectionEl}
>
	<div
		class="absolute top-0 right-0 h-48 w-48 translate-x-1/3 -translate-y-1/3 border border-border-medium opacity-30"
	></div>

	<div class="relative mx-auto max-w-3xl px-4 text-center sm:px-6 xl:px-1">
		<div class="opacity-0" use:reveal={"animate-fade-up"}>
			<EditableField
				fieldKey="NewsCTA.eyebrow"
				label="Надпись"
				value={editableText(data?.eyebrow, 'Хотите узнавать первыми?')}
				{isEditable}
				onSave={(v) => saveField('eyebrow', v)}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-secondary uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="NewsCTA.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Посетите наши салоны')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2
						class="mt-4 text-section-title text-primary"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="NewsCTA.description"
				label="Описание"
				value={editableText(
					data?.description,
					'Наши дизайнеры всегда в курсе последних новинок и акций.'
				)}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<p class="mx-auto mt-4 max-w-md text-prose text-secondary">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>

			<div class="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
				<a
					href={String(data?.ctaLink ?? '/showrooms')}
					class="group inline-flex w-full items-center justify-center gap-3 rounded-sm border border-primary bg-primary px-5 py-3.5 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:border-secondary hover:bg-secondary sm:w-auto sm:px-8"
				>
					<EditableField
						fieldKey="NewsCTA.ctaText"
						label="Кнопка"
						value={editableText(data?.ctaText, 'Найти ближайший салон')}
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
				</a>
				<a
					href="/actions"
					class="inline-flex w-full items-center justify-center gap-2 rounded-sm border border-border-medium px-5 py-3.5 text-center text-xs tracking-[0.15em] text-primary uppercase transition-all duration-500 hover:border-secondary hover:text-secondary sm:w-auto sm:px-8"
				>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="NewsCTA"
						path={['copy', 'actionsLinkText']}
						fallback={'Смотреть акции'}
						label="Смотреть акции"
						richText={false}
					/>
				</a>
			</div>
		</div>
	</div>
</section>
