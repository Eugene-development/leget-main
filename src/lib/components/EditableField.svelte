<script lang="ts">
	import type { Snippet } from 'svelte';
	import FieldToolbar from './FieldToolbar.svelte';
	import FieldVisibilityToggle from './FieldVisibilityToggle.svelte';
	import { getContext, tick } from 'svelte';
	import {
		CONTENT_DEVICE,
		deviceKeys,
		devices,
		type DevicePicker,
		type Device
	} from '$lib/utils/device-content';
	import { editStore } from '$lib/stores/edit.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import {
		EDITABLE_VISIBILITY_CONTEXT,
		type EditableVisibility
	} from '$lib/utils/editable-visibility.svelte';

	/**
	 * EditableField — обёртка для поля с поддержкой inline-редактирования.
	 *
	 * При isEditable=true клик по полю открывает панель действий под настройками блока.
	 * Клик открывает EditModal (глобальный, в левом нижнем углу).
	 * Пока модалка открыта для этого поля — отображает draft вместо value (live preview).
	 */

	interface Props {
		/** Уникальный ключ поля (например "Hero.title") */
		fieldKey: string;
		/** Тип содержимого определяет значок действия. */
		kind?: 'text' | 'image';
		/** Человекочитаемое название поля для заголовка модалки */
		label: string;
		/** Текущее сохранённое значение */
		value: string;
		/** Разрешено ли редактирование */
		isEditable?: boolean;
		/** Многострочное поле */
		multiline?: boolean;
		/** Disable formatting for URLs, email and other machine-readable values. */
		richText?: boolean;
		/** Existing field intentionally stored HTML before the rich-text editor. */
		legacyHtml?: boolean;
		/** Отображать как инлайновый элемент */
		inline?: boolean;
		/** Callback сохранения */
		onSave: (value: string) => Promise<void>;
		/** Показывается ли часть компонента обычному посетителю. */
		visible?: boolean;
		/** Общий ключ видимости для альтернативных текстов одного поля. */
		visibilityKey?: string;
		/** Подпись для переключателя видимости в винительном падеже. */
		visibilityLabel?: string;
		/** Сохранение состояния видимости выполняется владельцем компонента. */
		onToggleVisibility?: ((event: MouseEvent) => void | Promise<void>) | null;
		/** Блокирует повторный клик, пока состояние сохраняется. */
		visibilityPending?: boolean;
		/** CSS-класс для контейнера */
		class?: string;
		/** Действия редактирования вместо стандартной кнопки с карандашом. */
		editActions?: Snippet;
		/**
		 * Snippet для отображения контента.
		 * Получает текущее отображаемое значение (draft или value).
		 */
		children: Snippet<[string]>;
	}

	let {
		fieldKey,
		kind = 'text',
		label,
		value,
		isEditable = false,
		multiline = false,
		richText = true,
		legacyHtml = false,
		inline = false,
		onSave,
		visible: explicitVisible,
		visibilityKey: explicitVisibilityKey,
		visibilityLabel = label,
		onToggleVisibility: explicitOnToggleVisibility = null,
		visibilityPending: explicitVisibilityPending,
		class: className = '',
		editActions,
		children
	}: Props = $props();

	// PageRenderer предоставляет контекст автоматически для каждого компонента.
	// Явные пропсы остаются приоритетными для составных частей, которым требуется
	// собственная структурная логика (например, логотипы партнёров в HeroMain v1).
	const device = getContext<DevicePicker | undefined>(CONTENT_DEVICE);
	const hasDevices = $derived(!!device && kind === 'text' && !editActions);
	let menuOpen = $state(false);
	let above = $state(false);
	let alignLeft = $state(false);
	const menuId = $props.id();

	function showDevices(button: HTMLElement) {
		if (!hasDevices) return;
		const rect = button.getBoundingClientRect();
		alignLeft = rect.right < 152;
		above = rect.bottom + 160 > window.innerHeight && rect.top > 160;
		menuOpen = true;
	}

	async function editDevice(target: Device) {
		menuOpen = false;
		device?.select(target);
		// Read the new props and save callback after Svelte has applied the selection.
		await tick();
		openModal();
	}
	const editorLabel = $derived(
		device && kind === 'text' ? `${label} · ${devices[device.current]}` : label
	);
	const visibilityContext = getContext<EditableVisibility | null>(EDITABLE_VISIBILITY_CONTEXT);
	const visibilityKey = $derived(
		explicitVisibilityKey ??
			(fieldKey.includes('.') ? fieldKey.slice(fieldKey.indexOf('.') + 1) : fieldKey)
	);
	const visible = $derived(explicitVisible ?? visibilityContext?.isVisible(visibilityKey) ?? true);
	const onToggleVisibility = $derived(
		explicitOnToggleVisibility ??
			(visibilityContext
				? (event: MouseEvent) => visibilityContext.toggle(visibilityKey, event)
				: null)
	);
	const visibilityPending = $derived(
		explicitVisibilityPending ?? visibilityContext?.isPending(visibilityKey) ?? false
	);

	let wrapperEl = $state<HTMLElement | null>(null);

	// Это поле активно в модалке?
	const isActive = $derived(editStore.activeField?.key === fieldKey);

	// Модалка открыта для любого поля — скрываем все карандаши
	const anyActive = $derived(editStore.activeField !== null);

	// Отображаемое значение: draft (live preview) когда активно, иначе сохранённое
	const savedValue = $derived(editableText(value));
	const displayValue = $derived(
		isActive ? (editStore.activeField?.draft ?? savedValue) : savedValue
	);

	function openModal() {
		const useRichText = kind === 'text' && richText;
		const textElement =
			wrapperEl?.querySelector('.rich-text') ?? wrapperEl?.firstElementChild ?? wrapperEl;
		editStore.open({
			key: fieldKey,
			kind,
			label: editorLabel,
			value: savedValue,
			multiline,
			richText: useRichText,
			defaultFontSize:
				useRichText && textElement ? getComputedStyle(textElement).fontSize : undefined,
			legacyHtml,
			onSave
		});
	}
</script>

{#snippet defaultEditAction()}
	<div
		role="group"
		class="relative"
		aria-label="Редактирование поля"
		onpointerleave={(event) => {
			if (event.pointerType === 'mouse') menuOpen = false;
		}}
		onfocusout={(event) => {
			if (!event.currentTarget.contains(event.relatedTarget as Node | null)) menuOpen = false;
		}}
	>
		<button
			type="button"
			onpointerenter={(event) => {
				if (event.pointerType === 'mouse') showDevices(event.currentTarget);
			}}
			onclick={(event) => (hasDevices ? showDevices(event.currentTarget) : openModal())}
			data-goal-ignore="Выбор версии текста в редакторе"
			aria-expanded={hasDevices ? menuOpen : undefined}
			aria-controls={hasDevices && menuOpen ? menuId : undefined}
			class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-surface-raised/90 shadow-md ring-1 transition-all duration-[var(--ds-motion-duration-ui)] ease-ui hover:bg-link-50 hover:ring-link-400 focus-visible:ring-2 focus-visible:ring-link-600 focus-visible:ring-offset-2 focus-visible:outline-none"
			class:ring-link-400={isActive}
			class:bg-link-50={isActive}
			class:ring-ink-200={!isActive}
			title="Редактировать: {label}"
			aria-label="Редактировать: {label}"
			aria-pressed={isActive}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				class="h-3.5 w-3.5 transition-colors"
				class:text-link-600={isActive}
				class:text-ink-500={!isActive}
				viewBox="0 0 20 20"
				fill="currentColor"
				aria-hidden="true"
			>
				{#if kind === 'image'}
					<path
						d="M10 4v12M4 10h12"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
					/>
				{:else}
					<path
						d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"
					/>
				{/if}
			</svg>
		</button>
		{#if hasDevices && menuOpen}
			<div
				id={menuId}
				role="group"
				aria-label="Редактировать текст для устройства"
				class="absolute z-10 w-36 {alignLeft ? '-left-2' : '-right-2'} {above
					? 'bottom-full pb-1'
					: 'top-full pt-1'}"
			>
				<div class="rounded-xl border border-on-dark/15 bg-ink-950 p-1 text-on-dark shadow-xl">
					{#each deviceKeys as target}
						<button
							type="button"
							aria-pressed={device?.current === target}
							class="block min-h-11 w-full cursor-pointer rounded-lg px-3 text-left text-sm hover:bg-on-dark/15 focus-visible:outline-2 focus-visible:outline-link-400 aria-pressed:bg-on-dark/10"
							data-goal-ignore="Редактирование текста для выбранного устройства"
							onclick={() => editDevice(target)}>{devices[target]}</button
						>
					{/each}
				</div>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet fieldActions()}
	{@render (editActions ?? defaultEditAction)()}

	{#if onToggleVisibility}
		{#if device}
			<select
				aria-label="Видимость поля на устройстве"
				class="max-w-28 cursor-pointer rounded-lg bg-ink-950 px-1 py-2 text-xs text-on-dark"
				value={device.current}
				onchange={(event) => device.select(event.currentTarget.value as Device)}
			>
				{#each deviceKeys as target}
					<option value={target}>{devices[target]}</option>
				{/each}
			</select>
		{/if}
		<FieldVisibilityToggle
			{visible}
			label={device ? `${visibilityLabel} · ${devices[device.current]}` : visibilityLabel}
			pending={visibilityPending}
			onToggle={onToggleVisibility}
		/>
	{/if}
{/snippet}

{#if visible || isEditable}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<svelte:element
		this={inline ? 'span' : 'div'}
		class="editable-field-wrapper relative {inline ? 'inline-block' : 'block'} {className}"
		data-hidden={!visible}
		style:min-height={isEditable && !displayValue.trim() ? '1.5rem' : undefined}
		style:min-width={isEditable && !displayValue.trim() ? '1.5rem' : undefined}
		bind:this={wrapperEl}
		role="group"
	>
		{#if isEditable && !anyActive && wrapperEl}
			<FieldToolbar target={wrapperEl} {label} showLabel={!editActions}>
				{@render fieldActions()}
			</FieldToolbar>
		{/if}

		<!-- Контент: передаём displayValue в snippet -->
		{@render children(displayValue)}
	</svelte:element>
{/if}

<style>
	/* В режиме редактирования скрытая часть остаётся как ориентир, но локальная
	   панель управления не должна тускнеть вместе с ней: иначе включить её обратно
	   трудно и визуально, и моторно. Snippet-элемент глобальный, корень — scoped. */
	.editable-field-wrapper[data-hidden='true'] > :global(:not(.editable-field-controls)) {
		opacity: 0.45;
		filter: grayscale(1);
	}
</style>
