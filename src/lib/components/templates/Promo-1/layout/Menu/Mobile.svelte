<script lang="ts">
	import { uiStore } from '$lib/stores/ui.svelte';
	import MobileMenuV1 from './v1/MobileMenu.svelte';
	import MobileMenuV2 from './v2/MobileMenu.svelte';
	import MobileMenuV3 from './v3/MobileMenu.svelte';
	import MobileMenuV4 from './v4/MobileMenu.svelte';
	import type { CatalogItem } from '../catalogItems';
	import type { ServiceItem } from '../serviceItems';
	import type { BannerLink } from '../bannerLinks';

	// Мобильное меню (хэдер Promo-1) — та же навигация, что в `Menu/index.svelte`,
	// на узком экране. Версию НЕ выбирает: читает ту же `data.menuVersion`, что
	// и десктопное меню, поэтому переключатель в SideDrawer меняет обе стороны
	// разом, а мобильный вариант не может разойтись с десктопным.
	//
	// Собственного артикула у мобильных вариантов нет: `v1/MobileMenu.svelte` —
	// вторая половина версии `1.М.1.1`, а не отдельный компонент. Раздел «М»
	// (тип Header) остаётся одним, номера версий общие.
	//
	// Данные приходят пропсами из Header.svelte — те же, что у десктопной
	// половины, плюс список городов: на узком экране выбор города живёт в меню,
	// а не отдельной кнопкой в шапке. С 25.08.2026 к ним добавились телефон,
	// почта и ссылки баннера: строка шапки переехала из баннера в хэдер и
	// отдала листу всё, что не читается значком без подписи.
	let {
		data = {},
		links = [],
		visibleCatalogItems = [],
		visibleServiceItems = [],
		disabledRubrics = [],
		disabledServices = [],
		cities = [],
		sitePhone = '',
		email = '',
		contactsLink = null,
		informationLinks = [],
		isEditable = false,
		onToggleRubric,
		onToggleService
	}: {
		data: Record<string, unknown>;
		links: { href: string; label: string }[];
		visibleCatalogItems: CatalogItem[];
		visibleServiceItems: ServiceItem[];
		disabledRubrics: string[];
		disabledServices: string[];
		cities: { label: string }[];
		sitePhone: string;
		email: string;
		contactsLink: BannerLink | null;
		informationLinks: BannerLink[];
		isEditable: boolean;
		onToggleRubric: (href: string, currentEnabled: boolean, e: Event) => void;
		onToggleService: (href: string, currentEnabled: boolean, e: Event) => void;
	} = $props();

	// v4 и v5 используют общие контакты и личный кабинет.
	type MenuVersion = 'v1' | 'v2' | 'v3' | 'v4' | 'v5';

	// Версия читается выражением, а не эффектом: на сервере эффекты не идут, и
	// SSR отдавал бы v1 независимо от данных — на живых сайтах это подмена
	// варианта после гидратации (тот же разбор, что в `Menu/index.svelte`).
	const version = $derived<MenuVersion>((data?.menuVersion as MenuVersion) ?? 'v1');

	// Fixed-лист привязан к окну, независимо от transform анимированной шапки.
	// Svelte-контекст остаётся прежним; положение строки приходит через --p1-sheet-top.
	function portal(node: HTMLElement) {
		const site = node.closest('[data-site-template]');
		for (const attribute of ['data-site-template', 'data-site-appearance']) {
			const value = site?.getAttribute(attribute);
			if (value != null) node.setAttribute(attribute, value);
		}
		document.body.appendChild(node);
		return {
			destroy() {
				node.parentNode?.removeChild(node);
			}
		};
	}
</script>

<!-- Слой под шапкой перекрывает страницу сразу и прокручивает все варианты меню. -->
<div
	id="p1-mobile-menu"
	class:atelier-menu={version === 'v5'}
	data-p1-theme="light"
	data-ds-contrast-root
	class="p1-overlay fixed inset-x-0 bottom-0 z-[149] overflow-y-auto overscroll-contain [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
	class:hidden={!uiStore.menuOpen}
	style="top: var(--p1-sheet-top, 3.5rem);"
	use:portal
>
	{#if version === 'v4' || version === 'v5'}
		<MobileMenuV4
			{data}
			atelier={version === 'v5'}
			{informationLinks}
			{links}
			{visibleCatalogItems}
			{visibleServiceItems}
			{disabledRubrics}
			{disabledServices}
			{cities}
			{sitePhone}
			{email}
			{contactsLink}
			{isEditable}
			{onToggleRubric}
			{onToggleService}
		/>
	{:else if version === 'v3'}
		<MobileMenuV3
			{links}
			{visibleCatalogItems}
			{visibleServiceItems}
			{disabledRubrics}
			{disabledServices}
			{cities}
			{sitePhone}
			{email}
			{informationLinks}
			{isEditable}
			{onToggleRubric}
			{onToggleService}
		/>
	{:else if version === 'v2'}
		<MobileMenuV2
			{links}
			{visibleCatalogItems}
			{visibleServiceItems}
			{disabledRubrics}
			{disabledServices}
			{cities}
			{sitePhone}
			{email}
			{contactsLink}
			{isEditable}
			{onToggleRubric}
			{onToggleService}
		/>
	{:else}
		<MobileMenuV1
			{links}
			{visibleCatalogItems}
			{visibleServiceItems}
			{disabledRubrics}
			{disabledServices}
			{cities}
			{sitePhone}
			{email}
			{contactsLink}
			{informationLinks}
			{isEditable}
			{onToggleRubric}
			{onToggleService}
		/>
	{/if}
</div>
