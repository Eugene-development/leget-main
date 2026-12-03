<script lang="ts">
	// Артикул: 1.32.2.2 — см. docs/architecture/component-articles-map.md
	import { editableText } from '$lib/utils/editable-text';
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { universityJournal as defaults } from '../../content';
	import { reveal } from '../../reveal';
	import '../../../../theme.css';
	let {
		data = $bindable({}),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();
	const isLight = $derived(isLightBlock(data, 'light'));
	const notes = $derived(
		Array.isArray(data.notes) ? (data.notes as typeof defaults.notes) : defaults.notes
	);
	const slugs = ['design-planning', 'furniture-storage', 'renovation-plan'];
	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'UniversityJournal', updated);
		data = updated;
	}
	async function saveNote(index: number, field: string, value: string) {
		await saveField(
			'notes',
			notes.map((item, i) => (i === index ? { ...item, [field]: value } : item))
		);
	}
</script>

{#snippet field(key: 'title' | 'description')}
	<EditableField
		fieldKey="UniversityJournal.{key}"
		label={key === 'title' ? 'Заголовок' : 'Описание'}
		value={editableText(data[key], defaults[key])}
		{isEditable}
		inline
		onSave={(v) => saveField(key, v)}
		>{#snippet children(value)}<RichText {value} />{/snippet}</EditableField
	>
{/snippet}
{#snippet noteField(index: number, key: keyof (typeof defaults.notes)[number])}
	<EditableField
		fieldKey="UniversityJournal.notes.{index}.{key}"
		label={{
			category: 'Дисциплина',
			title: 'Название заметки',
			intro: 'Вступление',
			text: 'Текст заметки'
		}[key]}
		value={notes[index][key]}
		{isEditable}
		inline
		onSave={(v) => saveNote(index, key, v)}
		>{#snippet children(value)}<RichText {value} />{/snippet}</EditableField
	>
{/snippet}

<section
	id="university-reading"
	class="uj2 p1-surface-alt"
	data-p1-theme={isLight ? 'light' : 'dark'}
	aria-label="Учебные заметки"
>
	<div class="uj2-wrap">
		<header class="uj2-head uj2-reveal" use:reveal={!isEditable}>
			<h2 class="uj2-title p1-title">{@render field('title')}</h2>
			<p class="uj2-lead p1-body">{@render field('description')}</p>
		</header>

		<ol class="uj2-grid">
			{#each notes as note, i}
				<li
					class="uj2-card uj2-reveal"
					class:is-link={!isEditable}
					style:--i={i + 1}
					use:reveal={!isEditable}
				>
					<div class="uj2-card-top">
						<span class="uj2-chip">{@render noteField(i, 'category')}</span>
						<span class="uj2-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
					</div>
					<h3 class="uj2-card-title p1-title">{@render noteField(i, 'title')}</h3>
					<p class="uj2-card-intro p1-body">{@render noteField(i, 'intro')}</p>
					<div class="uj2-card-foot">
						{#if isEditable}
							<details class="uj2-reading" open>
								<summary class="p1-title">Текст заметки</summary>
								<div class="uj2-reading-text p1-body">{@render noteField(i, 'text')}</div>
							</details>
						{:else}
							<a class="uj2-link" href="/university/learn/{slugs[i] ?? slugs[0]}">
								Изучить тему и пройти тест
								<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"
									><path
										d="M5 12h14M13 6l6 6-6 6"
										stroke="currentColor"
										stroke-width="1.6"
										stroke-linecap="round"
										stroke-linejoin="round"
									/></svg
								>
							</a>
						{/if}
					</div>
				</li>
			{/each}
		</ol>
	</div>
</section>

<style>
	/* Цвета, радиусы, тени и движение — роли темы Promo-1 и токены дизайн-системы. */
	.uj2 {
		--uj2-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		padding: 96px 0;
		color: var(--p1-title);
		scroll-margin-top: calc(var(--header-h, 100px) + 24px);
	}
	.uj2-wrap {
		width: min(100% - 96px, 1280px);
		margin-inline: auto;
		display: grid;
		gap: 40px;
	}

	/* Смысловой блок 1: вводная — отдельная мягкая плашка. */
	.uj2-head {
		display: grid;
		grid-template-columns: 1.2fr 1fr;
		align-items: end;
		gap: 24px 72px;
		padding: 40px 44px;
		background: var(--p1-surface);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
	}
	h2.uj2-title {
		margin: 0;
		font-size: var(--ds-font-section-title-size);
		text-wrap: balance;
		max-width: 18ch;
	}
	.uj2-lead {
		margin: 0;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
		max-width: 46ch;
	}

	/* Смысловой блок 2: заметки — по карточке на тему. */
	.uj2-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.uj2-card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 32px 30px 28px;
		background: var(--p1-card);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
		box-shadow: var(--ds-shadow-card);
		transition:
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.uj2-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 6px;
	}
	.uj2-chip {
		display: inline-flex;
		padding: 6px 14px;
		border-radius: var(--ds-radius-full);
		background: var(--uj2-wash);
		color: var(--p1-accent);
		font-size: 13px;
		line-height: 1.3;
	}
	.uj2-num {
		font-family: var(--ds-font-heading-sub);
		font-size: 14px;
		color: var(--p1-muted);
		font-variant-numeric: tabular-nums;
	}
	h3.uj2-card-title {
		margin: 0;
		font-size: var(--ds-font-card-title-size);
		text-wrap: balance;
	}
	.uj2-card-intro {
		margin: 0;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}
	.uj2-card-foot {
		margin-top: auto;
		padding-top: 18px;
		border-top: 1px solid var(--p1-line);
	}

	/* Кликабельное: вся карточка ведёт по ссылке, подъём только у неё. */
	.uj2-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 20px;
		line-height: 1.35;
		border-radius: var(--ds-radius-full);
		background: var(--uj2-wash);
		color: var(--p1-accent);
		font-size: 14px;
		text-decoration: none;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.uj2-link::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	.uj2-card.is-link .uj2-link::after {
		border-radius: var(--ds-radius-3xl);
	}
	.uj2-link svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.uj2-card.is-link:hover,
	.uj2-card.is-link:focus-within {
		transform: translateY(-4px);
		box-shadow: var(--p1-shadow);
		border-color: color-mix(in oklab, var(--p1-accent) 35%, var(--p1-line));
	}
	.uj2-card.is-link:hover .uj2-link,
	.uj2-card.is-link:focus-within .uj2-link {
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
	}
	.uj2-card.is-link:hover .uj2-link svg,
	.uj2-card.is-link:focus-within .uj2-link svg {
		transform: translateX(3px);
	}
	.uj2-link:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}

	/* Режим редактора: полный текст заметки раскрывается внутри карточки. */
	.uj2-reading summary {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 16px;
		border-radius: var(--ds-radius-full);
		background: var(--uj2-wash);
		cursor: pointer;
		list-style: none;
		font-size: 13px;
		transition: background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.uj2-reading summary::-webkit-details-marker {
		display: none;
	}
	.uj2-reading summary:hover {
		background: color-mix(in oklab, var(--p1-accent) 20%, transparent);
	}
	.uj2-reading summary:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}
	.uj2-reading-text {
		padding-top: 14px;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}

	/* Появление: сдвиг снизу, карточки по очереди. */
	.uj2-reveal:global(.is-armed) {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 600ms var(--ds-motion-ease),
			transform 600ms var(--ds-motion-ease),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
		transition-delay: calc(var(--i, 0) * 90ms);
	}
	.uj2-reveal:global(.is-armed.is-shown) {
		opacity: 1;
		transform: none;
	}
	/* После появления подъём при наведении — без задержки очереди. */
	.uj2-card.is-link:global(.is-armed.is-shown):hover,
	.uj2-card.is-link:global(.is-armed.is-shown):focus-within {
		transform: translateY(-4px);
		transition-delay: 0s;
	}

	@media (max-width: 1023px) {
		.uj2-wrap {
			width: calc(100% - 48px);
		}
		.uj2-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 700px) {
		.uj2 {
			padding: 56px 0;
		}
		.uj2-wrap {
			width: calc(100% - 32px);
			gap: 20px;
		}
		.uj2-head {
			grid-template-columns: 1fr;
			padding: 28px 24px;
			border-radius: var(--ds-radius-2xl);
		}
		.uj2-grid {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.uj2-card {
			padding: 26px 22px 22px;
			border-radius: var(--ds-radius-2xl);
		}
		.uj2-card.is-link .uj2-link::after {
			border-radius: var(--ds-radius-2xl);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.uj2-card,
		.uj2-link,
		.uj2-link svg,
		.uj2-reading summary {
			transition: none;
		}
		.uj2-card.is-link:hover,
		.uj2-card.is-link:focus-within {
			transform: none;
		}
	}
</style>
