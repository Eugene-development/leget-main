<script lang="ts">
	import { publicMediaUrl } from '$lib/utils/public-media';
	import { flushSync } from 'svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { headerButtonStyle } from '$lib/site-settings/header-button';
	import { enhance } from '$app/forms';
	import type { ActionData, PageData, SubmitFunction } from './$types';
	import { siteAppearanceStyle, type SiteAppearance } from '$lib/site-settings/appearance';
	import {
		analyticsSettingsStatus,
		normalizeYandexVerification
	} from '$lib/site-settings/analytics';

	type Feedback = {
		success?: boolean;
		message?: string;
		errors?: Record<string, string>;
		values?: Partial<SiteAppearance> & {
			yandexMetrica?: string;
			yandexVerification?: string;
			googleAnalytics?: string;
			appearanceEnabled?: boolean;
			designSystem?: string;
			headerButtonColor?: string | null;
			leadCatcherEnabled?: boolean;
			leadCatcherPolicyHref?: string;
		};
		faviconUrl?: string | null;
	};

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const sections = [
		{ id: 'favicon', label: 'Логотип и фавиконка' },
		{ id: 'analytics', label: 'Счётчики и Вебмастер' },
		{ id: 'design-system', label: 'Дизайн-система' },
		{ id: 'appearance', label: 'Базовый стиль' },
		{ id: 'header-action', label: 'Кнопка в шапке' },
		{ id: 'lead-catcher', label: 'Ловец лидов' },
		{ id: 'summary', label: 'Сводка' }
	] as const;
	type SectionId = (typeof sections)[number]['id'];
	let activeSection = $state<SectionId>('favicon');
	const icons: Record<SectionId, string> = {
		favicon:
			'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 4-5 5 5M14 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
		analytics: 'M4 4v16h17M9 15v-4m5 4V5m5 10V8',
		'design-system': 'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
		appearance:
			'M4 7h3m4 0h9M4 17h9m4 0h3M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
		'header-action':
			'M9 16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M12 11l3 10 2-4 4-2-9-4Z',
		'lead-catcher':
			'M21 13a3 3 0 0 1-3 3h-7l-6 5v-5a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6ZM8 10h8',
		summary: 'M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2'
	};

	function errorSection(errors: Feedback['errors']): SectionId | undefined {
		if (!errors) return;
		if (errors.yandexMetrica || errors.yandexVerification || errors.googleAnalytics)
			return 'analytics';
		if (errors.leadCatcherPolicyHref) return 'lead-catcher';
		if (errors.headerButtonColor) return 'header-action';
		if (errors.designSystem) return 'design-system';
		if (Object.keys(errors).length) return 'appearance';
	}

	// Reveal the first invalid control before the browser tries to focus it.
	let revealingInvalidField = false;
	function revealInvalidField(event: Event) {
		if (revealingInvalidField || !(event.target instanceof HTMLElement)) return;
		const sectionId = event.target.closest('section')?.id;
		const section = sections.find(({ id }) => id === sectionId);
		if (!section) return;
		revealingInvalidField = true;
		flushSync(() => (activeSection = section.id));
		queueMicrotask(() => (revealingInvalidField = false));
	}
	const feedback = $derived((form as Feedback | null) ?? null);
	const site = $derived(data.site);
	const visibleSections = $derived(
		sections.filter(
			({ id }) =>
				(id !== 'header-action' || site.templateId === 2) &&
				(id !== 'lead-catcher' || site.leadCatcherAvailable)
		)
	);
	const faviconUrl = $derived(
		feedback && 'faviconUrl' in feedback ? feedback.faviconUrl : site.faviconUrl
	);

	// Начальный снимок нужен форме: после ввода поля живут независимо от обновлений load-data.
	// svelte-ignore state_referenced_locally
	let yandexMetrica = $state(data.site.yandexMetrica);
	// svelte-ignore state_referenced_locally
	let yandexVerification = $state(data.site.yandexVerification);
	// svelte-ignore state_referenced_locally
	let googleAnalytics = $state(data.site.googleAnalytics);
	// svelte-ignore state_referenced_locally
	let primaryColor = $state(data.site.appearance.primaryColor);
	// svelte-ignore state_referenced_locally
	let accentColor = $state(data.site.appearance.accentColor);
	// svelte-ignore state_referenced_locally
	let surfaceColor = $state(data.site.appearance.surfaceColor);
	// svelte-ignore state_referenced_locally
	let textColor = $state(data.site.appearance.textColor);
	// svelte-ignore state_referenced_locally
	let fontPreset = $state(data.site.appearance.fontPreset);
	// svelte-ignore state_referenced_locally
	let radiusPreset = $state(data.site.appearance.radiusPreset);
	// svelte-ignore state_referenced_locally
	let appearanceEnabled = $state(data.site.appearanceEnabled);
	// svelte-ignore state_referenced_locally
	let designSystem = $state(data.site.designSystem);
	// svelte-ignore state_referenced_locally
	let headerButtonCustom = $state(Boolean(data.site.headerButtonColor));
	// svelte-ignore state_referenced_locally
	let headerButtonColor = $state(data.site.headerButtonColor ?? '#b8860b');
	// svelte-ignore state_referenced_locally
	let leadCatcherEnabled = $state(data.site.leadCatcherEnabled);
	// svelte-ignore state_referenced_locally
	let leadCatcherPolicyHref = $state(data.site.leadCatcherPolicyHref);

	// Список готовых к выбору систем и признак, удалось ли его получить, приезжают
	// из load. Владельцу предлагаются только системы, опубликованные для его шаблона
	// и присутствующие в этой сборке фронта, — фильтр на сервере (designSystemOptions).
	const designSystems = $derived(data.designSystems);
	const designSystemsAvailable = $derived(data.designSystemsAvailable);
	const selectedSystem = $derived(
		designSystems.find((system) => system.slug === designSystem) ?? null
	);
	// Есть ли из чего выбирать: одна-единственная система (обычно Базовая) — это не
	// выбор, а данность, и об этом честнее сказать словами, чем показать select с одним
	// пунктом.
	const hasSystemChoice = $derived(designSystems.length > 1);

	$effect(() => {
		const section = errorSection(feedback?.errors);
		if (section) activeSection = section;
	});

	$effect(() => {
		if (feedback?.success === false && feedback.message) toast.error(feedback.message);
	});

	$effect(() => {
		const values = feedback?.values;
		if (!values) return;
		if (typeof values.yandexMetrica === 'string') yandexMetrica = values.yandexMetrica;
		if (typeof values.yandexVerification === 'string')
			yandexVerification = values.yandexVerification;
		if (typeof values.googleAnalytics === 'string') googleAnalytics = values.googleAnalytics;
		if (typeof values.primaryColor === 'string') primaryColor = values.primaryColor;
		if (typeof values.accentColor === 'string') accentColor = values.accentColor;
		if (typeof values.surfaceColor === 'string') surfaceColor = values.surfaceColor;
		if (typeof values.textColor === 'string') textColor = values.textColor;
		if (values.fontPreset) fontPreset = values.fontPreset;
		if (values.radiusPreset) radiusPreset = values.radiusPreset;
		if (typeof values.appearanceEnabled === 'boolean') appearanceEnabled = values.appearanceEnabled;
		if (typeof values.designSystem === 'string') designSystem = values.designSystem;
		if (typeof values.leadCatcherEnabled === 'boolean')
			leadCatcherEnabled = values.leadCatcherEnabled;
		if (typeof values.leadCatcherPolicyHref === 'string')
			leadCatcherPolicyHref = values.leadCatcherPolicyHref;
		if ('headerButtonColor' in values) {
			headerButtonCustom = values.headerButtonColor !== null;
			if (typeof values.headerButtonColor === 'string')
				headerButtonColor = values.headerButtonColor;
		}
	});

	const previewStyle = $derived(
		siteAppearanceStyle(
			{
				primaryColor,
				accentColor,
				surfaceColor,
				textColor,
				fontPreset,
				radiusPreset
			},
			designSystem
		)
	);
	const configuredCount = $derived(
		(yandexMetrica.trim() ? 1 : 0) + (googleAnalytics.trim() ? 1 : 0)
	);

	// Подтверждение живёт внутри enhance, а не в onsubmit: enhance не смотрит на
	// defaultPrevented, поэтому отмена из отдельного обработчика остановила бы только
	// нативную отправку, а фоновый POST всё равно ушёл бы.
	const confirmFaviconDelete: SubmitFunction = ({ cancel }) => {
		if (!window.confirm('Удалить фавиконку с сайта?')) cancel();
	};

	const confirmLogoDelete: SubmitFunction = ({ cancel }) => {
		if (!window.confirm('Удалить общий логотип с сайта?')) cancel();
	};

	// Сохранение идёт фоновым POST и вместе с очисткой кеша сайта занимает заметное
	// время: без индикатора кнопка выглядит нерабочей и владелец жмёт её повторно.
	let saving = $state(false);
	const trackSaving: SubmitFunction = () => {
		saving = true;
		return async ({ update }) => {
			try {
				// This is a settings form: native reset would empty unbound color
				// inputs and uncheck the appearance switch after a successful save.
				await update({ reset: false });
			} finally {
				saving = false;
			}
		};
	};
</script>

<svelte:head>
	<title>Общие настройки сайта</title>
	<meta name="description" content="Фавиконка, аналитика и базовый стиль сайта" />
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{@html '<!-- THESIS: Общие настройки читаются как единый паспорт сайта, а не как россыпь несвязанных карточек. OWN-WORLD: Светло-серая инструментальная поверхность LEGET, белые рабочие листы, тонкие линии и один алый сигнал сохранения. STORY: Владелец проверяет домен, подключает favicon и аналитику, затем задаёт базовый визуальный характер всему сайту. FIRST VIEWPORT: Слева липкое оглавление и состояние, справа сразу видны favicon и последовательность настроек; сохранение завершает документ. FORM: Паспорт сайта с живым образцом, кандидат 7, seed 46fbd18f. FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md -->'}
<main class="settings min-h-screen bg-slate-50 text-slate-900">
	<header class="bg-gradient-to-b from-teal-50 to-slate-50">
		<div class="mx-auto max-w-[1440px] px-4 pt-5 sm:px-8 sm:pt-8">
			<a
				href="/"
				class="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-800 hover:underline"
			>
				<svg
					class="size-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					aria-hidden="true"
				>
					<path d="M19 12H5m6-6-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
				На сайт
			</a>
			<div class="mt-2 flex flex-wrap items-center justify-between gap-4">
				<h1 class="text-3xl text-balance sm:text-4xl">Общие настройки сайта</h1>
				<div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
					<span class="wrap-anywhere text-slate-600">{site.domain}</span>
					<span
						class="inline-flex items-center gap-2 rounded-full bg-teal-100/60 px-3 py-1.5 font-medium text-teal-900"
					>
						<svg
							class="size-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							aria-hidden="true"><path d={icons.analytics} /></svg
						>
						{configuredCount} из 2 счётчиков
					</span>
				</div>
			</div>
		</div>
	</header>

	<div
		class="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[18rem_minmax(0,1fr)] xl:gap-8"
	>
		<aside
			class="panel min-w-0 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-auto lg:p-5"
			aria-label="Разделы настроек"
		>
			<div
				class="flex flex-wrap items-center justify-between gap-1 px-1 lg:mb-4 lg:block lg:border-b lg:border-slate-100 lg:pb-5"
			>
				<p class="font-semibold wrap-anywhere">{site.name || 'Сайт без названия'}</p>
				<p class="text-sm text-slate-600 lg:mt-1">Шаблон {site.templateId ?? 'не указан'}</p>
			</div>
			<div class="mt-3 lg:hidden">
				<select
					aria-label="Раздел настроек"
					class="settings-input font-medium"
					bind:value={activeSection}
				>
					{#each visibleSections as section (section.id)}
						<option value={section.id}>{section.label}</option>
					{/each}
				</select>
			</div>
			<nav class="hidden gap-1 lg:grid" aria-label="Разделы настроек">
				{#each visibleSections as section (section.id)}
					<button
						type="button"
						class="flex min-h-12 items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 aria-current:border-teal-200 aria-current:bg-teal-50 aria-current:font-semibold aria-current:text-teal-900"
						aria-current={activeSection === section.id ? 'true' : undefined}
						aria-controls={section.id}
						data-goal-ignore="Переключение раздела настроек сайта"
						onclick={() => (activeSection = section.id)}
					>
						<svg
							class="size-5 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.7"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d={icons[section.id]} />
						</svg>
						{section.label}
					</button>
				{/each}
			</nav>
		</aside>

		<div class="min-w-0">
			{#if feedback?.message}
				<div
					class="mb-6 rounded-xl border px-4 py-3 text-sm {feedback.success
						? 'border-teal-200 bg-teal-50 text-teal-900'
						: 'border-rose-200 bg-rose-50 text-rose-800'}"
					role={feedback.success ? 'status' : 'alert'}
				>
					{feedback.message}
				</div>
			{/if}

			<section id="favicon" hidden={activeSection !== 'favicon'}>
				<p
					class="mb-5 flex items-start gap-3 rounded-2xl bg-teal-100/60 px-5 py-4 text-sm text-teal-950"
				>
					<svg
						class="mt-0.5 size-5 shrink-0"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.8"
						aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v2" /></svg
					>
					Логотип и фавиконка обновляются на сайте сразу после загрузки или удаления.
				</p>
				<div
					class="panel grid items-center gap-6 p-5 sm:p-7 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.65fr)]"
				>
					<div>
						<h2 class="text-xl sm:text-2xl">Фавиконка</h2>
						<p class="mt-3 max-w-[65ch] text-sm text-slate-600">
							Значок во вкладке браузера. Загрузите файл .ico размером до 1 МБ.
						</p>

						<form
							method="POST"
							action="?/uploadFavicon"
							enctype="multipart/form-data"
							use:enhance
							class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end"
						>
							<label class="block min-w-0 flex-1 text-sm" for="favicon-file">
								<span class="mb-2 block font-medium">Файл фавиконки</span>
								<input
									id="favicon-file"
									name="favicon"
									type="file"
									accept=".ico"
									required
									class="block w-full min-w-0 cursor-pointer truncate rounded-xl border border-dashed border-slate-300 bg-white pr-2 text-sm text-slate-600 file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-slate-100 file:px-3 file:font-medium file:text-slate-800 hover:file:bg-teal-50"
								/>
							</label>
							<button type="submit" class="settings-secondary-button">Загрузить</button>
						</form>
					</div>

					<div class="min-w-0 rounded-2xl bg-slate-50 p-5">
						<div class="flex items-center gap-4">
							<div
								class="flex size-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white"
							>
								{#if faviconUrl}
									<img
										src={publicMediaUrl(faviconUrl)}
										alt="Текущая фавиконка"
										class="h-8 w-8 object-contain"
									/>
								{:else}
									<svg
										class="h-7 w-7 text-text-secondary"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										aria-hidden="true"
									>
										<path
											d="M3 12h18M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3q-8 9 0 18 8-9 0-18"
											style="stroke-width: var(--ds-icon-stroke)"
										/>
									</svg>
								{/if}
							</div>
							<div class="min-w-0">
								<p class="text-sm font-semibold text-slate-900">
									{faviconUrl ? 'Фавиконка опубликована' : 'Используется иконка платформы'}
								</p>
								<p class="mt-1 text-xs wrap-anywhere text-text-secondary">
									{faviconUrl ?? 'Загрузите собственный файл'}
								</p>
							</div>
						</div>
						{#if faviconUrl}
							<form
								method="POST"
								action="?/deleteFavicon"
								use:enhance={confirmFaviconDelete}
								class="mt-5 border-t border-border-light pt-4"
							>
								<button
									type="submit"
									class="min-h-11 rounded-xl bg-rose-50 px-4 text-sm font-medium text-rose-800 transition hover:bg-rose-100"
								>
									Удалить фавиконку
								</button>
							</form>
						{/if}
					</div>
				</div>
				<div
					class="panel mt-6 grid items-center gap-6 p-5 sm:p-7 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.65fr)]"
				>
					<div>
						<h2 class="text-xl sm:text-2xl">Логотип сайта</h2>
						<p class="mt-3 max-w-[65ch] text-sm text-slate-600">
							Общий логотип для шапки и футера. Загрузите PNG, JPEG или WEBP размером до 2 МБ.
						</p>
						<form
							method="POST"
							action="?/uploadLogo"
							enctype="multipart/form-data"
							use:enhance
							class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end"
						>
							<label class="block min-w-0 flex-1 text-sm" for="logo-file">
								<span class="mb-2 block font-medium">Файл логотипа</span>
								<input
									id="logo-file"
									name="logo"
									type="file"
									accept="image/png,image/jpeg,image/webp"
									required
									class="block w-full min-w-0 cursor-pointer truncate rounded-xl border border-dashed border-slate-300 bg-white pr-2 text-sm text-slate-600 file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-slate-100 file:px-3 file:font-medium file:text-slate-800 hover:file:bg-teal-50"
								/>
							</label>
							<button
								type="submit"
								class="settings-secondary-button"
								data-goal-ignore="Настройки сайта: загрузка общего логотипа">Загрузить</button
							>
						</form>
					</div>
					<div class="min-w-0 rounded-2xl bg-slate-50 p-5">
						{#if site.logoUrl}
							<img
								src={publicMediaUrl(site.logoUrl)}
								alt="Текущий логотип сайта"
								class="h-16 max-w-full object-contain object-left"
							/>
							<form
								method="POST"
								action="?/deleteLogo"
								use:enhance={confirmLogoDelete}
								class="mt-5 border-t border-border-light pt-4"
							>
								<button
									type="submit"
									class="min-h-11 rounded-xl bg-rose-50 px-4 text-sm font-medium text-rose-800 transition hover:bg-rose-100"
									data-goal-ignore="Настройки сайта: удаление общего логотипа"
									>Удалить общий логотип</button
								>
							</form>
						{:else}
							<div class="flex items-center gap-4">
								<svg
									class="size-14 shrink-0 rounded-xl border border-slate-200 bg-white p-3 text-slate-500"
									viewBox="0 0 24 24"
									stroke="currentColor"
									fill="none"
									stroke-width="1.5"
									aria-hidden="true"><path d={icons.favicon} /></svg
								>
								<p class="text-sm font-medium">Общий логотип не загружен</p>
							</div>
						{/if}
					</div>
				</div>
			</section>

			<form
				method="POST"
				action="?/save"
				use:enhance={trackSaving}
				hidden={activeSection === 'favicon'}
				oninvalidcapture={revealInvalidField}
			>
				<section id="analytics" hidden={activeSection !== 'analytics'}>
					<h2 class="text-xl sm:text-2xl">Счётчики и Вебмастер</h2>

					<div class="mt-5 grid gap-5">
						<div
							class="panel grid gap-4 p-5 sm:p-6 md:grid-cols-[12rem_minmax(0,1fr)] md:items-start"
						>
							<div>
								<label for="yandex-metrica" class="text-sm font-semibold text-slate-900"
									>Яндекс Метрика</label
								>
								<p class="mt-1 text-sm text-slate-600">Числовой ID счётчика</p>
							</div>
							<div>
								<input
									id="yandex-metrica"
									name="yandexMetrica"
									bind:value={yandexMetrica}
									inputmode="numeric"
									maxlength="20"
									placeholder="12345678"
									aria-describedby={feedback?.errors?.yandexMetrica
										? 'yandex-help yandex-error'
										: 'yandex-help'}
									aria-invalid={feedback?.errors?.yandexMetrica ? 'true' : undefined}
									class="settings-input"
								/>
								<p id="yandex-help" class="mt-2 text-sm text-slate-600">
									Включаются карта кликов, точный показатель отказов и Вебвизор.
								</p>
								{#if feedback?.errors?.yandexMetrica}
									<p id="yandex-error" class="mt-2 text-sm text-rose-800">
										{feedback.errors.yandexMetrica}
									</p>
								{/if}
							</div>
						</div>

						<div
							class="panel grid gap-4 p-5 sm:p-6 md:grid-cols-[12rem_minmax(0,1fr)] md:items-start"
						>
							<div>
								<label for="yandex-verification" class="text-sm font-semibold text-slate-900"
									>Яндекс Вебмастер</label
								>
								<p class="mt-1 text-sm text-slate-600">Подтверждение прав на сайт</p>
							</div>
							<div>
								<input
									id="yandex-verification"
									name="yandexVerification"
									bind:value={yandexVerification}
									placeholder="Код или метатег yandex-verification"
									autocomplete="off"
									spellcheck="false"
									aria-describedby={feedback?.errors?.yandexVerification
										? 'verification-help verification-error'
										: 'verification-help'}
									aria-invalid={feedback?.errors?.yandexVerification ? 'true' : undefined}
									class="settings-input"
								/>
								<p id="verification-help" class="mt-2 text-sm text-slate-600">
									Вставьте метатег целиком или значение content. Сохраните настройки и запустите
									проверку в Вебмастере. Чтобы удалить тег, очистите поле и сохраните настройки.
								</p>
								{#if feedback?.errors?.yandexVerification}
									<p id="verification-error" class="mt-2 text-sm text-rose-800">
										{feedback.errors.yandexVerification}
									</p>
								{/if}
							</div>
						</div>

						<div
							class="panel grid gap-4 p-5 sm:p-6 md:grid-cols-[12rem_minmax(0,1fr)] md:items-start"
						>
							<div>
								<label for="google-analytics" class="text-sm font-semibold text-slate-900"
									>Google tag</label
								>
								<p class="mt-1 text-sm text-slate-600">Analytics, Ads или единый тег</p>
							</div>
							<div>
								<input
									id="google-analytics"
									name="googleAnalytics"
									bind:value={googleAnalytics}
									maxlength="35"
									placeholder="G-XXXXXXXXXX"
									aria-describedby={feedback?.errors?.googleAnalytics
										? 'google-help google-error'
										: 'google-help'}
									aria-invalid={feedback?.errors?.googleAnalytics ? 'true' : undefined}
									class="settings-input uppercase"
								/>
								<p id="google-help" class="mt-2 text-sm text-slate-600">
									Поддерживаются идентификаторы G-, GT-, AW- и DC-.
								</p>
								{#if feedback?.errors?.googleAnalytics}
									<p id="google-error" class="mt-2 text-sm text-rose-800">
										{feedback.errors.googleAnalytics}
									</p>
								{/if}
							</div>
						</div>
					</div>
				</section>

				<section
					class="panel p-5 sm:p-7"
					id="design-system"
					hidden={activeSection !== 'design-system'}
				>
					<h2 class="text-xl sm:text-2xl">Дизайн-система</h2>

					<div
						class="mt-6 grid gap-4 border-t border-slate-100 pt-6 md:grid-cols-[220px_minmax(0,1fr)] md:items-start"
					>
						<div>
							<label for="design-system-select" class="text-sm font-semibold text-slate-900"
								>Система сайта</label
							>
							<p class="mt-1 text-sm text-slate-600">Применяется ко всем страницам</p>
						</div>
						<div>
							{#if hasSystemChoice}
								<select
									id="design-system-select"
									name="designSystem"
									bind:value={designSystem}
									aria-describedby={feedback?.errors?.designSystem
										? 'design-system-help design-system-error'
										: 'design-system-help'}
									aria-invalid={feedback?.errors?.designSystem ? 'true' : undefined}
									class="settings-input"
								>
									{#each designSystems as system (system.slug)}
										<option value={system.slug}>
											{system.name}{system.isBase ? ' — по умолчанию' : ''}
										</option>
									{/each}
								</select>
							{:else}
								<!-- Выбирать не из чего: держим значение скрытым полем, чтобы сохранение
								     формы не стёрло текущую систему, и объясняем словами. -->
								<input type="hidden" name="designSystem" value={designSystem} />
								<p class="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900">
									{#if !designSystemsAvailable}
										Список систем сейчас получить не удалось. Сайт остаётся на текущей системе «{selectedSystem?.name ??
											designSystem}».
									{:else}
										Для вашего шаблона пока опубликована только «{selectedSystem?.name ??
											designSystem}». Другие системы появятся здесь, когда их подготовят для этого
										шаблона.
									{/if}
								</p>
							{/if}
							<p id="design-system-help" class="mt-2 text-sm text-slate-600">
								{#if selectedSystem?.description}
									{selectedSystem.description}
								{:else}
									Смена системы перекрашивает и перекраивает блоки сразу на всём сайте.
								{/if}
							</p>
							{#if feedback?.errors?.designSystem}
								<p id="design-system-error" class="mt-2 text-sm text-rose-800">
									{feedback.errors.designSystem}
								</p>
							{/if}
						</div>
					</div>
				</section>

				<section id="appearance" hidden={activeSection !== 'appearance'}>
					<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
						<div class="panel min-w-0 p-5 sm:p-6">
							<h2 class="text-xl sm:text-2xl">Базовый стиль</h2>
							<label
								class="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm"
							>
								<input
									type="checkbox"
									role="switch"
									name="appearanceEnabled"
									bind:checked={appearanceEnabled}
									aria-labelledby="appearance-label"
									aria-describedby="appearance-help"
									class="peer sr-only"
								/>
								<span
									aria-hidden="true"
									class="relative mt-0.5 h-7 w-12 shrink-0 rounded-full border border-border-medium transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-teal-700 motion-reduce:transition-none"
									class:bg-teal-700={appearanceEnabled}
									class:bg-slate-300={!appearanceEnabled}
								>
									<span
										class="absolute top-0.75 left-0.75 h-5 w-5 rounded-full bg-surface-card shadow-sm transition-transform motion-reduce:transition-none"
										class:translate-x-5={appearanceEnabled}
									></span>
								</span>
								<span>
									<span id="appearance-label" class="block text-text-primary"
										>Применить базовый стиль ко всему сайту</span
									>
									<span id="appearance-help" class="mt-1 block text-sm text-slate-600">
										{#if appearanceEnabled}
											Включён: настройки ниже применятся ко всему сайту после сохранения.
										{:else}
											Выключен: поля недоступны. После сохранения сайт использует оформление
											дизайн-системы.
										{/if}
									</span>
								</span>
							</label>

							<fieldset
								class="mt-8 min-w-0"
								disabled={!appearanceEnabled}
								class:opacity-50={!appearanceEnabled}
							>
								<legend class="text-sm font-semibold text-slate-900">Основные цвета</legend>
								<div class="mt-4 divide-y divide-border-light border-y border-border-light">
									{@render colorField(
										'primaryColor',
										'Основной',
										'Заголовки и основные элементы',
										primaryColor,
										(value) => (primaryColor = value)
									)}
									{@render colorField(
										'accentColor',
										'Акцент',
										'Ссылки, маркеры и активные состояния',
										accentColor,
										(value) => (accentColor = value)
									)}
									{@render colorField(
										'surfaceColor',
										'Фон',
										'Светлая поверхность страниц',
										surfaceColor,
										(value) => (surfaceColor = value)
									)}
									{@render colorField(
										'textColor',
										'Текст',
										'Основной цвет текста',
										textColor,
										(value) => (textColor = value)
									)}
								</div>
							</fieldset>

							<fieldset
								class="mt-8 grid min-w-0 gap-6 sm:grid-cols-2"
								disabled={!appearanceEnabled}
								class:opacity-50={!appearanceEnabled}
								aria-label="Шрифты и скругления"
							>
								<label class="block text-sm" for="font-preset">
									<span class="mb-2 block font-semibold text-slate-900">Пара шрифтов</span>
									<select
										id="font-preset"
										name="fontPreset"
										bind:value={fontPreset}
										class="settings-input"
									>
										<option value="editorial">Редакционная</option>
										<option value="modern">Современная</option>
										<option value="classic">Классическая</option>
									</select>
									<span class="mt-2 block text-sm text-slate-600">
										Заголовок и основной текст меняются согласованно.
									</span>
								</label>

								<label class="block text-sm" for="radius-preset">
									<span class="mb-2 block font-semibold text-slate-900">Форма углов</span>
									<select
										id="radius-preset"
										name="radiusPreset"
										bind:value={radiusPreset}
										class="settings-input"
									>
										<option value="sharp">Строгая</option>
										<option value="balanced">Сбалансированная</option>
										<option value="soft">Мягкая</option>
									</select>
									<span class="mt-2 block text-sm text-slate-600">
										Меняет единую шкалу скруглений компонентов.
									</span>
								</label>
							</fieldset>
						</div>

						<div class="panel min-w-0 p-4 xl:sticky xl:top-4" class:opacity-50={!appearanceEnabled}>
							<p class="mb-3 text-sm font-semibold text-slate-700">
								{appearanceEnabled ? 'Живой образец' : 'Образец не применяется'}
							</p>
							<div class="overflow-hidden rounded-xl border border-slate-200">
								<div class="space-y-4 p-4" style={previewStyle} data-ds-contrast-root>
									{#each ['light', 'dark'] as theme}
										<div
											data-ds-surface={theme}
											class="rounded-xl p-5"
											style={`background: var(--ds-${theme}-surface); color: var(--ds-contrast-${theme}-copy)`}
										>
											<p class="ds-accent text-xs">
												{theme === 'light' ? 'Светлая поверхность' : 'Тёмная поверхность'}
											</p>
											<h3 class="mt-3 text-3xl">Ваш сайт в одном стиле</h3>
											<p class="ds-copy mt-3 text-sm">
												Текст, ссылка и кнопка адаптируются к фону компонента.
											</p>
											<span class="ds-accent mt-3 inline-block text-sm underline"
												>Пример ссылки</span
											>
											<button
												type="button"
												disabled={!appearanceEnabled}
												class="ds-action mt-5 min-h-11 rounded-xl px-5 text-sm"
												>Основное действие</button
											>
										</div>
									{/each}
								</div>
								<div class="grid grid-cols-4 border-t border-border-light" aria-label="Палитра">
									<span class="h-10" style={`background: ${primaryColor}`} title="Основной"></span>
									<span class="h-10" style={`background: ${accentColor}`} title="Акцент"></span>
									<span class="h-10" style={`background: ${surfaceColor}`} title="Фон"></span>
									<span class="h-10" style={`background: ${textColor}`} title="Текст"></span>
								</div>
							</div>
						</div>
					</div>
				</section>

				{#if site.templateId === 2}
					<section
						class="panel p-5 sm:p-7"
						id="header-action"
						hidden={activeSection !== 'header-action'}
					>
						<h2 class="text-xl sm:text-2xl">Кнопка в шапке</h2>
						<input type="hidden" name="headerButtonSettings" value="1" />
						<label
							class="mt-6 mb-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-teal-50 p-4 text-sm font-medium text-teal-950"
						>
							<input
								type="checkbox"
								class="size-5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
								name="headerButtonCustom"
								bind:checked={headerButtonCustom}
							/>
							Свой цвет
						</label>
						<fieldset
							disabled={!headerButtonCustom}
							class="mt-4"
							class:opacity-50={!headerButtonCustom}
						>
							{@render colorField(
								'headerButtonColor',
								'Цвет кнопки',
								'Градиент и читаемый текст подбираются автоматически',
								headerButtonColor,
								(value) => (headerButtonColor = value)
							)}
						</fieldset>
						<p class="mt-4 text-sm text-slate-600">
							{headerButtonCustom
								? 'Индивидуальный цвет сайта'
								: 'Используется цвет дизайн-системы'}
						</p>
						<div class="mt-6 rounded-xl bg-slate-50 p-5">
							<p class="mb-3 text-sm font-medium text-slate-600">Предпросмотр</p>
							<button
								type="button"
								class="ds-header-action inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-lg px-5 py-3 text-sm font-medium"
								style={headerButtonStyle(headerButtonCustom ? headerButtonColor : null)}
							>
								<span class="cta-shimmer"></span><span class="relative z-10"
									>Записаться в салон</span
								>
							</button>
						</div>
					</section>
				{/if}

				{#if site.leadCatcherAvailable}
					<section
						class="panel p-5 sm:p-7"
						id="lead-catcher"
						hidden={activeSection !== 'lead-catcher'}
					>
						<h2 class="text-xl sm:text-2xl">Ловец лидов</h2>
						<input type="hidden" name="leadCatcherSettings" value="1" />
						<label
							class="mt-6 mb-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-teal-50 p-4 text-sm font-medium text-teal-950"
						>
							<input
								type="checkbox"
								class="size-5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
								name="leadCatcherEnabled"
								bind:checked={leadCatcherEnabled}
								aria-describedby="lead-catcher-help"
							/>
							Показывать форму при уходе со страницы
						</label>
						<p id="lead-catcher-help" class="max-w-prose text-sm text-slate-600">
							Форма консультации появляется, когда посетитель уводит курсор за верхнюю границу
							страницы. Показ возможен после 15 секунд на сайте и не чаще раза в сутки.
						</p>
						<label class="mt-6 block max-w-md text-sm" for="lead-catcher-policy">
							<span class="mb-2 block font-semibold text-slate-900"
								>Путь к политике конфиденциальности</span
							>
							<input
								id="lead-catcher-policy"
								name="leadCatcherPolicyHref"
								type="text"
								bind:value={leadCatcherPolicyHref}
								placeholder="/privacy"
								class="settings-input"
								aria-describedby={feedback?.errors?.leadCatcherPolicyHref
									? 'lead-catcher-policy-help lead-catcher-policy-error'
									: 'lead-catcher-policy-help'}
								aria-invalid={feedback?.errors?.leadCatcherPolicyHref ? 'true' : undefined}
							/>
							<span id="lead-catcher-policy-help" class="mt-2 block text-sm text-slate-600">
								Укажите существующую страницу сайта. По умолчанию используется /privacy.
							</span>
							{#if feedback?.errors?.leadCatcherPolicyHref}
								<span id="lead-catcher-policy-error" class="mt-2 block text-sm text-rose-800">
									{feedback.errors.leadCatcherPolicyHref}
								</span>
							{/if}
						</label>
					</section>
				{/if}

				<section class="panel p-5 sm:p-7" id="summary" hidden={activeSection !== 'summary'}>
					<h2 class="text-xl sm:text-2xl">Сводка</h2>
					<dl
						class="mt-5 divide-y divide-slate-200 rounded-xl bg-slate-50 px-5 text-sm [&_dd]:font-semibold [&_dd]:wrap-anywhere"
					>
						<div class="flex flex-wrap justify-between gap-3 py-4">
							<dt class="text-text-secondary">Область применения</dt>
							<dd>Все публичные страницы</dd>
						</div>
						<div class="flex flex-wrap justify-between gap-3 py-4">
							<dt class="text-text-secondary">Яндекс Метрика</dt>
							<dd>{analyticsSettingsStatus(yandexMetrica, site.yandexMetrica, 'yandex')}</dd>
						</div>
						<div class="flex flex-wrap justify-between gap-3 py-4">
							<dt class="text-text-secondary">Яндекс Вебмастер</dt>
							<dd>
								{#if yandexVerification.trim() && !normalizeYandexVerification(yandexVerification)}
									Некорректный код
								{:else if normalizeYandexVerification(yandexVerification) !== site.yandexVerification}
									{yandexVerification.trim() ? 'Тег будет сохранён' : 'Тег будет удалён'}
								{:else}
									{site.yandexVerification ? 'Тег сохранён' : 'Тег не задан'}
								{/if}
							</dd>
						</div>
						<div class="flex flex-wrap justify-between gap-3 py-4">
							<dt class="text-text-secondary">Google tag</dt>
							<dd>{analyticsSettingsStatus(googleAnalytics, site.googleAnalytics, 'google')}</dd>
						</div>
						<div class="flex flex-wrap justify-between gap-3 py-4">
							<dt class="text-text-secondary">Базовый стиль</dt>
							<dd>{appearanceEnabled ? `${fontPreset} · ${radiusPreset}` : 'Не применяется'}</dd>
						</div>
					</dl>
				</section>
				<div
					class="panel mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
				>
					<p class="max-w-prose text-sm text-slate-600">
						Сохранятся изменения во всех разделах настроек.
					</p>
					<button
						type="submit"
						class="settings-primary-button"
						disabled={saving}
						aria-busy={saving ? 'true' : undefined}
					>
						{#if saving}
							<span class="settings-button-spinner" aria-hidden="true"></span>
							Сохраняем…
						{:else}
							Сохранить настройки
						{/if}
					</button>
				</div>
			</form>
		</div>
	</div>
</main>

{#snippet colorField(
	name:
		| keyof Pick<SiteAppearance, 'primaryColor' | 'accentColor' | 'surfaceColor' | 'textColor'>
		| 'headerButtonColor',
	label: string,
	description: string,
	value: string,
	setValue: (value: string) => void
)}
	<div class="grid gap-3 py-4 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,1.15fr)] sm:items-center">
		<div>
			<label for={name} class="text-sm font-semibold text-slate-900">{label}</label>
			<p class="mt-1 text-sm text-slate-600">{description}</p>
		</div>
		<div class="flex items-center gap-3">
			<input
				id={`${name}-picker`}
				type="color"
				{value}
				oninput={(event) => setValue(event.currentTarget.value)}
				class="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-border-light bg-surface-card p-1"
				aria-label={`Выбрать цвет: ${label}`}
			/>
			<input
				id={name}
				{name}
				type="text"
				{value}
				oninput={(event) => setValue(event.currentTarget.value)}
				pattern={'#[0-9A-Fa-f]{6}'}
				maxlength="7"
				required
				class="settings-input max-w-44 min-w-0 font-mono uppercase"
				aria-invalid={feedback?.errors?.[name] ? 'true' : undefined}
				aria-describedby={feedback?.errors?.[name] ? `${name}-error` : undefined}
			/>
		</div>
		{#if feedback?.errors?.[name]}
			<p id={`${name}-error`} class="text-sm text-rose-800 sm:col-start-2">
				{feedback.errors[name]}
			</p>
		{/if}
	</div>
{/snippet}

<style>
	.settings {
		font-family: Inter, system-ui, sans-serif;
	}

	.settings :is(h1, h2) {
		font-family: inherit;
		font-weight: 650;
		line-height: 1.3;
		letter-spacing: -0.02em;
	}

	.panel {
		border: 1px solid var(--color-slate-200);
		border-radius: 1.125rem;
		background-color: var(--color-white);
		box-shadow: 0 3px 12px rgb(15 23 42 / 4%);
	}

	.settings :is(a, button, input, select):focus-visible {
		outline: 2px solid var(--color-teal-700);
		outline-offset: 2px;
	}

	.settings-input {
		display: block;
		min-height: 2.875rem;
		width: 100%;
		border: 1px solid var(--color-slate-300);
		border-radius: 0.75rem;
		background-color: var(--color-white);
		padding: 0.625rem 0.875rem;
		font-size: 1rem;
		color: var(--color-slate-900);
	}

	select.settings-input {
		padding-right: 2.25rem;
	}

	.settings-input[aria-invalid='true'] {
		border-color: var(--color-rose-600);
	}

	.settings-primary-button,
	.settings-secondary-button {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		justify-content: center;
		border-radius: 0.75rem;
		padding: 0.625rem 1.125rem;
		font-size: 0.875rem;
		font-weight: 600;
		background: var(--color-teal-700);
		color: var(--color-white);
		transition: background-color 150ms;
	}

	.settings-primary-button {
		flex-shrink: 0;
	}

	.settings-primary-button:hover,
	.settings-secondary-button:hover {
		background: var(--color-teal-800);
	}

	.settings-primary-button:disabled {
		cursor: progress;
		opacity: 0.72;
	}

	.settings-button-spinner {
		margin-right: 0.5rem;
		display: inline-block;
		height: 1rem;
		width: 1rem;
		flex: none;
		border-radius: 9999px;
		border: 2px solid currentColor;
		border-top-color: transparent;
		animation: settings-button-spin 0.7s linear infinite;
	}

	@keyframes settings-button-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.settings-button-spinner {
			animation-duration: 1.8s;
		}
	}
</style>
