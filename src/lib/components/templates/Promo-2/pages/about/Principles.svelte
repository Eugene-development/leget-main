<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.2.6.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'Principles', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	const defaultPrinciples = [
		{
			title: 'Открытость',
			text: 'Салоны наших дилеров работают ежедневно и всегда рады дать полную консультацию по всем вопросам'
		},
		{
			title: 'Лояльность',
			text: 'Мы всегда идём навстречу нашим клиентам в любой ситуации и дорожим долгим сотрудничеством'
		},
		{
			title: 'Поддержка',
			text: 'В сложной ситуации, при доставке или в процессе сборки, специалисты решают все вопросы в кратчайшие сроки'
		},
		{
			title: 'Качество',
			text: 'Система контроля качества и надёжная упаковка гарантирует целостность заказа и соответствие заявленному качеству'
		},
		{
			title: 'Гибкость',
			text: 'У нас гибкая политика в отношении цен, условий доставки и дат установки заказанной мебели для вашего комфорта'
		},
		{
			title: 'Инновации',
			text: 'Наша фабрика внедряет современные решения и передовые технологии в производство мебели'
		}
	];

	const principles = $derived(
		Array.isArray(data?.principles) && (data.principles as unknown[]).length > 0
			? (data.principles as typeof defaultPrinciples)
			: defaultPrinciples
	);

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
	class="relative -mt-8 bg-surface-warm pt-20 pb-14 sm:-mt-12 sm:pt-28 sm:pb-20 lg:-mt-20 lg:pt-40 lg:pb-section"
	bind:this={sectionEl}
>
	<div class="p2-container mx-auto">
		<!-- Header -->
		<div class="mb-8 flex flex-col items-start justify-between gap-6 sm:mb-12 md:flex-row md:items-end">
			<div class="opacity-0 transition-all duration-700" use:reveal={"animate-fade-up"}>
				<EditableField
					fieldKey="Principles.label"
					label="Лейбл"
					value={editableText(data?.label, 'Наши ценности')}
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
					fieldKey="Principles.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Принципы компании')}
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

				<p class="mt-4 max-w-xl text-prose text-secondary">
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="Principles"
						path={['copy', 'body1']}
						fallback={'Компания основывается на принципах индивидуального подхода, высокого качества материалов и соблюдения сроков.'}
						label="Компания основывается на принципах индивидуального подход…"
						multiline
					/>
				</p>
			</div>
		</div>

		<!-- Principles Grid -->
		<div class="grid gap-6 md:grid-cols-3">
			{#each principles as principle, i}
				<div
					class="group border border-border-light bg-white p-5 shadow-card transition-all duration-500 hover:-translate-y-1 hover:shadow-elevated sm:p-6 md:p-8 lg:p-10"
					use:reveal={"animate-fade-up"}
					style="animation-delay: {0.2 + i * 0.1}s; opacity: 0;"
				>
					<span class="text-xs font-medium text-accent"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Principles"
							path={['principles', i, 'number']}
							fallback={String(i + 1).padStart(2, '0')}
							label="Номер принципа"
							richText={false}
							defaults={{ principles }}
						/></span
					>
					<h3
						class="mt-4 text-card-title text-primary transition-colors duration-300 group-hover:text-secondary"
						style="font-family: var(--font-heading);"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Principles"
							path={['principles', principles.indexOf(principle), 'title']}
							fallback={principle.title}
							label="Заголовок"
							defaults={{ principles }}
						/>
					</h3>
					<p class="mt-3 text-prose text-secondary">
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Principles"
							path={['principles', principles.indexOf(principle), 'text']}
							fallback={principle.text}
							label="Описание"
							defaults={{ principles }}
							multiline
						/>
					</p>
				</div>
			{/each}
		</div>
	</div>
</section>
