<script lang="ts">
	import { CONTENT_DEVICE, DeviceContent, type Device, type DevicePicker } from '$lib/utils/device-content';
	import { editStore } from '$lib/stores/edit.svelte';
	import { notifyError } from '$lib/utils/notify-error';
	import ContentBoundary from '$lib/components/ContentBoundary.svelte';
	import { provideImageEditing } from '$lib/utils/image-editing.svelte';
	import { auth } from '$lib/stores/auth';
	import { provideMobileHeaderActions } from '$lib/utils/mobile-header-actions.svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { browser } from '$app/environment';
	import { usePromotionClock } from '$lib/promotions/clock.svelte';
	import { promotionDeadline, promotionIsActive } from '$lib/promotions/time';
	import { page } from '$app/state';
	import {
		saveLayoutData,
		COMPONENT_ARTICLES_CONTEXT,
		type ComponentArticle,
		type ComponentArticleLookup,
		type EditContext,
		type PageSeoData
	} from '$lib/utils/page-edit';
	import { setContext, tick, type Snippet } from 'svelte';
	import {
		PAGE_COMPONENT_DATA_CONTEXT,
		type PageComponentDataLookup
	} from '$lib/utils/page-component-data';
	import {
		COMPONENT_ORDER_CONTEXT,
		movePageComponent,
		type ComponentOrderController,
		type MoveDirection
	} from '$lib/utils/component-order';
	import EditModal from '$lib/components/EditModal.svelte';
	import LayoutImageSettings from '$lib/components/LayoutImageSettings.svelte';
	import PageSeoSettings from '$lib/components/PageSeoSettings.svelte';
	import CrmButton from '$lib/components/CrmButton.svelte';
	import YandexDirectGoalsButton from '$lib/components/YandexDirectGoalsButton.svelte';
	import SiteSettingsButton from '$lib/components/SiteSettingsButton.svelte';
	import LeadCatcher from '$lib/components/LeadCatcher.svelte';
	import { leadCatcherPolicy, supportsLeadCatcher } from '$lib/utils/lead-catcher';
	import { isLightBlock } from '$lib/utils/block-theme';
	import SiteAnalytics from '$lib/components/SiteAnalytics.svelte';
	import EditableComponent from '$lib/components/EditableComponent.svelte';
	import {
		createEditableVisibility,
		EDITABLE_VISIBILITY_CONTEXT
	} from '$lib/utils/editable-visibility.svelte';
	import { hasSiteAppearance } from '$lib/site-settings/appearance';
	import SiteAppearance from '$lib/components/SiteAppearance.svelte';
	import { readDesignSystem } from '$lib/design-systems/registry';
	import { catalogRubricFromSlug } from '$lib/utils/catalog-rubric';
	import type { ComponentMap, TemplateLayout } from '$lib/components/templates/types';
	import PageDraftToolbar from '$lib/growth/PageDraftToolbar.svelte';
	import { draftSession } from '$lib/growth/drafts';
	import NavigationBody from './NavigationBody.svelte';
	import CatalogHeroRegion from './CatalogHeroRegion.svelte';
	import ScrollChrome from './ScrollChrome.svelte';

	interface PageComponent {
		id?: string | null;
		type: string;
		catalog?: ComponentArticle | null;
		data: Record<string, unknown>;
	}

	/**
	 * Рендер страницы по готовым layout'у и карте блоков.
	 *
	 * Сам ничего не импортирует из шаблонов — что рендерить, решает вызывающая
	 * сторона. Благодаря этому маршрут отдельной страницы (src/routes/guarantees
	 * и т.п.) тянет в свой чанк только свои блоки, а не реестр всех страниц всех
	 * шаблонов. Для страниц без своего маршрута ту же работу делает
	 * ComponentResolver — он резолвит шаблон по templateId и зовёт этот компонент.
	 */
	let {
		layout,
		componentMap,
		templateId = null,
		slug = null,
		components = [],
		headerData = null,
		footerData = null,
		seo = null,
		editContext: sourceContext = null,
		ownerId = null,
		children
	}: {
		layout: TemplateLayout;
		componentMap: ComponentMap;
		templateId?: number | null;
		slug: string | null;
		components: PageComponent[];
		headerData: Record<string, unknown> | null;
		footerData: Record<string, unknown> | null;
		/** Совместимость с прежним renderPage; информационная полоса не читает акции. */
		actionCards?: unknown;
		seo: PageSeoData | null;
		editContext: EditContext | null;
		/** id владельца лицензии этого сайта — из renderPage. */
		ownerId?: string | null;
		/** Тело самостоятельного маршрута со своей серверной загрузкой. */
		children?: Snippet;
	} = $props();

	// Метаданные из renderPage доступны синхронно и не попадают в bind:data.
	// Getter читает актуальный prop и при навигации, и после invalidateAll.
	setContext<ComponentArticleLookup>(
		COMPONENT_ARTICLES_CONTEXT,
		(type) => components.find((component) => component.type === type)?.catalog ?? null
	);

	const mobile = new MediaQuery('(max-width: 767px)');
	let mobileEditing = $state(false);
	const tablet = new MediaQuery('(min-width: 768px) and (max-width: 1023px)');
	const viewport: Device = $derived(mobile.current ? 'phone' : tablet.current ? 'tablet' : 'desktop');

	// Инициализируем auth в браузере
	$effect(() => {
		if (browser) {
			auth.init();
		}
	});

	// Вход/выход НЕ вызывают invalidateAll(). Серверная загрузка (loadRenderPage)
	// ходит в leget-api без токена — она отдаёт один и тот же ответ гостю и
	// владельцу, поэтому рефетч после входа не приносил ни одного нового байта.
	// Стоил он при этом полного круга до API и второго прохода рендера всех
	// блоков (`components` приезжали новыми объектами) ровно в тот момент, когда
	// поток и так занят разворачиванием интерфейса редактирования, — это и была
	// «заметная задержка» после входа. Режим редактирования включается чисто
	// клиентски, по флагу ниже.
	//
	// Владение сайтом тоже проверяется здесь, на клиенте, и по той же причине:
	// ответ renderPage одинаков для всех и кэшируется в API одним куском, так что
	// «владелец ли ты» сервер сказать не может — он присылает ownerId, а сверять
	// его с сессией некому, кроме браузера. Раньше сверки не было вовсе, и любой
	// зарегистрированный пользователь платформы, войдя через футер на ЧУЖОМ сайте,
	// видел там интерфейс редактора; сохранения при этом падали с AUTHORIZATION —
	// владение проверяет UpsertPageComponent и соседние мутации. Здесь снимается
	// именно этот косметический слой, серверная проверка остаётся источником истины.
	//
	// Незнакомый id (гость, чужой аккаунт, отсутствующий ownerId в ответе старого
	// API) выключает редактор — правило закрытое по умолчанию.
	const isOwner = $derived(
		Boolean(ownerId) && $auth.userId !== null && String($auth.userId) === String(ownerId)
	);

	const draftMode = $derived(page.url.searchParams.has('draft'));
	const sharedPreview = $derived(page.url.searchParams.get('preview') === '1');
	const canEdit = $derived(
		browser &&
			$auth.isAuthenticated &&
			isOwner &&
			!sharedPreview &&
			(!draftMode ||
				($draftSession?.licenseId === sourceContext?.licenseId &&
					$draftSession?.draft.slug === sourceContext?.slug)) &&
			(sourceContext !== null || slug !== null) // Allow editing if we have a slug as fallback
	);

	const headerActions = provideMobileHeaderActions();
	const isEditable = $derived(canEdit && (!mobile.current || mobileEditing));

	let layoutTarget = $derived(viewport);
	const layoutDevice = $derived(isEditable ? layoutTarget : viewport);
	const headerContent = $derived(new DeviceContent($state.snapshot(headerData ?? {})));
	const footerContent = $derived(new DeviceContent($state.snapshot(footerData ?? {})));
	const blocks = $derived.by(() => {
		const promo2Home = Number(templateId ?? sourceContext?.templateId) === 2 && slug === '/';
		return new Map((components ?? []).map(({ type, data }) => [
			type, new DeviceContent($state.snapshot(data ?? {}), promo2Home && type === 'Hero')
		]));
	});
	setContext<DevicePicker>(CONTENT_DEVICE, {
		get current() { return layoutDevice; },
		select(target) { layoutTarget = target; }
	});
	const editContext: EditContext | null = $derived(sourceContext && {
		...sourceContext,
		device: {
			target: layoutDevice,
			text: () => editStore.isSaving && editStore.activeField?.kind !== 'image',
			content: (type, layout) => layout
				? type === 'Header' ? headerContent : footerContent
				: blocks.get(type)
		}
	});

	// Layout bindings and page blocks use the same device as their save callbacks.
	let headerDataState = $derived(headerContent.read(layoutDevice));
	let footerDataState = $derived(footerContent.read(layoutDevice));

	// Banner и Header — соседние layout-компоненты одного headerData blob.
	// Один общий менеджер сериализует их переключения и не даёт двум запросам
	// видимости перезаписать друг друга при быстрых кликах в разных секциях.
	const layoutVisibility = createEditableVisibility({
		getComponentType: () => 'Header',
		getData: () => headerDataState,
		setData: (next) => (headerDataState = next),
		getEditContext: () => editContext,
		save: (context, _componentType, next) => saveLayoutData(context, 'Header', next)
	});
	setContext(EDITABLE_VISIBILITY_CONTEXT, layoutVisibility);
	provideImageEditing({
		getData: () => headerDataState,
		setData: (next) => (headerDataState = next),
		getContext: () => editContext,
		isEditable: () => isEditable,
		getType: () => 'Header',
		save: async (context, _type, next) => {
			await saveLayoutData(context, 'Header', next);
		}
	});

	// Зеркало списка блоков — по той же причине, что и headerDataState.
	// `components` приходит пропсом из серверной загрузки: это обычные объекты, а не
	// $state-прокси. Запись `data = updated` внутри блока уходит по цепочке bind: в
	// `element.data`, но у обычного объекта нет сигнала — ни один $derived, читающий
	// `data`, не пересчитывался, и изменение проявлялось только после invalidateAll
	// или навигации. Из-за этого «зависал» переключатель темы у HeroMain (единственная
	// функция, которой нужен именно write-back в data: текст рисуется из editStore,
	// а версия — из локального selectedVersion). Через $state-зеркало запись видна сразу.
	// Как и у headerDataState, начальное значение берём из пропса ПРИ ИНИЦИАЛИЗАЦИИ:
	// с пустым зеркалом на сервере (эффекты там не выполняются) pageComponents был пуст,
	// и ни один page-блок не попадал в SSR-разметку — у всех страниц всех шаблонов было
	// пустое тело для поисковиков.
	//
	// Зеркало пересоздаётся через $derived СИНХРОННО со сменой `components`, а не в
	// $effect: эффект выполняется уже после отрисовки. При клиентской навигации
	// между страницами одного маршрута [...slug] `componentMap` новой страницы
	// приходил сразу, а блоки — ещё прежние; ключ #each — `element.type`, поэтому
	// новый компонент (напр. Hero «Шкафов») на один кадр получал data одноимённого
	// блока предыдущей страницы и мигал чужой картинкой. Класс с $state-полем
	// сохраняет глубокую реактивность для write-back через bind:data и перестановок.
	class ComponentsMirror {
		items = $state<PageComponent[]>([]);
		constructor(items: PageComponent[]) {
			// Returning to visitor mode discards local device previews.
			void isEditable;
			this.items = items.map((element) => ({
				...element,
				data: blocks.get(element.type)!.read(viewport)
			}));
		}
	}
	const componentsMirror = $derived(new ComponentsMirror(components ?? []));
	setContext<PageComponentDataLookup>(
		PAGE_COMPONENT_DATA_CONTEXT,
		(type) => componentsMirror.items.find((component) => component.type === type)?.data ?? null
	);
	$effect(() => {
		void components;
		orderError = null;
	});

	// Ключ блока включает страницу. Один и тот же компонент обслуживает целое семейство
	// страниц (`/mebel/{category}`, `/dveri/{brand}`, общие Benefits/CTA раздела…), и с
	// ключом по одному `type` экземпляр переживал переход: локальный $state, собранный
	// из data при инициализации (selectedVersion, слайд, раскрытые пункты), оставался
	// от прошлой страницы, а переиспользованный <img> по спецификации HTML показывает
	// старую картинку, пока не загрузится новая, — та же вспышка чужого изображения.
	// Новый экземпляр на каждую страницу снимает весь класс таких ошибок разом, не
	// требуя от каждого из сотен блоков синхронизировать своё состояние вручную.
	// Сайдбары каталога исключены намеренно: их идентичность — рубрика, а не страница.
	function blockKey(element: PageComponent): string {
		return `${slug ?? ''}\u0000${element.type}`;
	}

	function isPromotionBlock(type: string): boolean {
		return (slug === '/actions' && (type === 'ActionsBanner' || type === 'ActionsTimer')) ||
			(slug === '/' && type === 'PromoOffer');
	}

	const promotionNow = usePromotionClock(() => componentsMirror.items
		.filter(({ type }) => isPromotionBlock(type))
		.map(({ type, data }) => promotionDeadline(data, type === 'ActionsTimer')));

	function promotionBlockVisible(element: PageComponent): boolean {
		if (!isPromotionBlock(element.type)) return true;
		if (Number(templateId) === 1 && element.type === 'ActionsBanner' && !element.data.imageUrl) return false;
		return promotionIsActive(element.data, promotionNow(), element.type === 'ActionsTimer');
	}

	// Компоненты со своей панелью: PageRenderer не добавляет им вторую.
	// Реестр сверяется с Svelte-разметкой всех шаблонов через check:component-controls.
	const promo1ComponentsWithSwitcher = new Set([
		'HeroMain',
		'MebelProcess',
		'MebelBenefits',
		'ActionsCTA',
		'Message',
		'Mission',
		'PromoOffer',
		'Equipment',
		'Stage',
		'Incentives',
		'Brands',
		'HomeFAQ',
		'UniversityJournal',
		'UniversityProgram',
		'UniversityApproach',
		'UniversityHero',
		'ContactCTA',
		'ContactAddress',
		'ContactsHero',
		'ConsultationHero',
		'DesignProjectHero',
		'MeasurementHero',
		'FurnitureProjectHero',
		'AssemblyHero',
		'Direction',
		'PartnerOffers',
		'ProjectsFeed',
		'Text'
	]);
	// У сайдбара контрол одноверсионных настроек находится в его собственной шапке:
	// внешний overlay здесь дал бы кнопку вне fixed-карточки.
	const catalogSidebarTypes = new Set([
		'MebelSidebar',
		'ByttehnikaSidebar',
		'DveriSidebar',
		'OknaSidebar',
		'StoleshnicaSidebar',
		'SantehnikaSidebar',
		'OsveshchenieSidebar',
		'FurnituraSidebar',
		'PliitkaSidebar'
	]);
	const catalogHeroTypes = new Set([
		'MebelHero',
		'MebelCategoryHero',
		'StoleshnicaHero',
		'StoleshnicaBrandHero',
		'ByttehnikaHero',
		'ByttehnikaBrandHero',
		'SantehnikaHero',
		'SantehnikaBrandHero',
		'OsveshchenieHero',
		'OsveshchenieBrandHero',
		'DveriHero',
		'DveriBrandHero',
		'OknaHero',
		'OknaBrandHero',
		'FurnituraHero',
		'FurnituraShopHero',
		'PliitkaHero'
	]);
	const promo1ComponentsWithEmbeddedSingleVersionSettings = new Set([
		'MebelProjectModel',
		'MebelSidebar',
		'ByttehnikaSidebar',
		'DveriSidebar',
		'OknaSidebar',
		'StoleshnicaSidebar',
		'SantehnikaSidebar',
		'OsveshchenieSidebar',
		'FurnituraSidebar',
		'PliitkaSidebar',
		'ProjectsHero',
		'VacancyList',
		'VacancyForm'
	]);

	const promo1StoleshnicaComponentsWithSwitcher = new Set([
		'StoleshnicaMaterials',
		'StoleshnicaBenefits',
		'StoleshnicaBrands',
		'StoleshnicaServices'
	]);

	const promo2ActionsComponentsWithSwitcher = new Set(['Hero']);
	const promo2HomeComponentsWithSwitcher = new Set(['Hero', 'Styles', 'Advantages']);
	const promo2FacadesComponentsWithSwitcher = new Set(['FacadesCatalog']);
	const promo2EquipmentComponentsWithSwitcher = new Set([
		'EquipmentHero',
		'EquipmentAppliances',
		'EquipmentWorktops',
		'EquipmentPlumbing',
		'EquipmentLighting',
		'EquipmentStorage',
		'EquipmentCTA'
	]);

	function componentHasOwnSwitcher(type: string): boolean {
		return (
			(Number(editContext?.templateId) === 1 &&
				(promo1ComponentsWithSwitcher.has(type) ||
					(slug === '/stoleshnica' && promo1StoleshnicaComponentsWithSwitcher.has(type)))) ||
			(Number(editContext?.templateId) === 2 &&
				(slug === '/' || slug === null || slug === 'home') &&
				promo2HomeComponentsWithSwitcher.has(type)) ||
			(Number(editContext?.templateId) === 2 &&
				slug === '/actions' &&
				promo2ActionsComponentsWithSwitcher.has(type)) ||
			(Number(editContext?.templateId) === 2 &&
				slug === '/facades' &&
				promo2FacadesComponentsWithSwitcher.has(type)) ||
			(Number(editContext?.templateId) === 2 &&
				slug === '/equipment' &&
				promo2EquipmentComponentsWithSwitcher.has(type))
		);
	}

	function componentHasEmbeddedSingleVersionSettings(type: string): boolean {
		return (
			Number(editContext?.templateId) === 1 &&
			promo1ComponentsWithEmbeddedSingleVersionSettings.has(type)
		);
	}

	function singleVersionKey(type: string): string {
		return `${type.charAt(0).toLowerCase() + type.slice(1)}Version`;
	}

	function isSingleVersionDisabled(element: PageComponent): boolean {
		return (
			!componentHasOwnSwitcher(element.type) &&
			element.data?.[singleVersionKey(element.type)] === 'disabled'
		);
	}

	const PROMO1_THEME_DEFAULTS: Record<string, 'light' | 'dark'> = {
		'/mebel/{category}/{project}:MebelProjectModel': 'light',
		'/:HomeFAQ': 'light',
		'/actions:Hero': 'dark',
		'/actions:ActionsCards': 'light',
		'/actions:ActionsCardsExtra': 'light',
		'/actions:ActionsBanner': 'light',
		'/about:Hero': 'dark',
		'/about:Text': 'light',
		'/about:Statistics': 'light',
		'/about:Mission': 'light',
		'/about:Values': 'light',
		'/about:WhyUs': 'dark',
		'/about:AboutCTA': 'light',
		'/contacts:ContactChannels': 'light',
		'/contacts:ContactAddress': 'light',
		'/contacts:ContactMessengers': 'light',
		'/partnership:PartnershipHero': 'dark',
		'/partnership:WhoWeInvite': 'light',
		'/partnership:ForManufacturers': 'dark',
		'/partnership:Benefits': 'light',
		'/university:UniversityHero': 'light',
		'/university:UniversityJournal': 'light',
		'/university:UniversityApproach': 'light',
		'/partnership:HowToStart': 'light',
		'/partnership:PartnershipCTA': 'dark'
	};

	const TEMPLATE_THEME_DEFAULTS: Partial<Record<number, Record<string, 'light' | 'dark'>>> = {
		0: { '/about:Hero': 'dark' },
		1: PROMO1_THEME_DEFAULTS,
		2: {
			'/actions:ActionsCards': 'light',
			'/actions:ActionsBanner': 'dark',
			'/about:Hero': 'light',
			'/about:Mission': 'light',
			'/about:AboutCTA': 'dark'
		},
		3: {
			'/about:Hero': 'dark',
			'/about:Mission': 'dark',
			'/about:Values': 'dark'
		}
	};

	function singleVersionThemeDefault(type: string): 'light' | 'dark' | null {
		if (slug === '/privacy' && type === 'PrivacyPolicy') return 'light';
		const id = Number(templateId ?? editContext?.templateId ?? 0);
		return TEMPLATE_THEME_DEFAULTS[id]?.[`${slug}:${type}`] ?? null;
	}

	const siteTemplateId = $derived(templateId ?? editContext?.templateId);
	const catalogRubric = $derived(catalogRubricFromSlug(editContext?.templateId, slug));

	const PromoStrip = $derived(layout.PromoStrip ?? null);
	const Banner = $derived(layout.Banner ?? null);
	const Header = $derived(layout.Header ?? null);
	const Footer = $derived(layout.Footer ?? null);
	const designSystem = $derived(readDesignSystem(headerDataState));
	// При клиентской навигации серверный тег <html> не перерисовывается.
	$effect(() => {
		document.documentElement.dataset.ds = designSystem;
		if (Number(siteTemplateId) === 2) document.documentElement.dataset.tpl = '2';
		else delete document.documentElement.dataset.tpl;
	});

	// Footer (Promo-1) — теперь page-компонент на глобальной странице '__global__':
	// ищем его среди компонентов. Если есть — рендерим из него (с настоящим id/`_componentId`),
	// иначе fallback на старый footerData (для шаблонов без компонентного футера).
	const footerComponent = $derived(componentsMirror.items.find((c) => c.type === 'Footer') ?? null);
	// Апсёрт футера всегда идёт на глобальную страницу, независимо от текущей.
	const footerEditContext = $derived(
		editContext ? { ...editContext, pageId: 'slug:__global__', slug: '__global__' } : null
	);
	// Компоненты текущей страницы без футера — он рендерится отдельно (внизу).
	const pageComponents = $derived(componentsMirror.items.filter((c) => c.type !== 'Footer'));
	const catalogSidebars = $derived(pageComponents.filter((c) => catalogSidebarTypes.has(c.type)));
	const contentComponents = $derived(
		pageComponents.filter((c) => !catalogSidebarTypes.has(c.type))
	);
	// Keep editor-reordered blocks in place and project galleries in the body.
	const catalogHeroes = $derived.by(() => {
		const firstBodyIndex = contentComponents.findIndex((c) => !catalogHeroTypes.has(c.type));
		return firstBodyIndex < 0 ? contentComponents : contentComponents.slice(0, firstBodyIndex);
	});
	const bodyComponents = $derived(contentComponents.slice(catalogHeroes.length));
	const hasCatalogHero = $derived(
		catalogHeroes.some((c) => componentMap[c.type] && (isEditable || !isSingleVersionDisabled(c)))
	);
	const hasCatalogSidebar = $derived(
		catalogSidebars.some((c) => componentMap[c.type] && (isEditable || !isSingleVersionDisabled(c)))
	);
	let orderBusy = $state(false);
	let orderError = $state<{ type: string; message: string } | null>(null);
	const blockElements = new Map<string, HTMLElement>();

	function trackBlock(node: HTMLElement, type: string) {
		blockElements.set(type, node);
		return {
			destroy: () => {
				blockElements.delete(type);
			}
		};
	}

	async function moveBlock(type: string, direction: MoveDirection) {
		if (!isEditable || !editContext || orderBusy) return;
		const index = pageComponents.findIndex((component) => component.type === type);
		const target = index + (direction === 'up' ? -1 : 1);
		if (index < 0 || target < 0 || target >= pageComponents.length) return;
		const source = components;
		const context = editContext;
		const previousOrder = componentsMirror.items.map((component) => component.type);
		const next = [...componentsMirror.items];
		const from = next.findIndex((component) => component.type === type);
		const to = next.findIndex((component) => component.type === pageComponents[target].type);
		[next[from], next[to]] = [next[to], next[from]];
		orderBusy = true;
		orderError = null;
		componentsMirror.items = next;

		// Reorder references only, so simultaneous content edits survive a rollback.
		function applyOrder(types: string[]) {
			const positions = new Map(types.map((value, index) => [value, index]));
			componentsMirror.items = [...componentsMirror.items].sort(
				(a, b) => (positions.get(a.type) ?? types.length) - (positions.get(b.type) ?? types.length)
			);
		}
		try {
			await tick();
			if (components === source) blockElements.get(type)?.scrollIntoView({ block: 'nearest' });
			const saved = await movePageComponent(context, type, direction);
			if (components === source) applyOrder(saved);
		} catch (error) {
			if (components === source) {
				applyOrder(previousOrder);
				orderError = {
					type,
					message:
						notifyError(error, 'Не удалось сохранить порядок блоков. Повторите попытку.')
				};
				await tick();
				blockElements.get(type)?.scrollIntoView({ block: 'nearest' });
			}
		} finally {
			orderBusy = false;
		}
	}

	setContext<ComponentOrderController>(COMPONENT_ORDER_CONTEXT, {
		position(type, context) {
			if (
				!isEditable ||
				!context ||
				context.pageId !== editContext?.pageId ||
				context.licenseId !== editContext.licenseId
			)
				return null;
			const index = pageComponents.findIndex((component) => component.type === type);
			return index < 0 ? null : { index, count: pageComponents.length };
		},
		get busy() {
			return orderBusy;
		},
		move: moveBlock
	});
</script>

{#snippet pageBlock(element: PageComponent)}
	{@const Component = componentMap[element.type] ?? null}
	{@const singleThemeDefault = singleVersionThemeDefault(element.type)}
	{#if Component && (isEditable || (!isSingleVersionDisabled(element) && promotionBlockVisible(element)))}
		<div
			use:trackBlock={element.type}
			data-field-toolbar-scope
			class="group/component relative {isSingleVersionDisabled(element)
				? 'opacity-40 grayscale'
				: ''}"
		>
			<!-- sitePhone — мост из layout-данных, как bridge-поля у футера ниже: блокам
		     с кнопкой «Позвонить» нужен тот же номер, что в баннере хэдера. Отдельным
		     пропсом, а НЕ подмешиванием в element.data: saveComponentData пишет blob
		     целиком, и подмешанный номер осел бы копией в данных блока при первой же
		     правке любого поля — после смены номера в баннере копии разошлись бы. -->
			{#key isEditable ? 'edit-' + viewport : blocks.get(element.type)?.hasOverrides ? viewport : 'public'}
			<ContentBoundary message="Не удалось показать блок страницы.">
			<EditableComponent
				component={Component}
				{viewport}
				componentType={element.type}
				promoMotion={Number(editContext?.templateId) === 1}
				showSettings={!componentHasOwnSwitcher(element.type) &&
					!componentHasEmbeddedSingleVersionSettings(element.type)}
				settingsThemeDefault={singleThemeDefault}
				bind:data={element.data}
				{editContext}
				{isEditable}
				componentId={String(element.data?._componentId ?? element.id ?? '') || null}
				sitePhone={typeof headerDataState.phone === 'string'
					? headerDataState.phone
					: headerDataState.phone === null
						? ''
						: null}
			/>
			</ContentBoundary>
			{/key}
		</div>
	{/if}
{/snippet}

<SiteAppearance
	value={headerDataState.siteAppearance}
	{designSystem}
	templateId={siteTemplateId}
/>

<div
	class="contents"
	data-site-template={siteTemplateId ?? undefined}
	data-ds-contrast-root
	data-site-appearance={hasSiteAppearance(headerDataState.siteAppearance) ? '' : undefined}
>
	{#if !draftMode}<SiteAnalytics data={headerDataState} enabled={!canEdit} />{/if}

	{#if supportsLeadCatcher(siteTemplateId) && headerDataState.leadCatcherEnabled === true && !canEdit && !draftMode && !sharedPreview}
		<LeadCatcher
			enabled
			formId={`promo${siteTemplateId}-lead-catcher`}
			policyHref={leadCatcherPolicy(headerDataState.leadCatcherPolicyHref) || '/privacy'}
			isLight={siteTemplateId !== 1 || isLightBlock(headerDataState, 'dark', 'bannerTheme')}
		/>
	{/if}

	{#if mobile.current && canEdit}
		<div class="flex items-center justify-between gap-3 border-b border-ink-200 bg-surface-raised px-4 font-sans text-sm text-ink-950">
			<span>{mobileEditing ? 'Редактирование' : 'Просмотр сайта'}</span>
			<button
				type="button"
				class="min-h-11 font-semibold underline underline-offset-4"
				data-goal-ignore="Смена режима мобильного редактора владельцем"
				onclick={() => (mobileEditing = !mobileEditing)}
			>{mobileEditing ? 'Посмотреть сайт' : 'Редактировать'}</button>
		</div>
	{/if}

	{#if browser && isOwner && editContext && !sharedPreview}
		{#key `${editContext.licenseId}:${editContext.slug}`}
			<PageDraftToolbar context={editContext} />
		{/key}
	{/if}

	{#if mobile.current && isEditable && headerActions.size}
		<div role="group" aria-label="Настройки шапки" class="flex flex-wrap gap-2 bg-surface-raised px-2 py-1 font-sans">
			{#each headerActions as [label, open] (label)}
				<button type="button" class="min-h-11 rounded-xl bg-ink-950 px-3 text-sm text-on-dark"
					data-goal-ignore="Открытие настроек шапки владельцем" onclick={open}>{label}</button>
			{/each}
		</div>
	{/if}

	{#key isEditable ? 'editor' : headerContent.hasOverrides ? viewport : 'public'}
	<ScrollChrome enabled={Boolean(Header && (PromoStrip || Banner))}>
		{#snippet above()}
			{#if PromoStrip}
				<!-- Информационная полоса — над баннером. bind по той же причине, что у баннера:
			     версия и тема полосы лежат в том же headerData. -->
				<PromoStrip bind:data={headerDataState} {editContext} {isEditable} />
			{/if}

			{#if Banner}
				<!-- bind нужен не только редактору баннера: после сохранения телефона тот же
			     реактивный headerDataState сразу обновляет CTA и футер без перезагрузки. -->
				<Banner bind:data={headerDataState} {editContext} {isEditable} />
			{/if}
		{/snippet}
		{#if Header}
			<!-- У Promo-1 sticky принадлежит общей обёртке вместе с верхними полосами. -->
			{#if mobile.current && canEdit && Number(siteTemplateId) === 3}
				<div class="mobile-promo3-header" class:preview={!isEditable}>
					<Header bind:data={headerDataState} {editContext} {isEditable} />
					{#if isEditable}
						<LayoutImageSettings bind:data={headerDataState} {editContext} {isEditable}
							slots={[{ path: ['logoUrl'], label: 'Логотип' }]} />
					{/if}
				</div>
			{:else if isEditable && editContext && ![1, 2].includes(Number(editContext.templateId))}
				<div class="relative">
					<Header bind:data={headerDataState} {editContext} {isEditable} />
					<LayoutImageSettings
						bind:data={headerDataState}
						{editContext}
						{isEditable}
						slots={Number(editContext.templateId) === 0
							? [{ path: ['logo'], label: 'Логотип' }]
							: [{ path: ['logoUrl'], label: 'Логотип' }]}
					/>
				</div>
			{:else}
				<Header bind:data={headerDataState} {editContext} {isEditable} />
			{/if}
		{/if}
	</ScrollChrome>
	{/key}

	<!-- Акцент рубрики ограничен телом страницы: layout-хром выше и Footer ниже
	     остаются в общей палитре сайта. `contents` не добавляет геометрию. -->
	<div class="contents" data-catalog-rubric={catalogRubric}>
		<!-- Sidebar identity belongs to the rubric, not the currently loading page. -->
		{#each catalogSidebars as element (element.type)}
			{@render pageBlock(element)}
		{/each}
		{#if hasCatalogHero}
			<CatalogHeroRegion>
				{#each catalogHeroes as element (blockKey(element))}
					{@render pageBlock(element)}
				{/each}
			</CatalogHeroRegion>
		{/if}
		<NavigationBody
			catalog={hasCatalogSidebar}
			intro={!hasCatalogHero}
			smoothNavigation={Number(templateId ?? editContext?.templateId) === 2}
		>
			{@render children?.()}
			{#each bodyComponents as element (blockKey(element))}
				{@render pageBlock(element)}
			{/each}
		</NavigationBody>
	</div>

	{#if isEditable && orderError}
		<div
			role="alert"
			class="fixed right-4 bottom-4 left-4 z-[110] flex items-start gap-3 rounded-xl border border-on-dark/20 bg-ink-950 p-4 text-sm text-on-dark shadow-lg sm:left-auto sm:max-w-sm"
		>
			<p class="min-w-0 flex-1">{orderError.message}</p>
			<button
				type="button"
				class="-mt-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-on-dark/70 transition-colors hover:bg-on-dark/10 hover:text-on-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-500"
				aria-label="Закрыть уведомление"
				title="Закрыть"
				onclick={() => (orderError = null)}
			>
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="m6 6 12 12M18 6 6 18" />
				</svg>
			</button>
		</div>
	{/if}

	{#key isEditable ? 'editor' : footerContent.hasOverrides || blocks.get('Footer')?.hasOverrides ? viewport : 'public'}
	{#if Footer}
		{#snippet pageSettings(triggerClass: string)}
			{#if !sharedPreview}<CrmButton {triggerClass} />{/if}
			<PageSeoSettings {seo} {editContext} {isEditable} {triggerClass} />
			<YandexDirectGoalsButton {isEditable} {triggerClass} />
			<SiteSettingsButton {isEditable} {triggerClass} licenseId={editContext?.licenseId ?? null} />
		{/snippet}
		<div class="relative" data-field-toolbar-scope>
			{#if Number(editContext?.templateId) === 2}
				<Footer bind:data={footerDataState} {editContext} {isEditable} {pageSettings} />
			{:else}
				<Footer
					sitePhone={typeof headerDataState.phone === 'string'
						? headerDataState.phone
						: headerDataState.phone === null
							? ''
							: null}
					data={footerComponent
						? {
								// Компонентный футер: bridge-поля хэдера последними → живой хэдер перекрывает
								// возможные устаревшие копии из сохранённых данных компонента.
								...footerComponent.data,
								logoUrl: headerDataState.logoUrl,
								disabledRubrics: headerDataState.disabledRubrics,
								disabledServices: headerDataState.disabledServices
							}
						: {
								logoUrl: headerDataState.logoUrl,
								disabledRubrics: headerDataState.disabledRubrics,
								disabledServices: headerDataState.disabledServices,
								...footerDataState
							}}
					editContext={footerComponent ? footerEditContext : editContext}
					{isEditable}
					{pageSettings}
				/>
			{/if}
		</div>
	{/if}

	{/key}

	{#if isEditable}
		<EditModal />
	{/if}
	{#if browser && isOwner && editContext && !sharedPreview}
		<div aria-hidden="true" style="height: var(--leget-publication-space, 0px)"></div>
	{/if}
</div>

<style>
	.mobile-promo3-header { position: sticky; top: 0; z-index: 50; }
	.mobile-promo3-header.preview { height: 0; }
	.mobile-promo3-header :global(header) { position: relative; }
	.mobile-promo3-header:not(.preview) :global(header) { background: var(--color-surface-900); }
</style>
