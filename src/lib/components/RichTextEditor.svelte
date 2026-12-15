<script lang="ts">
	import { onMount } from 'svelte';
	import type { Editor } from '@tiptap/core';
	import {
		editorContent,
		FONT_SIZE_MAX,
		FONT_SIZE_MIN,
		FONT_SIZES,
		LINE_HEIGHTS,
		normalizeFontSize,
		normalizeLineHeight,
		parseFontSizeInput,
		serializeRichText
	} from '$lib/utils/rich-text';

	let {
		value,
		label,
		legacyHtml = false,
		defaultFontSize,
		fillHeight = false,
		disabled = false,
		autofocus = true,
		invalid = false,
		describedBy,
		onchange
	}: {
		value: string;
		label: string;
		legacyHtml?: boolean;
		defaultFontSize?: string;
		fillHeight?: boolean;
		disabled?: boolean;
		autofocus?: boolean;
		invalid?: boolean;
		describedBy?: string;
		onchange: (value: string) => void;
	} = $props();
	let element: HTMLDivElement;
	let editor = $state.raw<Editor | null>(null);
	let revision = $state(0);
	let loadError = $state('');
	let customSizeInput = $state('');
	let isEditingCustomSize = $state(false);
	let customSizeDirty = false;
	const selectedSize = $derived.by(() => {
		revision;
		if (!editor) return '';
		const { doc, selection } = editor.state;
		if (editor.isEmpty) return normalizeFontSize(editor.getAttributes('fontSize').size) ?? '';
		const { from, to } = selection.empty ? { from: 0, to: doc.content.size } : selection;
		const sizes = new Set<string>();
		doc.nodesBetween(from, to, (node) => {
			if (node.isText)
				sizes.add(
					normalizeFontSize(node.marks.find((mark) => mark.type.name === 'fontSize')?.attrs.size) ??
						''
				);
		});
		return sizes.size > 1 ? 'mixed' : ([...sizes][0] ?? '');
	});
	const selectedSizeNumber = $derived(
		selectedSize && selectedSize !== 'mixed' ? selectedSize.replace('px', '') : ''
	);
	const defaultSizeNumber = $derived(
		defaultFontSize ? (normalizeFontSize(defaultFontSize)?.replace('px', '') ?? '') : ''
	);

	$effect(() => {
		const next = selectedSizeNumber;
		if (!isEditingCustomSize) customSizeInput = next;
	});

	function setFontSize(value: string, focusEditor = true) {
		if (!editor || disabled) return;
		const size = normalizeFontSize(value);
		if (value !== '' && !size) return;
		const selection = editor.state.selection;
		const wholeField = selection.empty && !editor.isEmpty;
		const chain = editor.chain();
		if (focusEditor) chain.focus();
		if (wholeField) chain.selectAll();
		if (size) chain.setMark('fontSize', { size });
		else chain.unsetMark('fontSize');
		if (wholeField) chain.setTextSelection(selection.from);
		chain.run();
	}

	function commitCustomSize(focusEditor = false) {
		isEditingCustomSize = false;
		if (!customSizeDirty) {
			customSizeInput = selectedSizeNumber;
			return;
		}
		customSizeDirty = false;
		const parsed = parseFontSizeInput(customSizeInput);
		if (parsed === null) {
			customSizeInput = selectedSizeNumber;
			return;
		}
		customSizeInput = parsed ? parsed.replace('px', '') : '';
		if (parsed !== selectedSize) setFontSize(parsed, focusEditor);
		else if (focusEditor) editor?.commands.focus();
	}

	function handleCustomSizeKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			if (event.ctrlKey || event.metaKey) {
				commitCustomSize(false);
				return;
			}
			event.preventDefault();
			commitCustomSize(true);
			return;
		}
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			customSizeDirty = false;
			isEditingCustomSize = false;
			customSizeInput = selectedSizeNumber;
			editor?.commands.focus();
			return;
		}
		if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			event.preventDefault();
			const parsed = parseFontSizeInput(customSizeInput);
			const base = Number(
				(parsed && parsed.replace('px', '')) || selectedSizeNumber || defaultSizeNumber || 16
			);
			const step = event.shiftKey ? 4 : 1;
			const next = Math.min(
				FONT_SIZE_MAX,
				Math.max(FONT_SIZE_MIN, base + (event.key === 'ArrowUp' ? step : -step))
			);
			customSizeInput = String(next);
			customSizeDirty = false;
			setFontSize(`${next}px`, false);
		}
	}

	function paragraphsInScope(editor: Editor) {
		const { doc, selection } = editor.state;
		const { from, to } = selection.empty ? { from: 0, to: doc.content.size } : selection;
		const paragraphs: { pos: number; lineHeight: string | null }[] = [];
		doc.nodesBetween(from, to, (node, pos) => {
			if (node.type.name === 'paragraph') {
				paragraphs.push({ pos, lineHeight: normalizeLineHeight(node.attrs.lineHeight) });
				return false;
			}
		});
		return paragraphs;
	}

	const selectedLineHeight = $derived.by(() => {
		revision;
		if (!editor) return '';
		const heights = new Set(paragraphsInScope(editor).map(({ lineHeight }) => lineHeight));
		return heights.size > 1 ? 'mixed' : ([...heights][0] ?? '');
	});

	function setLineHeight(value: string) {
		const lineHeight = normalizeLineHeight(value);
		if (!editor || disabled || (value !== '' && !lineHeight)) return;
		const paragraphs = paragraphsInScope(editor);
		editor
			.chain()
			.focus()
			.command(({ tr, dispatch }) => {
				if (dispatch) {
					for (const paragraph of paragraphs) {
						if (paragraph.lineHeight !== lineHeight)
							tr.setNodeAttribute(paragraph.pos, 'lineHeight', lineHeight);
					}
				}
				return true;
			})
			.run();
	}

	const tools = [
		{ label: 'Жирный', type: 'bold', icon: 'M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z' },
		{ label: 'Курсив', type: 'italic', icon: 'M10 4h9M5 20h9M15 4 9 20' },
		{ label: 'Подчёркнутый', type: 'underline', icon: 'M6 3v7a6 6 0 0 0 12 0V3M4 21h16' },
		{
			label: 'Зачёркнутый',
			type: 'strike',
			icon: 'M17 5c-1-2-9-3-10 2-1 5 12 5 10 10-1 4-9 4-11 1M3 12h18'
		},
		{
			label: 'Маркированный список',
			type: 'bulletList',
			icon: 'M9 5h12M9 12h12M9 19h12M3 5h.01M3 12h.01M3 19h.01'
		},
		{
			label: 'Нумерованный список',
			type: 'orderedList',
			icon: 'M10 5h11M10 12h11M10 19h11M3 3h1v5M3 12c0-2 3-2 3 0 0 1-3 2-3 4h3M3 19h3l-2 2h2'
		},
		{
			label: 'Цитата',
			type: 'blockquote',
			icon: 'M10 11H4V5h6v8c0 3-2 5-5 6M21 11h-6V5h6v8c0 3-2 5-5 6'
		},
		{
			label: 'Убрать форматирование',
			type: 'clear',
			icon: 'm15 3 6 6-10 11H5l-3-3L15 3ZM9 9l6 6M13 21h8'
		},
		{ label: 'Отменить действие', type: 'undo', icon: 'm8 4-5 5 5 5M3 9h11a7 7 0 0 1 0 14' },
		{ label: 'Повторить действие', type: 'redo', icon: 'm16 4 5 5-5 5M21 9H10a7 7 0 0 0 0 14' }
	];
	const states = $derived.by(() => {
		revision;
		return tools.map((tool) => ({
			...tool,
			active: editor?.isActive(tool.type) ?? false,
			unavailable:
				!editor ||
				disabled ||
				(tool.type === 'undo' && !editor.can().undo()) ||
				(tool.type === 'redo' && !editor.can().redo())
		}));
	});

	function apply(type: string) {
		if (!editor || disabled) return;
		const chain = editor.chain().focus();
		switch (type) {
			case 'bold':
				chain.toggleBold().run();
				break;
			case 'italic':
				chain.toggleItalic().run();
				break;
			case 'underline':
				chain.toggleUnderline().run();
				break;
			case 'strike':
				chain.toggleStrike().run();
				break;
			case 'bulletList':
				chain.toggleBulletList().run();
				break;
			case 'orderedList':
				chain.toggleOrderedList().run();
				break;
			case 'blockquote':
				chain.toggleBlockquote().run();
				break;
			case 'clear':
				chain.unsetAllMarks().clearNodes().run();
				break;
			case 'undo':
				chain.undo().run();
				break;
			case 'redo':
				chain.redo().run();
				break;
		}
	}

	onMount(() => {
		let disposed = false;
		// Load only when an owner opens a text field, never in the visitor's initial bundle.
		Promise.all([import('@tiptap/core'), import('@tiptap/starter-kit')])
			.then(([{ Editor, Extension, Mark }, { StarterKit }]) => {
				if (disposed) return;
				const FontSize = Mark.create({
					name: 'fontSize',
					addAttributes() {
						return {
							size: {
								default: null,
								parseHTML: (element) => normalizeFontSize(element.style.fontSize),
								renderHTML: ({ size }) =>
									normalizeFontSize(size) ? { style: `font-size: ${size}` } : {}
							}
						};
					},
					parseHTML() {
						return [
							{
								tag: 'span[style]',
								getAttrs: (element) => (normalizeFontSize(element.style.fontSize) ? null : false)
							}
						];
					},
					renderHTML({ HTMLAttributes }) {
						return ['span', HTMLAttributes, 0];
					}
				});
				const LineHeight = Extension.create({
					name: 'lineHeight',
					addGlobalAttributes() {
						return [
							{
								types: ['paragraph'],
								attributes: {
									lineHeight: {
										default: null,
										parseHTML: (element) => normalizeLineHeight(element.style.lineHeight),
										renderHTML: ({ lineHeight }) =>
											normalizeLineHeight(lineHeight) ? { style: `line-height: ${lineHeight}` } : {}
									}
								}
							}
						];
					}
				});
				editor = new Editor({
					element,
					extensions: [
						FontSize,
						LineHeight,
						StarterKit.configure({
							heading: false,
							code: false,
							codeBlock: false,
							horizontalRule: false,
							link: false,
							trailingNode: false
						})
					],
					content: editorContent(value, legacyHtml),
					editable: !disabled,
					editorProps: {
						attributes: {
							role: 'textbox',
							'aria-label': label,
							'aria-multiline': 'true',
							class: 'rich-text-input',
							spellcheck: 'true'
						}
					},
					onTransaction: () => revision++,
					onUpdate: ({ editor }) => onchange(serializeRichText(editor.getHTML()))
				});
				if (autofocus) editor.commands.focus('end');
			})
			.catch((error: unknown) => {
				console.error('Failed to initialize the rich text editor.', error);
				if (!disposed)
					loadError = 'Не удалось загрузить редактор. Закройте окно и попробуйте ещё раз.';
			});
		return () => {
			disposed = true;
			editor?.destroy();
		};
	});

	$effect(() => {
		editor?.setEditable(!disabled, false);
		if (editor) {
			editor.view.dom.setAttribute('aria-invalid', String(invalid));
			if (describedBy) editor.view.dom.setAttribute('aria-describedby', describedBy);
			else editor.view.dom.removeAttribute('aria-describedby');
		}
	});
</script>

<div
	class="overflow-hidden rounded-xl border border-ink-200 bg-surface-raised focus-within:border-link-500 focus-within:ring-2 focus-within:ring-link-100"
	class:fill-height={fillHeight}
>
	<div
		role="group"
		aria-label="Форматирование текста"
		class="flex shrink-0 flex-wrap gap-x-0.5 gap-y-1 border-b border-ink-200 bg-ink-50 p-2"
	>
		<div class="flex max-w-full items-center gap-1">
			<select
				aria-label="Размер шрифта"
				title="Размер выделенного текста или всего поля"
				value={selectedSize}
				disabled={!editor || disabled}
				onchange={(event) => setFontSize(event.currentTarget.value)}
				class="h-10 max-w-full rounded-lg border border-ink-200 bg-surface-raised pr-9 pl-2 text-sm text-ink-700 focus-visible:ring-2 focus-visible:ring-link-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
			>
				<option value="">
					{defaultFontSize
						? `По умолчанию (${defaultFontSize.replace('px', ' px')})`
						: 'По умолчанию'}
				</option>
				{#if selectedSize === 'mixed'}<option value="mixed" disabled>Разные размеры</option>{/if}
				{#if selectedSize && selectedSize !== 'mixed' && !FONT_SIZES.some((size) => `${size}px` === selectedSize)}
					<option value={selectedSize}>{selectedSize.replace('px', '')} px</option>
				{/if}
				{#each FONT_SIZES as size}
					<option value={`${size}px`}>{size} px</option>
				{/each}
			</select>
			<div
				class="flex h-10 shrink-0 items-center rounded-lg border border-ink-200 bg-surface-raised pr-2 focus-within:ring-2 focus-within:ring-link-500"
				class:opacity-35={!editor || disabled}
			>
				<input
					type="text"
					inputmode="numeric"
					aria-label="Свой размер шрифта в пикселях"
					title={`Свой размер шрифта (${FONT_SIZE_MIN}–${FONT_SIZE_MAX} px). Enter — применить`}
					placeholder={selectedSize === 'mixed' ? '—' : defaultSizeNumber || 'px'}
					value={customSizeInput}
					disabled={!editor || disabled}
					onfocus={(event) => {
						isEditingCustomSize = true;
						customSizeDirty = false;
						event.currentTarget.select();
					}}
					oninput={(event) => {
						customSizeInput = event.currentTarget.value;
						customSizeDirty = true;
					}}
					onkeydown={handleCustomSizeKeydown}
					onblur={() => commitCustomSize(false)}
					class="h-full w-11 border-0 bg-transparent pr-0.5 pl-2 text-right text-sm text-ink-700 tabular-nums focus:ring-0 focus:outline-none disabled:cursor-not-allowed"
				/>
				<span class="pointer-events-none text-xs text-ink-400 select-none" aria-hidden="true">
					px
				</span>
			</div>
		</div>
		<select
			aria-label="Межстрочный интервал"
			title="Межстрочный интервал выделенных абзацев или всего поля"
			value={selectedLineHeight}
			disabled={!editor || disabled}
			onchange={(event) => setLineHeight(event.currentTarget.value)}
			class="h-10 max-w-full rounded-lg border border-ink-200 bg-surface-raised pr-9 pl-2 text-sm text-ink-700 focus-visible:ring-2 focus-visible:ring-link-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
		>
			<option value="">Интервал: по умолчанию</option>
			{#if selectedLineHeight === 'mixed'}<option value="mixed" disabled>Разные интервалы</option
				>{/if}
			{#each LINE_HEIGHTS as height (height)}
				<option value={height}>Интервал: {Number(height).toLocaleString('ru-RU')}</option>
			{/each}
		</select>
		{#each states as tool}
			<button
				type="button"
				title={tool.label}
				aria-label={tool.label}
				aria-pressed={['clear', 'undo', 'redo'].includes(tool.type) ? undefined : tool.active}
				disabled={tool.unavailable}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => apply(tool.type)}
				class="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-link-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 {tool.active
					? 'border-link-300 bg-link-100 text-link-800'
					: 'border-transparent text-ink-700 hover:border-ink-200 hover:bg-ink-100'}"
			>
				<svg
					width="19"
					height="19"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.7"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"><path d={tool.icon} /></svg
				>
			</button>
		{/each}
	</div>
	{#if loadError}<p class="p-4 text-sm text-cat-6-600" role="alert">{loadError}</p>
	{:else if !editor}<p class="p-4 text-sm text-ink-500" role="status">Загрузка редактора…</p>{/if}
	<div
		bind:this={element}
		class="editor-content text-base text-ink-900"
		style:font-size={defaultFontSize}
	></div>
</div>
<p class="mt-2 text-xs text-ink-500">
	Без выделения размер и интервал применяются ко всему полю. Enter — абзац, Shift+Enter — новая
	строка.
</p>

<style>
	:global(.rich-text-input) {
		min-height: var(--rich-text-min-height, 220px);
		max-height: 42dvh;
		overflow-y: auto;
		padding: 1rem;
		outline: none;
		overflow-wrap: anywhere;
		line-height: 1.25;
		caret-color: var(--color-link-600);
	}
	:global(.rich-text-input p + p) {
		margin-block-start: 0.375rem;
	}
	:global(.rich-text-input ul),
	:global(.rich-text-input ol) {
		padding-inline-start: 1.6em;
		margin-block: 0.65em;
	}
	:global(.rich-text-input ul) {
		list-style-type: disc;
	}
	:global(.rich-text-input ol) {
		list-style-type: decimal;
	}
	:global(.rich-text-input li + li) {
		margin-top: 0.25em;
	}
	:global(.rich-text-input blockquote) {
		margin-block: 0.65em;
		padding-inline: 1em;
		border-inline-start: 1px solid currentColor;
		font-style: italic;
	}
	@media (max-width: 640px) {
		:global(.rich-text-input) {
			min-height: var(--rich-text-min-height, 160px);
			max-height: 36dvh;
		}
	}
	.fill-height {
		display: flex;
		flex: 1 0 0;
		flex-direction: column;
	}
	.fill-height .editor-content {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 4.5rem;
	}
	.fill-height :global(.rich-text-input) {
		flex: 1;
		min-height: 0;
		max-height: none;
	}
</style>
