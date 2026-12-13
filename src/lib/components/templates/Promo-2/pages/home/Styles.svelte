<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.1.2.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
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
		await saveComponentData(editContext, 'HomeStyles', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	const defaultStyles = [
		{
			title: 'Современный',
			description: 'Чистые линии, минималистичные формы и функциональность мебели',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/legacy/zovtop/stiles/sovremjknvndgvhj.jpg'
		},
		{
			title: 'Классический',
			description: 'Элегантность мебельных традиций с вниманием к каждой детали фасада',
			image:
				'https://storage.yandexcloud.net/leget-main/templates/promo-2/a0b0ebe5383d7e4155876b5294adaa3094b26fda62cfddefbf5265b5664c0a36.webp'
		},
		{
			title: 'Лофт',
			description: 'Индустриальный шик: бетон, металл и брутальные формы для смелых интерьеров',
			image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/legacy/zovtop/stiles/loftelkjbngrtobnhekrjthbn.jpg'
		}
	];

	const styles = $derived(
		Array.isArray(data?.styles)
			? (data.styles as { title: string; description: string; image: string }[])
			: defaultStyles
	);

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

<section class="relative z-10 mt-10 sm:mt-16 lg:mt-48" bind:this={sectionEl}>
	<div class="p2-container mx-auto">
		<!-- Section Header -->
		<div class="mb-8 flex flex-col items-start justify-between gap-4 sm:mb-12 sm:gap-6 md:flex-row md:items-end">
			<div class="min-w-0 opacity-0 transition-all duration-700" use:reveal={"animate-fade-up"}>
				<EditableField
					fieldKey="HomeStyles.label"
					label="Лейбл"
					value={editableText(data?.label, 'Коллекции')}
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
					fieldKey="HomeStyles.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Найдите свой стиль')}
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

			<a
				href={String(data?.allLink ?? '/styles')}
				class="group inline-flex min-h-11 items-center gap-2 py-2 text-sm text-secondary transition-colors duration-300 hover:text-secondary"
			>
				<EditableField
					fieldKey="HomeStyles.allLinkText"
					label="Текст ссылки"
					value={editableText(data?.allLinkText, 'Все стили')}
					{isEditable}
					onSave={(v) => saveField('allLinkText', v)}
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
		</div>

		<!-- Styles Grid -->
		<div class="grid gap-6 md:grid-cols-3">
			{#each styles as style, i}
				<a
					href={String(data?.allLink ?? '/styles')}
					class="styles-card group relative min-w-0 overflow-hidden shadow-card transition-all duration-500 hover:-translate-y-1 hover:shadow-elevated"
					style="animation-delay: {0.2 + i * 0.15}s"
				>
					<!-- Image -->
					<div class="relative aspect-[4/3] overflow-hidden">
						<ImageFallback
							imagePath={['styles', i, 'image']}
							imageDefaults={{ styles }}
							loading="lazy"
							src={style.image}
							alt={style.title}
							class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
						/>
						<div
							class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
						></div>
					</div>

					<!-- Content -->
					<div class="p-5 sm:p-6 lg:p-8">
						<h3
							class="text-subsection-title wrap-break-word"
							style="font-family: var(--font-heading);"
						>
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="HomeStyles"
								path={['styles', styles.indexOf(style), 'title']}
								fallback={style.title}
								label="Заголовок"
								defaults={{ styles }}
								richText={false}
							/>
						</h3>
						<p class="mt-2 text-prose wrap-break-word">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="HomeStyles"
								path={['styles', styles.indexOf(style), 'description']}
								fallback={style.description}
								label="Описание"
								defaults={{ styles }}
								richText={false}
								multiline
							/>
						</p>
					</div>
				</a>
			{/each}
		</div>
	</div>
</section>

<style>
	.styles-card {
		border: 0;
		background: var(--ds-color-surface-card);
		color: var(--ds-contrast-card-copy);
	}

	.styles-card:hover,
	.styles-card:focus-visible {
		background: var(--ds-color-primary);
		color: var(--ds-contrast-primary-copy);
	}

	.styles-card:focus-visible {
		outline: 2px solid var(--ds-c-accent-text);
		outline-offset: 3px;
	}
</style>
