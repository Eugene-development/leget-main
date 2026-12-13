<script lang="ts">
	// Артикул: 1.19.6.2 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import EditableField from '$lib/components/EditableField.svelte';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { editableText } from '$lib/utils/editable-text';
	import { saveComponentData } from '$lib/utils/page-edit';
	import { defaultServices } from '../services';
	import '../../../../theme.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const services: typeof defaultServices = $derived(
		Array.isArray(data.services) ? data.services : defaultServices
	);

	async function save(field: 'title' | 'desc', value: string, index?: number) {
		if (!editContext) return;
		const updated =
			index === undefined
				? { ...data, title: value }
				: {
						...data,
						services: services.map((item, i) => (i === index ? { ...item, [field]: value } : item))
					};
		await saveComponentData(editContext, 'StoleshnicaServices', updated);
		data = updated;
	}
</script>

{#snippet text(field: 'title' | 'desc', label: string, value: string, index?: number)}
	<EditableField
		fieldKey={`StoleshnicaServices.${index === undefined ? '' : 'services.' + index + '.'}${field}`}
		{label}
		{value}
		{isEditable}
		inline
		richText={false}
		onSave={(next) => save(field, next, index)}
	>
		{#snippet children(content)}{content}{/snippet}
	</EditableField>
{/snippet}

<div class="p1-catalog-container my-section-2xs">
	<section
		class="services p1-surface-alt rounded-2xl"
		data-p1-theme={isLightBlock(data, 'light') ? 'light' : 'dark'}
	>
		<div class="layout grid gap-6">
			<header class="flex flex-col justify-between gap-6">
				<h2 class="p1-title text-section-title text-balance">
					{@render text('title', 'Заголовок', editableText(data.title, 'Что входит в стоимость'))}
				</h2>
				<svg
					class="p1-accent hidden w-full max-w-80"
					aria-hidden="true"
					viewBox="0 0 300 154"
					fill="none"
					stroke="currentColor"
					stroke-linejoin="round"
					stroke-width="1.5"
				>
					<g transform="matrix(1 -.27 .68 .45 14 76)">
						<rect width="210" height="90" rx="4" fill="currentColor" fill-opacity=".08" />
						<rect x="22" y="21" width="56" height="54" rx="8" />
						<circle cx="50" cy="11" r="3" />
						<rect x="130" y="14" width="62" height="62" rx="3" />
						<circle cx="146" cy="31" r="10" /><circle cx="175" cy="31" r="12" />
						<circle cx="146" cy="59" r="12" /><circle cx="175" cy="59" r="9" />
						<path d="M0 -8v-18M210 -8v-18M0 -18H210M-3 -14l6 -8M207 -14l6 -8" />
					</g>
					<path d="M14 76v10l61.2 40.5 210-56.7v-10M75.2 116.5v10" />
					<path stroke-dasharray="3 4" d="M75 132v15M285 75v15M75 141l210-56.7" />
				</svg>
			</header>
			<ol>
				{#each services as service, i}
					<li class="p1-border flex gap-4 border-b py-5 first:pt-0 last:border-0 last:pb-0">
						<span
							aria-hidden="true"
							class="p1-accent p1-surface grid size-10 shrink-0 place-items-center rounded-full font-semibold tabular-nums"
							>{String(i + 1).padStart(2, '0')}</span
						>
						<div class="min-w-0">
							<h3 class="p1-title p1-title-sub text-card-title">
								{@render text('title', 'Название услуги', editableText(service.title), i)}
							</h3>
							<p class="p1-body mt-1 text-prose">
								{@render text('desc', 'Описание услуги', editableText(service.desc), i)}
							</p>
						</div>
					</li>
				{/each}
			</ol>
		</div>
	</section>
</div>

<style>
	.services {
		container-type: inline-size;
		padding: clamp(1rem, 3vw, 2.5rem);
		overflow-wrap: anywhere;
	}
	@container (min-width: 40rem) {
		.layout {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
			gap: 8%;
		}
		svg {
			display: block;
		}
	}
</style>
