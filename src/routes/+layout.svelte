<script>
	import { version } from '$app/environment';
	import { readDesignSystem } from '$lib/design-systems/registry';
	import { hasSiteAppearance } from '$lib/site-settings/appearance';
	import { normalizeYandexVerification } from '$lib/site-settings/analytics';
	import { canonicalUrl } from '$lib/seo.js';
	import { afterNavigate, onNavigate, replaceState } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { onMount, setContext, tick } from 'svelte';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import ServiceOrderIsland from '$lib/components/ServiceOrderIsland.svelte';
	import ClientAuthModal from '$lib/components/ClientAuthModal.svelte';
	import { clientAuthModal } from '$lib/stores/client-auth.svelte';
	import SiteSearchModal from '$lib/components/SiteSearchModal.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { watchYandexImageAccess } from '$lib/utils/yandex-image-access';
	import ContentBoundary from '$lib/components/ContentBoundary.svelte';
	import { siteSearch } from '$lib/stores/site-search.svelte';
	import NavigationBody from '$lib/components/NavigationBody.svelte';
	import LoadingProgress from '$lib/components/LoadingProgress.svelte';

	let { children } = $props();
	if (import.meta.env.PROD) {
		onMount(() =>
			watchYandexImageAccess(() => {
				toast.info(
					'Изображения не загрузились. Если включён VPN, попробуйте отключить его и обновить страницу.'
				);
			})
		);
	}
	let pendingContent = $state(0);
	let navigationBodies = $state(0);
	let showAdminLink = $state(false);
	const checkAdminSession = $derived(!/^\/(?:admin|_ds)(?:\/|$)/.test(page.url.pathname));

	$effect(() => {
		showAdminLink = false;
		if (!checkAdminSession) return;

		// Только запрос под /admin получает cookie входа в панель.
		const controller = new AbortController();
		void fetch('/admin/session', { signal: controller.signal })
			.then(async (response) => {
				if (!response.ok) return;
				const session = await response.json();
				if (!controller.signal.aborted) showAdminLink = session.authenticated === true;
			})
			.catch(() => {});
		return () => controller.abort();
	});

	setContext('leget-navigation-body', {
		active: () => loadingPage,
		register() {
			navigationBodies += 1;
			let stopped = false;
			return () => {
				if (stopped) return;
				stopped = true;
				navigationBodies -= 1;
			};
		}
	});
	setContext('leget-content-loading', {
		start() {
			pendingContent += 1;
			let stopped = false;
			return () => {
				if (stopped) return;
				stopped = true;
				pendingContent -= 1;
			};
		}
	});
	const loadingPage = $derived(
		!!navigating.to &&
			!navigating.willUnload &&
			(navigating.from?.url.pathname !== navigating.to.url.pathname ||
				navigating.from?.url.search !== navigating.to.url.search)
	);
	const loadingWorkspace = $derived(
		/^\/(admin|cabinet|partner|crm|curator|site-settings|university\/student)(\/|$)/.test(
			navigating.to?.url.pathname ?? ''
		)
	);

	// Кабинеты отправляют гостя на главную с командой открыть вход.
	// Обрабатываем её после каждого перехода независимо от шаблона и шапки.
	afterNavigate(async () => {
		// Первый afterNavigate вызывается до завершения инициализации роутера.
		await tick();
		if (page.url.searchParams.get('auth') !== 'client-login') return;
		const url = new URL(page.url);
		url.searchParams.delete('auth');
		replaceState(url, page.state);
		if (!page.data.client) clientAuthModal.open('login');
	});

	onNavigate((navigation) => {
		if (
			loadingPage ||
			navigation.from?.url.pathname === navigation.to?.url.pathname ||
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		)
			return;

		return new Promise((resolve) => {
			// Resume navigation after the old page is captured; finish after the new DOM is ready.
			const transition = document.startViewTransition(() => new Promise((done) => resolve(done)));
			transition.ready.catch(() => {});
			transition.finished.catch(() => {});
		});
	});

	afterNavigate((navigation) => {
		if (
			!navigation.from ||
			navigation.from.url.pathname === navigation.to?.url.pathname ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		)
			return;

		const region = document.querySelector('[data-smooth-navigation]');
		if (!region && document.startViewTransition) return;

		const target = region ?? document.body;
		if (target.classList.contains('page-entering')) {
			target.classList.remove('page-entering');
			void target.getBoundingClientRect();
		}
		target.classList.add('page-entering');
	});

	const seoCanonical = $derived(canonicalUrl(page.url));

	const seoPrivate = $derived(/^\/(?:admin|cabinet|partner|crm|curator|orders|site-settings|goals|_ds|favorites|selection|university\/(?:learn|student|auth|resources|interviews|certificate))(?:\/|$)/.test(page.url.pathname) || page.url.searchParams.has('draft'));

	const isDsCatalog = $derived(page.url.pathname.startsWith('/_ds'));
	const activeSite = $derived(
		page.data?.pageData?.site ?? page.error?.pageData?.site ?? page.data?.site ?? null
	);
	const yandexVerification = $derived(
		normalizeYandexVerification(activeSite?.header?.data?.yandexVerification)
	);
	const activeTemplateId = $derived(activeSite?.templateId ?? null);
	const activeDesignSystem = $derived(readDesignSystem(activeSite?.header?.data));
	const activeHasSiteAppearance = $derived(
		hasSiteAppearance(activeSite?.header?.data?.siteAppearance)
	);
	const contrastScopeParam = $derived(Number(activeTemplateId) === 2 ? '2' : 'full');
	const contrastVersionQuery = $derived(version ? `&v=${encodeURIComponent(version)}` : '');
	const surfaceContrastHref = $derived(
		isDsCatalog ? '' : `/surface-contrast.css?tpl=${contrastScopeParam}${contrastVersionQuery}`
	);
	const contrastPaletteHref = $derived(
		isDsCatalog || activeHasSiteAppearance
			? ''
			: `/contrast-palette.css?ds=${encodeURIComponent(activeDesignSystem)}&tpl=${contrastScopeParam}${contrastVersionQuery}`
	);
</script>

<svelte:head>
	{#if surfaceContrastHref}
		<link rel="stylesheet" href={surfaceContrastHref} data-surface-contrast />
	{/if}
	{#if contrastPaletteHref}
		<link rel="stylesheet" href={contrastPaletteHref} data-contrast-palette />
	{/if}
	{#if seoPrivate}
		<meta name="robots" content="noindex, nofollow" />
	{:else if page.status >= 200 && page.status < 300}
		<link rel="canonical" href={seoCanonical} />
		{#if yandexVerification}
			<meta name="yandex-verification" content={yandexVerification} />
		{/if}
	{/if}
<link rel="icon" href={favicon} /></svelte:head>

<LoadingProgress active={loadingPage || pendingContent > 0} />
{#if checkAdminSession && showAdminLink}
	<div class="admin-link-bar">
		<a href="/admin">Панель суперадмина</a>
	</div>
{/if}
{#if page.data.backendUnavailable}
	<aside role="status" class="offline-notice">
		Каталог временно недоступен. Информация о компании и услуги доступны.
		Пожалуйста, повторите попытку позже.
	</aside>
{/if}
<NavigationBody root delegated={navigationBodies > 0} workspace={loadingWorkspace}>
	<ContentBoundary message="Не удалось показать страницу." resetOnNavigation>
		{@render children()}
	</ContentBoundary>
</NavigationBody>

<Toast />

{#if siteSearch.open}
	<SiteSearchModal />
{/if}

<style>
	.admin-link-bar {
		padding: 0.375rem 1rem;
		background: var(--ds-surface-raised, Canvas);
		color: var(--ds-ink-900, CanvasText);
		text-align: end;
	}

	.admin-link-bar a {
		display: inline-flex;
		min-height: 2rem;
		align-items: center;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	.offline-notice {
		position: relative;
		z-index: 60;
		padding: 1rem;
		background: var(--ds-surface-raised, Canvas);
		color: var(--ds-ink-900, CanvasText);
		border-bottom: 1px solid currentColor;
		text-align: center;
	}
</style>

<!--
	Форма входа и регистрации клиента рендерится здесь, а не рядом с кнопками
	в баннере: `backdrop-blur` баннера делает его containing block'ом для
	`position: fixed`, и модалка схлопывалась внутрь узкой полосы.
-->
{#if clientAuthModal.mode}
	<ClientAuthModal onClose={() => clientAuthModal.close()} />
{/if}

<!--
	/_ds — каталог дизайн-системы: карточка должна содержать блок и ничего кроме блока,
	иначе плавающая кнопка заказа попадёт в каждое превью.
-->
{#if !page.url.pathname.startsWith('/admin') && !page.url.pathname.startsWith('/_ds') && !page.url.pathname.startsWith('/goals') && !page.url.pathname.startsWith('/site-settings') && !page.url.pathname.startsWith('/cabinet') && !page.url.pathname.startsWith('/partner') && !page.url.pathname.startsWith('/crm') && !page.url.pathname.startsWith('/university/')}
	<ServiceOrderIsland />
{/if}
