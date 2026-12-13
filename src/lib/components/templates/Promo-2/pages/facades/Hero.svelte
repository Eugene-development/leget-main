<script lang="ts">
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.5.1.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	const defaultImage =
		'https://storage.yandexcloud.net/leget-main/templates/promo-2/actions-furniture-fronts.webp';
	const image = $derived(String(data?.image ?? defaultImage));
	let visible = $state(false);

	onMount(() => {
		visible = true;
	});
</script>

<section class="relative min-h-hero-fold overflow-hidden bg-primary">
	<div class="absolute inset-0">
		<ImageFallback
			imagePath={['image']}
			src={image}
			alt="Мебельные фасады"
			class="h-full w-full object-cover transition-transform duration-[2s] {image === defaultImage
				? 'max-md:object-[80%_center]'
				: ''} {visible ? 'scale-105' : ''}"
		/>
		<div class="absolute inset-0 bg-linear-to-r from-primary/95 via-primary/70 to-primary/30"></div>
	</div>

	<div class="relative z-10 flex min-h-hero-fold items-center py-14 sm:py-20 sm:pb-28">
		<div class="p2-container mx-auto w-full">
			<div class="max-w-2xl">
				<!-- Label -->
				<div class="mb-6 opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.3s">
					<EditableField
						fieldKey="Hero.label"
						label="Лейбл"
						value={editableText(data?.label, 'Материалы')}
						{isEditable}
						onSave={(v) => saveField('label', v)}
					>
						{#snippet children(displayValue)}
							<span
								class="inline-flex items-center gap-2 border border-white/20 bg-white/5 px-4 py-2 text-[11px] tracking-[0.25em] text-white/70 uppercase backdrop-blur-sm"
							>
								<RichText value={displayValue} />
							</span>
						{/snippet}
					</EditableField>
				</div>

				<!-- Heading -->
				<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.5s">
					<EditableField
						fieldKey="Hero.title"
						label="Заголовок"
						value={editableText(data?.title, 'Фасад это лицо вашей мебели')}
						{isEditable}
						onSave={(v) => saveField('title', v)}
						class="block"
					>
						{#snippet children(displayValue)}
							<h1
								class="text-page-title text-white"
								style="font-family: var(--font-heading);"
							>
								<RichText value={displayValue} />
							</h1>
						{/snippet}
					</EditableField>
				</div>

				<!-- Description -->
				<div class="opacity-0" class:animate-fade-up={visible} style="animation-delay: 0.7s">
					<EditableField
						fieldKey="Hero.description"
						label="Описание"
						value={editableText(
							data?.description,
							'Фасады задают характер вашего домашнего интерьера.'
						)}
						{isEditable}
						multiline
						onSave={(v) => saveField('description', v)}
						class="block"
					>
						{#snippet children(displayValue)}
							<p class="mt-8 max-w-xl text-prose text-white/70">
								<RichText value={displayValue} />
							</p>
						{/snippet}
					</EditableField>
				</div>

				<div class="mt-8 opacity-0 sm:mt-10" class:animate-fade-up={visible} style="animation-delay: 0.9s">
					<a
						href="#facades-catalog"
						class="group inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-sm border border-secondary bg-secondary px-5 py-4 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-transparent sm:w-auto sm:px-8"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Hero"
							path={['copy', 'moreText']}
							fallback={'Узнать больше'}
							label="Узнать больше"
							richText={false}
						/>
						<svg
							class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-y-1"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="1.5"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3"
							/>
						</svg>
					</a>
				</div>
			</div>
		</div>
	</div>

	<!-- Scroll Indicator -->
	<div
		class="absolute bottom-10 left-1/2 hidden -translate-x-1/2 opacity-0 sm:block"
		class:animate-fade-in={visible}
		style="animation-delay: 1.3s"
	>
		<div class="flex flex-col items-center gap-2">
			<span class="text-[10px] tracking-[0.3em] text-white/50 uppercase"
				><ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Hero"
					path={['copy', 'scrollHint']}
					fallback={'Вниз'}
					label="Вниз"
				/></span
			>
			<div class="h-10 w-px bg-gradient-to-b from-white/50 to-transparent"></div>
		</div>
	</div>
</section>
