<script lang="ts">
	import { notifyError } from '$lib/utils/notify-error';
	import {
		saveComponentData,
		deleteComponentData,
		COMPONENT_ARTICLES_CONTEXT,
		type EditContext,
		type ComponentArticleLookup
	} from '$lib/utils/page-edit';
	import ComponentControlsPopover from './ComponentControlsPopover.svelte';
	import ComponentOrderControls from '$lib/components/ComponentOrderControls.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import ComponentSettingsDrawer from '$lib/components/ComponentSettingsDrawer.svelte';
	import { createThemeToggle, isLightBlock, type BlockTheme } from '$lib/utils/block-theme';
	import { legacyVersionsFor } from '$lib/components/lifecycle';
	import { invalidateAll } from '$app/navigation';
	import { fly } from 'svelte/transition';
	import { getContext, type Snippet } from 'svelte';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		componentType,
		versionKey = null,
		resetId = null,
		selectedVersion = $bindable(),
		versions = ['v1', 'v2'],
		showVersionMenu = true,
		themeVersions = [],
		themeDefault = 'light',
		title = '',
		placement = 'overlay',
		settings = null,
		settingsButtonLabel = '',
		hasAnimationSettings = false,
		controlActions = null,
		imageManagerExcludePaths = []
	}: {
		data: Record<string, unknown>;
		editContext: EditContext | null;
		isEditable: boolean;
		componentType: string;
		versionKey?: string | null;
		/** Fallback id строки page_components, если `_componentId` ещё не попал в data. */
		resetId?: string | null;
		selectedVersion: any;
		versions?: ('v1' | 'v2' | 'v3' | 'v4' | 'v5')[];
		/** Показывать выбор варианта. Для одноверсионных блоков остаётся только панель настроек. */
		showVersionMenu?: boolean;
		/** Версии, у которых есть светлая/тёмная тема. Пусто — тумблер не показывается. */
		themeVersions?: ('v1' | 'v2' | 'v3' | 'v4' | 'v5')[];
		/** Тема блока по умолчанию, когда `data.theme` не задан. */
		themeDefault?: BlockTheme;
		/** Человекочитаемое имя блока для панели настроек. По умолчанию — тип компонента. */
		title?: string;
		/** Overlay поверх секции либо inline внутри собственного тулбара компонента. */
		placement?: 'overlay' | 'inline';
		/** Специализированная секция внутри панели настроек блока. */
		settings?: Snippet | null;
		settingsButtonLabel?: string;
		hasAnimationSettings?: boolean;
		/** Дополнительные действия в меню шестерёнки. */
		controlActions?: Snippet | null;
		/** Image-пути, которыми управляет специализированная секция. */
		imageManagerExcludePaths?: string[];
	} = $props();

	const actualVersionKey = $derived(
		versionKey ??
			(componentType === 'HeroMain'
				? 'heroVersion'
				: `${componentType.charAt(0).toLowerCase() + componentType.slice(1)}Version`)
	);
	const actualResetId = $derived(
		(typeof data?._componentId === 'string' ? data._componentId : null) ?? resetId
	);

	// Вывод версий из обращения. Выведенные не предлагаются в меню, но остаются
	// выбранными и продолжают рендериться — ветка рендера живёт в `<Тип>/index.svelte`
	// и об этом списке не знает. Разница между «не предлагается» и «не работает»
	// и есть весь смысл статуса legacy; см. docs/architecture/component-lifecycle.md.
	const legacyVersions = $derived(legacyVersionsFor(editContext?.templateId, componentType));
	const offeredVersions = $derived(versions.filter((ver) => !legacyVersions.includes(ver)));
	/** Тенант сидит на выведенной версии — ему показываем предложение перейти. */
	const onLegacyVersion = $derived(legacyVersions.includes(selectedVersion));

	let hasManuallySelected = $state(false);
	let isOpen = $state(false);
	let versionMenu = $state<HTMLElement>();
	let drawerOpen = $state(false);

	// Последний включённый вариант — чтобы кнопка в панели настроек работала как
	// переключатель: «Отключить» → 'disabled', «Включить» → вернуть этот вариант.
	let lastEnabledVersion = $state<'v1' | 'v2' | 'v3' | 'v4' | 'v5'>('v1');
	$effect(() => {
		if (selectedVersion && selectedVersion !== 'disabled') {
			lastEnabledVersion = selectedVersion;
		}
	});

	async function selectVersion(version: 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'disabled') {
		if (version === selectedVersion) return;
		if (!editContext) {
			selectedVersion = version;
			hasManuallySelected = true;
			return;
		}
		const prevVersion = selectedVersion;
		const prevData = data;
		selectedVersion = version;
		hasManuallySelected = true;
		// Оптимистичное обновление: компонент переключается мгновенно, не дожидаясь
		// ответа сервера. На ошибке откатываем и свитчер, и данные (раньше
		// расхождение «залечивалось» invalidateAll — теперь refetch убран).
		const updated = { ...data, [actualVersionKey]: version };
		data = updated;
		try {
			await saveComponentData(editContext, componentType, updated);
		} catch (err) {
			selectedVersion = prevVersion;
			data = prevData;
			console.error(`Ошибка сохранения версии для ${componentType}:`, err);
		}
	}

	// Switching devices also changes the saved visibility of this version.
	let previousTarget: string | undefined;
	$effect(() => {
		const target = editContext?.device?.target;
		if (previousTarget !== target) {
			previousTarget = target;
			hasManuallySelected = false;
		}
		const ver = (data?.[actualVersionKey] as 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'disabled') ?? 'v1';
		if (!hasManuallySelected && ver !== selectedVersion) {
			selectedVersion = ver;
		}
	});

	let isResetting = $state(false);
	let resetDialog = $state<HTMLDialogElement>();
	const resetDialogId = $props.id();

	// Артикул компонента из глобального каталога (template.page.component.version).
	const getComponentArticle = getContext<ComponentArticleLookup | undefined>(
		COMPONENT_ARTICLES_CONTEXT
	);
	const catalog = $derived(getComponentArticle?.(componentType) ?? null);

	// 'v1'..'v5' → 1..5; 'disabled'/unknown → null (артикул не показывается).
	const versionNumber = (v: unknown): number | null => {
		const m = /^v([1-5])$/.exec(typeof v === 'string' ? v : '');
		return m ? Number(m[1]) : null;
	};

	const activeArticle = $derived.by(() => {
		const vn = versionNumber(selectedVersion);
		if (vn === null) return null;
		return catalog?.variants.find((v) => v.version === vn)?.article ?? catalog?.article ?? null;
	});

	// Тема блока. Оптимистичное обновление с откатом живёт в общем помощнике —
	// он же используется блоками без переключателя версий.
	const isLight = $derived(isLightBlock(data, themeDefault));

	const toggleTheme = createThemeToggle({
		type: () => componentType,
		fallback: () => themeDefault,
		getData: () => data,
		setData: (next) => (data = next),
		getContext: () => editContext
	});

	function handleReset() {
		if (!editContext || !actualResetId || isResetting) return;
		resetDialog?.showModal();
	}

	function cancelReset() {
		if (!isResetting) resetDialog?.close();
	}

	/** Кнопка отключения блока в панели настроек: 'disabled' ⇄ последний вариант. */
	function toggleDisabled() {
		selectVersion(selectedVersion === 'disabled' ? lastEnabledVersion : 'disabled');
	}

	async function saveImageData(next: Record<string, unknown>) {
		if (!editContext) return;
		await saveComponentData(editContext, componentType, next);
	}

	async function confirmReset() {
		if (!editContext || !actualResetId || isResetting) return;
		isResetting = true;
		try {
			await deleteComponentData(editContext, actualResetId);
			resetDialog?.close();
			drawerOpen = false;
			await invalidateAll();
		} catch (err) {
			console.error(`Ошибка при сбросе контента блока:`, err);
			notifyError(err, 'Не удалось сбросить контент');
		} finally {
			isResetting = false;
		}
	}
</script>

<svelte:window
	onclick={(event) => {
		if (isOpen && event.target instanceof Node && !versionMenu?.contains(event.target))
			isOpen = false;
	}}
/>

{#if isEditable && editContext}
	<div
		class="component-controls font-sans-premium z-[100] flex items-center gap-1.5 select-none sm:gap-2 {placement ===
		'overlay'
			? 'component-controls-overlay absolute top-2 left-1/2 -translate-x-1/2 sm:top-6 sm:right-6 sm:left-auto sm:translate-x-0'
			: 'relative'}"
	>
		<ComponentControlsPopover
			mobileLabel={title && title !== componentType ? title : componentType === 'Hero' ? 'Первый экран' : 'Настроить блок'}
			label={title || componentType}
			onClose={() => {
				isOpen = false;
				drawerOpen = false;
			}}
		>
			{#if themeVersions.includes(selectedVersion)}
				<ThemeToggle {isLight} onToggle={toggleTheme} class="order-first" />
			{/if}

			<ComponentOrderControls {componentType} {editContext} />
			{#if controlActions}{@render controlActions()}{/if}

			<!-- Контейнер для кнопки Варианты и выпадающего списка -->
			{#if showVersionMenu}
				<div class="relative" bind:this={versionMenu}>
					<!-- Кнопка-триггер меню -->
					<button
						type="button"
						class="flex cursor-pointer items-center gap-1 rounded-xl border border-on-dark/10 bg-ink-950/75 px-2.5 py-1.5 text-xs font-bold tracking-wider text-on-dark uppercase shadow-2xl backdrop-blur-xl transition-all duration-300 hover:border-on-dark/25 active:scale-95 sm:gap-2 sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs"
						onclick={() => (isOpen = !isOpen)}
					>
						<span>Варианты</span>
						<svg
							class="h-2.5 w-2.5 transition-transform duration-300 sm:h-3 sm:w-3 {isOpen
								? 'rotate-180'
								: ''}"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2.5"
								d="M19 9l-7 7-7-7"
							/>
						</svg>
					</button>

					<!-- Прозрачный фон для закрытия меню при клике в любое другое место -->

					<!-- Выпадающий список вариантов с анимацией -->
					{#if isOpen}
						<div
							class="version-list absolute top-9 left-0 z-50 flex w-44 flex-col gap-1 rounded-2xl border border-on-dark/10 bg-ink-950/90 p-1.5 shadow-2xl backdrop-blur-2xl sm:top-12"
							transition:fly={{ y: -10, duration: 200 }}
						>
							{#if onLegacyVersion}
								<!-- Предложение сменить компонент. Видит только тот, кто сидит на
							     выведенной версии; остальные о ней вообще не узнают. -->
								<div
									class="mb-1 rounded-xl border border-cat-1-500/30 bg-cat-1-500/10 px-3 py-2.5 text-xs leading-relaxed font-medium text-cat-1-200"
								>
									Этот вариант выведен из обращения. Он продолжит работать, но новых улучшений не
									получит — выберите другой, когда будет удобно.
								</div>
							{/if}

							{#if offeredVersions.length === 0}
								<div
									class="rounded-xl px-3 py-2.5 text-xs leading-relaxed font-medium text-ink-400"
								>
									Активных вариантов у этого блока не осталось: он заменён другим блоком.
								</div>
							{/if}

							<!-- Выбранный вариант подсвечен одним и тем же интерактивным цветом системы.
						     Раньше у каждого варианта был свой хью (белый / sky→indigo / violet→fuchsia /
						     emerald→teal): выбран всегда ровно один, так что четыре разных подсветки не
						     различали ничего — это была декорация мимо токенного слоя. -->
							{#each offeredVersions as ver}
								<button
									type="button"
									class="w-full cursor-pointer rounded-xl px-3 py-2.5 text-left text-xs font-bold tracking-wider uppercase transition-all duration-200 {selectedVersion ===
									ver
										? 'scale-[1.02] border border-link-500/40 bg-link-500/15 text-link-200 shadow-md'
										: 'border border-transparent text-ink-400 hover:bg-on-dark/5 hover:text-ink-200'}"
									onclick={() => {
										selectVersion(ver);
										isOpen = false;
									}}
								>
									Вариант {ver.slice(1)}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			<!-- Триггер панели настроек + сама панель (SideDrawer уходит порталом в body) -->
			<ComponentSettingsDrawer
				bind:data
				{editContext}
				{componentType}
				onSaveData={saveImageData}
				bind:open={drawerOpen}
				title={title || componentType}
				article={activeArticle}
				articleSectionHint={editContext.slug}
				articleComponentHint={componentType}
				canReset={Boolean(actualResetId)}
				{isResetting}
				{settings}
				triggerLabel={settingsButtonLabel}
				{hasAnimationSettings}
				{imageManagerExcludePaths}
				onReset={handleReset}
				isDisabled={selectedVersion === 'disabled'}
				enabledVersionLabel={lastEnabledVersion.replace('v', '')}
				onToggleDisabled={toggleDisabled}
			/>
		</ComponentControlsPopover>
	</div>
	<dialog
		bind:this={resetDialog}
		aria-labelledby={`${resetDialogId}-title`}
		aria-describedby={`${resetDialogId}-description`}
		class="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-transparent p-4 backdrop:bg-scrim/60 backdrop:backdrop-blur-md open:flex"
		oncancel={(event) => {
			event.preventDefault();
			cancelReset();
		}}
	>
		<!-- Modal Card -->
		<div
			class="font-sans-premium relative z-10 m-auto flex w-full max-w-md flex-col items-center gap-5 rounded-3xl border border-on-dark/10 bg-ink-900/95 p-6 text-center shadow-2xl backdrop-blur-2xl"
		>
			<!-- Значок предупреждения. Розовый хью категориальной шкалы (cat-6), а не
			     brand: brand — акцент тенанта, и у «Графита» он синий, то есть
			     разрушающее действие красилось бы там как обычное. -->
			<div
				class="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl border border-cat-6-500/25 bg-cat-6-500/10 text-cat-6-400 shadow-[0_0_20px] shadow-cat-6-500/15"
			>
				<svg class="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
					/>
				</svg>
			</div>

			<!-- Typography -->
			<div class="flex flex-col gap-2">
				<h3 id={`${resetDialogId}-title`} class="text-lg text-on-dark uppercase">
					Сбросить изменения?
				</h3>
				<p
					id={`${resetDialogId}-description`}
					class="text-xs leading-relaxed font-medium text-ink-400"
				>
					Вы уверены, что хотите сбросить контент блока
					<span class="font-bold text-ink-200">"{componentType}"</span>
					к начальному состоянию? Все изменения будут безвозвратно удалены.
				</p>
			</div>

			<!-- Buttons Row -->
			<div class="mt-2 flex w-full items-center gap-3">
				<button
					type="button"
					class="flex-1 cursor-pointer rounded-xl border border-on-dark/10 bg-on-dark/5 px-4 py-3 text-xs font-bold tracking-wider text-on-dark uppercase transition-all duration-300 hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 active:scale-98"
					onclick={cancelReset}
					disabled={isResetting}
				>
					Отмена
				</button>
				<button
					type="button"
					class="flex-1 cursor-pointer rounded-xl bg-cat-6-600 px-4 py-3 text-xs font-bold tracking-wider text-on-dark uppercase transition-all duration-300 hover:bg-cat-6-500 hover:shadow-lg hover:shadow-cat-6-600/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 active:scale-98"
					onclick={confirmReset}
					disabled={isResetting}
				>
					{isResetting ? 'Сброс...' : 'Да, сбросить'}
				</button>
			</div>
		</div>
		<button
			type="button"
			tabindex="-1"
			class="absolute inset-0 h-full w-full cursor-default border-none bg-transparent outline-none"
			onclick={cancelReset}
			aria-label="Закрыть"
		></button>
	</dialog>
{/if}

<style>
	@media (max-width: 767px) {
		.component-controls-overlay {
			position: relative;
			top: auto;
			right: auto;
			left: auto;
			transform: none;
			translate: none;
			width: auto;
			max-width: 100%;
			margin: 0;
			padding: .375rem .5rem;
			flex-wrap: wrap;
			justify-content: flex-start;
		}
		.component-controls {
			flex-wrap: wrap;
			width: 100%;
		}
		.component-controls .version-list { position: static; margin-top: .25rem; max-width: 100%; }
	}
</style>
