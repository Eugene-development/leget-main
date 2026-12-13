<script lang="ts">
	// Артикул: 1.19.4.3 — см. docs/architecture/component-articles-map.md
	import Kitchen from './Kitchen.svelte';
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

	let selected = $state(0);
	const current = $derived(items[selected] ? selected : 0);
	const panel = $props.id();
</script>

<div class="p1-catalog-container my-section-2xs">
	<section
		class="panorama p1-surface-alt rounded-2xl p-4 sm:p-8"
		data-p1-theme={isLightBlock(data, 'light') ? 'light' : 'dark'}
	>
		<header class="mx-auto mb-6 max-w-3xl text-center">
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
		</header>
		<div class="p1-accent overflow-hidden rounded-xl">
			<Kitchen detail={items[current]?.icon ?? (items.length ? 'surface' : undefined)} />
		</div>
		{#if isEditable}
			<div class="choices mt-6">
				{#each items as item, i}
					<div class="p1-title min-w-0">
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
				{/each}
			</div>
		{:else if items.length}
			<div class="choices p1-title mt-4" role="group" aria-label="Преимущества">
				{#each items as item, i}
					<button
						type="button"
						class="rounded-lg px-3 py-3 text-base font-semibold"
						aria-pressed={i === current}
						aria-controls={panel}
						data-goal-ignore="Выбор детали на иллюстрации преимуществ"
						onclick={() => (selected = i)}>{item.title}</button
					>
				{/each}
			</div>
			<div
				id={panel}
				aria-live="polite"
				aria-atomic="true"
				class="p1-body mx-auto mt-5 max-w-2xl text-center text-prose text-balance"
			>
				{#each items as item, i}
					<p hidden={current !== i}>{item.desc ?? ''}</p>
				{/each}
			</div>
		{/if}
	</section>
</div>

<style>
	.panorama {
		overflow-wrap: anywhere;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: 0.5rem;
	}
	button {
		cursor: pointer;
		border: 1px solid color-mix(in srgb, currentColor 22%, transparent);
	}
	button:hover,
	button:focus-visible {
		border-color: currentColor;
	}
	button[aria-pressed='true'] {
		background: var(--color-brand-600);
		color: var(--color-on-accent);
		border-color: transparent;
	}
</style>
