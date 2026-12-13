<script lang="ts">
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.12.1.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	const defaultStats = [
		{ value: '700+', label: 'сотрудников' },
		{ value: '4', label: 'открытых вакансии' },
		{ value: '25 лет', label: 'на рынке' },
		{ value: '30%', label: 'скидка для сотрудников' }
	];

	const stats = $derived(
		Array.isArray(data?.stats) && (data.stats as unknown[]).length > 0
			? (data.stats as typeof defaultStats)
			: defaultStats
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

<section bind:this={sectionEl} class="relative overflow-hidden bg-primary py-14 md:py-24 lg:py-36">
	<!-- Decorations -->
	<div
		class="absolute top-0 left-0 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rotate-12 border border-white/5"
	></div>
	<div
		class="absolute right-0 bottom-0 h-96 w-96 translate-x-1/3 translate-y-1/3 border border-white/5"
	></div>
	<div
		class="absolute top-0 left-0 h-px w-full bg-linear-to-r from-transparent via-secondary to-transparent opacity-30"
	></div>

	<div class="relative p2-container mx-auto">
		<div class="max-w-2xl">
			<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.2s">
				<EditableField
					fieldKey="Hero.label"
					label="Лейбл"
					value={editableText(data?.label, 'Карьера')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<span
							class="inline-flex items-center gap-2 border border-white/10 bg-white/5 px-4 py-2 text-[11px] tracking-[0.3em] text-primary-accent uppercase backdrop-blur-sm"
						>
							<span
								class="h-1.5 w-1.5 rounded-full bg-primary-accent hover:bg-primary-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-accent"
							></span>
							<RichText value={displayValue} />
						</span>
					{/snippet}
				</EditableField>
			</div>

			<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.4s">
				<EditableField
					fieldKey="Hero.title"
					label="Заголовок"
					value={editableText(data?.title, 'Строй карьеру вместе с нами')}
					{isEditable}
					onSave={(v) => saveField('title', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h1
							class="mt-6 text-page-title text-on-primary"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h1>
					{/snippet}
				</EditableField>
			</div>

			<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.6s">
				<EditableField
					fieldKey="Hero.description"
					label="Описание"
					value={editableText(
						data?.description,
						'Фабрика — это более 700 специалистов, которые создают премиальную мебель. Присоединяйтесь к команде профессионалов.'
					)}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mt-7 max-w-lg text-prose text-on-primary">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>
			</div>

			<div
				class="mt-8 flex flex-col items-stretch gap-3 opacity-0 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4"
				class:animate-fade-up={visible}
				style="animation-delay: 0.8s"
			>
				<a
					href="#vacancies"
					class="group inline-flex items-center justify-center gap-3 rounded-sm border border-primary-accent bg-primary-accent px-5 py-4 text-center text-xs tracking-[0.15em] text-on-primary-accent uppercase transition-all duration-500 hover:border-primary-accent hover:bg-primary-accent-hover hover:text-primary-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-accent sm:px-8"
				>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="Hero"
						path={['copy', 'vacanciesLinkText']}
						fallback={'Смотреть вакансии'}
						label="Смотреть вакансии"
						richText={false}
					/>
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
				<button
					class="inline-flex items-center justify-center gap-2 rounded-sm border border-white/20 px-5 py-4 text-center text-xs tracking-[0.15em] text-on-primary uppercase transition-all duration-500 hover:border-white/50 hover:text-on-primary sm:px-8"
					type="button"
					data-metrika-goal="pages_careers_hero_open"
					data-goal-action="open"
					onclick={() => {
						if (!isEditable) openPromo2Form('careers', '');
					}}
				>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="Hero"
						path={['copy', 'submitText']}
						fallback={'Отправить резюме'}
						label="Отправить резюме"
						richText={false}
					/>
				</button>
			</div>
		</div>

		<!-- Stats -->
		<div
			class="mt-12 grid grid-cols-2 gap-px border border-white/10 opacity-0 md:mt-20 md:grid-cols-4"
			class:animate-fade-up={visible}
			style="animation-delay: 1s"
		>
			{#each stats as stat, statIndex}
				<div class="flex min-w-0 flex-col gap-1.5 bg-white/5 px-4 py-4 backdrop-blur-sm sm:px-6 sm:py-5 xl:px-8">
					<span
						class="text-2xl font-light text-primary-accent-hover sm:text-3xl"
						style="font-family: var(--font-heading);"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Hero"
							path={['stats', stats.indexOf(stat), 'value']}
							fallback={stat.value}
							label="Текст"
							defaults={{ stats }}
							richText={false}
						/></span
					>
					<span class="text-xs tracking-wide wrap-break-word text-on-primary"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Hero"
							path={['stats', stats.indexOf(stat), 'label']}
							fallback={stat.label}
							label="Текст"
							defaults={{ stats }}
						/></span
					>
				</div>
			{/each}
		</div>
	</div>
</section>
