<script lang="ts">
	// Артикул: 1.19.4.2 — см. docs/architecture/component-articles-map.md
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { editableText } from '$lib/utils/editable-text';
	import { saveComponentData } from '$lib/utils/page-edit';
	import { defaultItems, type Benefit } from '../items';
	import '../../../../theme.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const items: Benefit[] = $derived(Array.isArray(data.items) ? data.items : defaultItems);

	async function save(patch: Partial<typeof data>) {
		if (!editContext) return;
		const updated = { ...data, ...patch };
		await saveComponentData(editContext, 'StoleshnicaBenefits', updated);
		data = updated;
	}

	function saveItem(index: number, key: 'title' | 'desc', value: string) {
		return save({
			items: items.map((item, i) => (i === index ? { ...item, [key]: value } : item))
		});
	}
</script>

<div class="p1-catalog-container my-section-2xs">
	<section
		class="benefits p1-surface-alt rounded-2xl"
		data-p1-theme={isLightBlock(data, 'light') ? 'light' : 'dark'}
	>
		<div class="layout grid gap-8 p-5 sm:p-8">
			<div class="min-w-0">
				<h2 class="p1-title text-section-title text-balance">
					<EditableField
						fieldKey="StoleshnicaBenefits.title"
						label="Заголовок блока"
						value={editableText(data.title, 'Работаем напрямую с поставщиками')}
						{isEditable}
						inline
						onSave={(title) => save({ title })}
					>
						{#snippet children(val)}<RichText value={val} />{/snippet}
					</EditableField>
				</h2>
				<svg
					aria-hidden="true"
					class="drawing p1-accent mt-6 w-full max-w-sm"
					viewBox="0 0 320 158"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linejoin="round"
				>
					<path
						fill="currentColor"
						fill-opacity=".09"
						fill-rule="evenodd"
						d="M22 76 202 16 298 48 118 108Z M169 49 213 34 251 47 207 62Z"
					/>
					<path d="M22 76v10l96 32 180-60V48M118 108v10M184 54l29-10 23 8M213 34v10" />
					<path
						stroke-width="1"
						opacity=".6"
						stroke-dasharray="3 4"
						d="M118 121v30M298 62v29M22 90v29"
					/>
					<path
						stroke-width="1"
						d="M115 144 301 82M19 110l96 32M114 138l8 10M294 78l8 10M18 116l8-10"
					/>
					<g stroke-width="1" opacity=".6">
						<path d="M52 80l72-24 47 16-72 24zM88 68l47 16M76 88l72-24" />
						<ellipse cx="82" cy="78" rx="12" ry="4" /><ellipse cx="117" cy="66" rx="10" ry="3" />
						<ellipse cx="106" cy="86" rx="9" ry="3" /><ellipse cx="141" cy="74" rx="13" ry="4" />
					</g>
				</svg>
			</div>
			<ol class="p1-title min-w-0">
				{#each items as item, i}
					<li class="flex gap-4 py-6 first:pt-0 last:pb-0">
						<span aria-hidden="true" class="p1-accent text-card-title tabular-nums"
							>{String(i + 1).padStart(2, '0')}</span
						>
						<div class="min-w-0">
							<h3 class="p1-title-sub text-card-title">
								<EditableField
									fieldKey={`StoleshnicaBenefits.items.${i}.title`}
									label="Название преимущества"
									value={item.title ?? ''}
									{isEditable}
									inline
									richText={false}
									onSave={(v) => saveItem(i, 'title', v)}
								>
									{#snippet children(val)}{val}{/snippet}
								</EditableField>
							</h3>
							<div class="p1-body mt-2 text-prose">
								<EditableField
									fieldKey={`StoleshnicaBenefits.items.${i}.desc`}
									label="Описание преимущества"
									value={item.desc ?? ''}
									{isEditable}
									inline
									richText={false}
									onSave={(v) => saveItem(i, 'desc', v)}
								>
									{#snippet children(val)}{val}{/snippet}
								</EditableField>
							</div>
						</div>
					</li>
				{/each}
			</ol>
		</div>
	</section>
</div>

<style>
	.benefits {
		container-type: inline-size;
		overflow-wrap: anywhere;
	}
	li + li {
		border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);
	}
	.drawing {
		max-height: 9rem;
	}
	@container (min-width: 46rem) {
		.layout {
			grid-template-columns: 2fr 3fr;
			gap: 6%;
			padding: 3rem;
		}
		.drawing {
			max-height: none;
		}
	}
</style>
