<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { untrack } from 'svelte';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import V1 from './v1/Styles.svelte';
	import V2 from './v2/Styles.svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		componentId = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		componentId?: string | null;
		isEditable?: boolean;
	} = $props();

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Styles', updated);
		data = updated;
	}

	let selectedVersion = $state(untrack(() => data?.stylesVersion) ?? 'v1');
	const Layout = $derived(selectedVersion === 'v2' ? V2 : V1);
	const href = $derived(String(data?.allLink ?? '/styles'));

	const defaultStyles = [
		{
			title: 'Современный',
			description:
				'Гладкие фасады без ручек и встроенная техника создают единую линию. За фасадами скрыты вместительные ящики для посуды и утвари.',
			image:
				'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-modern-20261213.webp'
		},
		{
			title: 'Классический',
			description:
				'Симметричные витрины и рамочные фасады задают ритм кухни. Тонкая фрезеровка и латунные ручки подчёркивают изящные линии мебели.',
			image:
				'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-classic-20261213.webp'
		},
		{
			title: 'Лофт',
			description:
				'Фасады под бетон и открытые полки на стальном каркасе придают кухне индустриальный характер. Тёплые оттенки дерева смягчают холодный блеск металла.',
			image:
				'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-loft-20261213.webp'
		}
	];

	const styles = $derived(
		Array.isArray(data?.styles)
			? (data.styles as { title: string; description: string; image: string }[])
			: defaultStyles
	);
</script>

{#snippet photo(i: number)}
	<ImageFallback
		imagePath={['styles', i, 'image']}
		imageDefaults={{ styles }}
		loading="lazy"
		src={styles[i].image}
		alt={styles[i].title}
		class={selectedVersion === 'v2'
			? 'h-full w-full object-cover'
			: 'h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105'}
	/>
{/snippet}
{#snippet title(i: number)}
	<ContentText
		bind:data
		{editContext}
		{isEditable}
		componentType="Styles"
		path={['styles', i, 'title']}
		fallback={styles[i].title}
		label="Заголовок"
		defaults={{ styles }}
		richText={false}
	/>
{/snippet}
{#snippet description(i: number)}
	<ContentText
		bind:data
		{editContext}
		{isEditable}
		componentType="Styles"
		path={['styles', i, 'description']}
		fallback={styles[i].description}
		label="Описание"
		defaults={{ styles }}
		richText={false}
		multiline
	/>
{/snippet}

{#if selectedVersion !== 'disabled' || isEditable}
	<section
		class={[
			'relative z-10',
			selectedVersion === 'v2' ? 'py-10 sm:py-14 lg:py-24' : 'mt-10 sm:mt-16 lg:mt-48',
			{ 'opacity-40': selectedVersion === 'disabled' }
		]}
	>
		{#if selectedVersion === 'v2'}
			<div
				class="collection-art pointer-events-none absolute inset-0 -z-10 overflow-hidden"
				aria-hidden="true"
			>
				{#each ['top-0 right-0', 'bottom-0 left-0 rotate-180'] as position}
					<svg class={['absolute w-3/4 text-accent', position]} viewBox="0 0 1000 480" fill="none">
						<path
							d="M140 0H1000V430C665 400 720 110 420 104Q250 100 140 0Z"
							fill="currentColor"
							opacity=".12"
						/>
						{#each { length: 18 } as _, i}
							<path
								d={`M${30 + i * 22} -20 C330 ${380 - i * 16} 640 ${-180 + i * 15} 1040 ${360 - i * 6}`}
								stroke="currentColor"
								stroke-opacity=".48"
								vector-effect="non-scaling-stroke"
							/>
						{/each}
					</svg>
				{/each}
			</div>
		{/if}
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="Styles"
			resetId={componentId}
			versions={['v1', 'v2']}
			title="Стили"
			bind:selectedVersion
		/>
		<div class="p2-container mx-auto">
			<!-- Section Header -->
			<div
				class="mb-8 flex flex-col items-start justify-between gap-4 sm:mb-12 sm:gap-6 md:flex-row md:items-end"
			>
				<div class="min-w-0 opacity-0 transition-all duration-700" use:reveal={'animate-fade-up'}>
					<EditableField
						fieldKey="Styles.label"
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
						fieldKey="Styles.heading"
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
					{href}
					class={[
						'group inline-flex items-center transition-colors duration-300',
						selectedVersion === 'v2'
							? 'min-h-12 max-w-full shrink-0 justify-center gap-4 rounded-lg bg-action px-6 py-3 text-base font-semibold wrap-anywhere text-on-action hover:bg-action-hover hover:text-on-action-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-text active:bg-action-active active:text-on-action-active md:max-w-[45%]'
							: 'min-h-11 gap-2 py-2 text-sm text-secondary hover:text-secondary'
					]}
				>
					<EditableField
						fieldKey="Styles.allLinkText"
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
						class={[
							'shrink-0 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:translate-x-1',
							selectedVersion === 'v2' ? 'size-5' : 'size-4'
						]}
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

			<Layout count={styles.length} {href} {photo} {title} {description} />
		</div>
	</section>
{/if}

<style>
	.collection-art {
		background: linear-gradient(
			125deg,
			var(--ds-color-surface-warm),
			color-mix(in srgb, var(--ds-color-accent) 12%, var(--ds-color-surface)) 54%,
			var(--ds-color-surface-warm)
		);
	}
</style>
