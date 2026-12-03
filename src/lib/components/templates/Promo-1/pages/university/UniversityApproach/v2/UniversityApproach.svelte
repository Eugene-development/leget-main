<script lang="ts">
	// Артикул: 1.32.3.2 — см. docs/architecture/component-articles-map.md
	import { editableText } from '$lib/utils/editable-text';
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { isLightBlock } from '$lib/utils/block-theme';
	import UniversityMark from '../../UniversityMark.svelte';
	import { universityApproach as defaults } from '../../content';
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
	const principles = $derived(
		Array.isArray(data.principles)
			? (data.principles as typeof defaults.principles)
			: defaults.principles
	);
	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'UniversityApproach', updated);
		data = updated;
	}
	async function savePrinciple(index: number, field: string, value: string) {
		await saveField(
			'principles',
			principles.map((item, i) => (i === index ? { ...item, [field]: value } : item))
		);
	}
</script>

{#snippet field(key: 'title' | 'text' | 'linkText')}
	<EditableField
		fieldKey="UniversityApproach.{key}"
		label={{ title: 'Заголовок', text: 'Описание', linkText: 'Текст ссылки' }[key]}
		value={editableText(data[key], defaults[key])}
		{isEditable}
		inline
		onSave={(v) => saveField(key, v)}
		>{#snippet children(value)}<RichText {value} />{/snippet}</EditableField
	>
{/snippet}
{#snippet principleField(index: number, key: 'title' | 'text')}
	<EditableField
		fieldKey="UniversityApproach.principles.{index}.{key}"
		label={key === 'title' ? 'Принцип' : 'Описание принципа'}
		value={principles[index][key]}
		{isEditable}
		inline
		onSave={(v) => savePrinciple(index, key, v)}
		>{#snippet children(value)}<RichText {value} />{/snippet}</EditableField
	>
{/snippet}

<section
	class="ua2 p1-surface-alt"
	data-p1-theme={isLight ? 'light' : 'dark'}
	aria-label="Об Университете"
>
	<div class="ua2-wrap">
		<!-- Смысловой блок 1: позиция Университета. -->
		<div class="ua2-statement ua2-reveal" use:reveal={!isEditable}>
			<span class="ua2-mark-wrap"><UniversityMark class="ua2-mark" /></span>
			<h2 class="ua2-title p1-title">{@render field('title')}</h2>
			<p class="ua2-lead p1-body">{@render field('text')}</p>
		</div>

		<!-- Смысловой блок 2: принципы и возврат к дисциплинам. -->
		<div class="ua2-side">
			<ol class="ua2-principles">
				{#each principles as _, i}
					<li class="ua2-principle ua2-reveal" style:--i={i + 1} use:reveal={!isEditable}>
						<span class="ua2-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
						<div class="ua2-principle-body">
							<div class="ua2-principle-title p1-title rich-text-heading">
								{@render principleField(i, 'title')}
							</div>
							<div class="ua2-principle-text p1-body">{@render principleField(i, 'text')}</div>
						</div>
					</li>
				{/each}
			</ol>
			<div class="ua2-reveal" style:--i={principles.length + 1} use:reveal={!isEditable}>
				<a href="#university-disciplines" class="ua2-link">
					{@render field('linkText')}
					<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"
						><path
							d="M12 19V5M6 11l6-6 6 6"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linecap="round"
							stroke-linejoin="round"
						/></svg
					>
				</a>
			</div>
		</div>
	</div>
</section>

<style>
	/* Цвета, радиусы, тени и движение — роли темы Promo-1 и токены дизайн-системы. */
	.ua2 {
		--ua2-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		padding: 96px 0;
		color: var(--p1-title);
	}
	.ua2-wrap {
		width: min(100% - 96px, 1280px);
		margin-inline: auto;
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		align-items: start;
		gap: 24px;
	}

	/* Позиция */
	.ua2-statement {
		display: grid;
		gap: 20px;
		padding: 48px 44px;
		background: var(--p1-surface);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
	}
	.ua2-mark-wrap {
		display: inline-grid;
		place-items: center;
		width: 72px;
		height: 72px;
		border-radius: var(--ds-radius-2xl);
		background: var(--ua2-wash);
		color: var(--p1-accent);
	}
	.ua2-mark-wrap :global(.ua2-mark) {
		width: 40px;
		height: 40px;
	}
	h2.ua2-title {
		margin: 8px 0 0;
		font-size: var(--ds-font-section-title-size);
		text-wrap: balance;
		max-width: 16ch;
	}
	.ua2-lead {
		margin: 0;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
		max-width: 48ch;
	}

	/* Принципы */
	.ua2-side {
		display: grid;
		gap: 16px;
	}
	.ua2-principles {
		display: grid;
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ua2-principle {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 20px;
		padding: 28px 30px;
		background: var(--p1-card);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
		box-shadow: var(--ds-shadow-card);
	}
	.ua2-num {
		display: inline-grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: var(--ds-radius-full);
		background: var(--ua2-wash);
		color: var(--p1-accent);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.ua2-principle-body {
		display: grid;
		gap: 6px;
		align-content: center;
	}
	.ua2-principle-title {
		font-size: 17px;
		font-weight: var(--ds-font-heading-sub-weight);
	}
	.ua2-principle-text {
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}

	/* Кликабельное: ссылка-пилюля к дисциплинам. */
	.ua2-link {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		padding: 12px 22px;
		border-radius: var(--ds-radius-full);
		background: var(--ua2-wash);
		color: var(--p1-accent);
		font-size: 14px;
		text-decoration: none;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.ua2-link svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.ua2-link:hover,
	.ua2-link:focus-visible {
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
		box-shadow: var(--ds-shadow-soft);
		transform: translateY(-2px);
	}
	.ua2-link:hover svg,
	.ua2-link:focus-visible svg {
		transform: translateY(-3px);
	}
	.ua2-link:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}

	/* Появление: сдвиг снизу, принципы по очереди. */
	.ua2-reveal:global(.is-armed) {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 600ms var(--ds-motion-ease),
			transform 600ms var(--ds-motion-ease);
		transition-delay: calc(var(--i, 0) * 90ms);
	}
	.ua2-reveal:global(.is-armed.is-shown) {
		opacity: 1;
		transform: none;
	}

	@media (max-width: 1023px) {
		.ua2-wrap {
			width: calc(100% - 48px);
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 700px) {
		.ua2 {
			padding: 56px 0;
		}
		.ua2-wrap {
			width: calc(100% - 32px);
			gap: 16px;
		}
		.ua2-statement {
			padding: 30px 22px;
			border-radius: var(--ds-radius-2xl);
		}
		.ua2-mark-wrap {
			width: 60px;
			height: 60px;
		}
		.ua2-principle {
			gap: 14px;
			padding: 22px 20px;
			border-radius: var(--ds-radius-2xl);
		}
		.ua2-num {
			width: 38px;
			height: 38px;
		}
		.ua2-link {
			width: 100%;
			justify-content: space-between;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ua2-link,
		.ua2-link svg {
			transition: none;
		}
		.ua2-link:hover,
		.ua2-link:focus-visible,
		.ua2-link:hover svg,
		.ua2-link:focus-visible svg {
			transform: none;
		}
	}
</style>
