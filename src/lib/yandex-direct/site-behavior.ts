import { catalogTransitions, promo1Interest } from './promo1-interest';
import buttons from './button-goals.json';

export const zovDomain = 'mebelzov.com';
export const zovTemplate = 'Promo-2';
export const scrollPercent = 40;

export function isZovDomain(domain: string) {
	return (
		domain
			.toLowerCase()
			.replace(/^www\./, '')
			.replace(/\.$/, '') === zovDomain
	);
}

export const zovScenarios = [
	{
		path: '/',
		page: 'Главная',
		articles: ['2.1.1.1', '2.1.5.1'],
		name: 'ЗОВ — интерес к мебели',
		id: 'promo_2_zov_furniture',
		buttons: [
			'promo_2_pages_home_cta_open',
			'promo_2_pages_home_hero_showroom_open',
			'promo_2_pages_home_hero_open'
		],
		action: 'Открытие формы консультации, вызова дизайнера или записи в салон'
	},
	{
		path: '/kitchens',
		page: 'Кухни',
		articles: ['2.9.1.1', '2.9.5.1'],
		name: 'ЗОВ — интерес к кухне',
		id: 'promo_2_zov_kitchens',
		buttons: ['promo_2_pages_kitchens_hero_open', 'promo_2_pages_kitchens_kitchenscta_open'],
		action: 'Открытие формы заказа проекта кухни или записи в салон'
	},
	{
		path: '/wardrobes',
		page: 'Шкафы и гардеробные',
		articles: ['2.10.1.1', '2.10.5.1'],
		name: 'ЗОВ — интерес к шкафам и гардеробным',
		id: 'promo_2_zov_wardrobes',
		buttons: ['promo_2_pages_wardrobes_hero_open', 'promo_2_pages_wardrobes_wardrobescta_open'],
		action: 'Открытие формы заказа проекта шкафа или записи в салон'
	}
];

const gallerySection = '[data-zov-gallery]';
const galleryRail = '[data-zov-gallery-rail]';
const galleryControls = '[data-zov-gallery-controls]';

export const zovGalleryScenarios = [
	{
		path: '/kitchens',
		page: 'Кухни',
		article: '2.9.2.1',
		name: 'ЗОВ — просмотр галереи кухонь',
		id: 'promo_2_zov_kitchens_gallery'
	},
	{
		path: '/wardrobes',
		page: 'Шкафы и гардеробные',
		article: '2.10.2.1',
		name: 'ЗОВ — просмотр галереи шкафов и гардеробных',
		id: 'promo_2_zov_wardrobes_gallery'
	}
];

type BehaviorPage = { path: string; page: string; articles: string[] };
type CtaPage = BehaviorPage & { buttons: string[] };
export type CtaScenario = { id: string; name: string; pages: CtaPage[]; action: string };
export type GalleryScenario = {
	id: string;
	name: string;
	pages: BehaviorPage[];
	interaction: 'rail' | 'thumbnail' | 'rail-after-navigation';
};

const promo1Paths = [
	{ path: '/', page: 'Главная' },
	{ path: '/mebel', page: 'Мебель' },
	{ path: '/mebel/{category}', page: 'Категория мебели' },
	{ path: '/mebel/{category}/{project}', page: 'Проект мебели' },
	{ path: '/stoleshnica', page: 'Столешницы' },
	{ path: '/stoleshnica/{material}', page: 'Материал столешницы' },
	{ path: '/stoleshnica/{material}/{brand}', page: 'Бренд столешниц' },
	{ path: '/bytovaya-tehnika', page: 'Бытовая техника' },
	{ path: '/bytovaya-tehnika/{brand}', page: 'Бренд бытовой техники' },
	{ path: '/santehnika', page: 'Сантехника' },
	{ path: '/santehnika/{brand}', page: 'Бренд сантехники' }
];

function promo1Cta(
	id: string,
	name: string,
	root: string,
	buttonId: RegExp,
	action: string
): CtaScenario {
	const selected = buttons.filter(
		(button) =>
			!button.mock &&
			button.action === 'open' &&
			buttonId.test(button.id) &&
			button.templates.includes('Promo-1')
	);
	const pages = promo1Paths
		.filter(({ path }) => path === root || (root !== '/' && path.startsWith(root + '/')))
		.map(({ path, page }) => {
			const matching = selected.filter((button) =>
				button.locations.some(
					(location) => location.template === 'Promo-1' && location.page === path
				)
			);
			const articles = matching
				.flatMap(({ locations }) => locations)
				.filter((location) => location.template === 'Promo-1' && location.page === path)
				.map(({ article }) => article)
				.filter(Boolean);
			return {
				path,
				page,
				articles: [...new Set(articles)],
				buttons: matching.map((button) => 'promo_1_' + button.id)
			};
		})
		.filter(({ buttons }) => buttons.length > 0);
	return { id: 'promo_1_behavior_' + id, name, pages, action };
}

const promo1Ctas = [
	promo1Cta(
		'home',
		'Интерес к услугам с главной',
		'/',
		/^pages_home_(heromain|incentives|promooffer)_/,
		'Открытие формы консультации или дизайн-проекта'
	),
	promo1Cta(
		'furniture',
		'Интерес к мебели',
		'/mebel',
		/^(pages_mebel_(mebelcta|mebelhero|mebelcategoryhero|mebelprojecthero|mebelprojectsgrid)_|pages_shared_catalogsidebar_open_1_mebel$)/,
		'Открытие формы проекта мебели, замера, консультации или заказа услуги'
	),
	promo1Cta(
		'countertops',
		'Интерес к столешницам',
		'/stoleshnica',
		/^(pages_stoleshnica_|pages_shared_catalogsidebar_open_1_stoleshnica$)/,
		'Открытие формы расчёта, замера или заказа услуги'
	),
	promo1Cta(
		'appliances',
		'Интерес к бытовой технике',
		'/bytovaya-tehnika',
		/^(pages_bytovaya_tehnika_|pages_shared_catalogsidebar_open_1_bytovaya_tehnika$)/,
		'Открытие формы подбора техники или заказа услуги'
	),
	promo1Cta(
		'plumbing',
		'Интерес к сантехнике',
		'/santehnika',
		/^(pages_santehnika_|pages_shared_catalogsidebar_open_1_santehnika$)/,
		'Открытие формы подбора сантехники или заказа услуги'
	)
];

const promo3Ctas: CtaScenario[] = [
	{
		id: 'promo_3_behavior_service_interest',
		name: 'Выбор услуги после изучения страницы',
		action: 'Нажатие кнопки в карточке услуги',
		pages: [{ path: '/services', page: 'Услуги', articles: ['3.7.2.1'], buttons: ['promo_3_service_cta'] }]
	},
	{
		id: 'promo_3_behavior_offer_interest',
		name: 'Интерес к спецпредложению после изучения рекламной страницы',
		action: 'Нажатие кнопки спецпредложения',
		pages: [{ path: '/yandex-direct', page: 'Рекламная страница', articles: ['3.9.6.1'], buttons: ['promo_3_campaign_offer'] }]
	}
];

const promo1Galleries: GalleryScenario[] = [
	{
		name: 'Просмотр фотографий проекта мебели',
		id: 'promo_1_behavior_project_gallery',
		pages: [{ path: '/mebel/{category}/{project}', page: 'Проект мебели', articles: ['1.18.2.1'] }],
		interaction: 'thumbnail'
	}
];

const zovCtas: CtaScenario[] = zovScenarios.map(
	({ path, page, articles, buttons, ...scenario }) => ({
		...scenario,
		pages: [{ path, page, articles, buttons }]
	})
);
const zovGalleries: GalleryScenario[] = zovGalleryScenarios.map(
	({ path, page, article, ...scenario }) => ({
		...scenario,
		pages: [{ path, page, articles: [article] }],
		interaction: 'rail'
	})
);
const promo2NavigationGallery: GalleryScenario = {
	id: 'promo_2_behavior_gallery_after_navigation',
	name: 'Просмотр галереи кухонь, шкафов и гардеробных после перехода',
	pages: zovGalleries.flatMap(({ pages }) => pages),
	interaction: 'rail-after-navigation'
};

const furniturePages = promo2NavigationGallery.pages;
const photoDelay = 3000;
export const photoStep = `Держал фото проекта открытым от ${photoDelay / 1000} с в видимой вкладке`;
export const ctaStep = `Две ручные прокрутки вниз с интервалом от 1 с до глубины ${scrollPercent}% или дальше, затем пауза от 3 с`;

export const promo2GalleryDestinations = [
	{ path: '/facades', page: 'Фасады', articles: [] },
	{ path: '/furniture', page: 'Фурнитура', articles: [] },
	{ path: '/equipment', page: 'Комплектация', articles: [] }
];

const comparisonDelay = 8000;
const returnDelay = 5000;
const comparisonSteps = [
	photoStep + ' и закрыл его',
	`Через ${comparisonDelay / 1000} с или позже открыл другой проект в той же галерее и также просмотрел от 3 с до закрытия`
];

export const promo2Interest = {
	kitchensCompared: {
		id: 'promo_2_behavior_kitchens_compared',
		name: 'Сравнил проекты кухонь',
		pages: furniturePages.filter(({ path }) => path === '/kitchens'),
		steps: comparisonSteps
	},
	wardrobesCompared: {
		id: 'promo_2_behavior_wardrobes_compared',
		name: 'Сравнил шкафы и гардеробные',
		pages: furniturePages.filter(({ path }) => path === '/wardrobes'),
		steps: comparisonSteps
	},
	reconsidered: {
		id: 'promo_2_behavior_project_reconsidered',
		name: 'Вернулся к проекту после сравнения',
		pages: furniturePages,
		steps: [
			...comparisonSteps,
			`Через ${returnDelay / 1000} с или позже снова просмотрел первое фото от 3 с до закрытия`
		]
	},
	contactAfterComparison: {
		id: 'promo_2_behavior_contact_after_comparison',
		name: 'Перешёл к заказу проекта или записи в салон после сравнения',
		pages: furniturePages.map(page => ({
			...page,
			articles: [...page.articles, ...zovScenarios.flatMap(s => s.path === page.path ? s.articles : [])]
		})),
		steps: [...comparisonSteps, 'На этой же странице нажал кнопку заказа проекта или записи в салон']
	},
	favorite: {
		id: 'promo_2_behavior_favorite_added',
		name: 'Сохранил фото кухни или шкафа',
		pages: furniturePages,
		steps: [photoStep, 'Успешно сохранил этот же вариант в избранное']
	},
	sections: {
		// Keep the event ID used by existing counters when updating this goal.
		id: 'promo_2_behavior_kitchen_to_facade',
		name: 'Переход из галереи к фасадам, фурнитуре или комплектации',
		pages: [...furniturePages, ...promo2GalleryDestinations],
		steps: [
			photoStep + ' и закрыл его',
			'Нажал ссылку под галереей кухонь или шкафов и гардеробных',
			'Открылась страница «Фасады», «Фурнитура» или «Комплектация»'
		]
	},
	revisit: {
		id: 'promo_2_behavior_favorite_revisited',
		name: 'Вернулся к сохранённому варианту',
		pages: furniturePages,
		steps: [
			'Сохранил вариант в предыдущем визите',
			'В новом визите открыл тот же проект в публичной галерее',
			photoStep + ' и закрыл его'
		]
	},
	copy: {
		id: 'promo_2_behavior_photo_link_copied',
		name: 'Скопировал ссылку на фото',
		pages: furniturePages,
		steps: [photoStep, 'Успешно скопировал ссылку кнопкой в окне фотографии']
	}
};

type InterestAction = 'favorite' | 'copy';
type InterestListener = (event: MouseEvent, action: InterestAction, id: string) => void;
const interestListeners = new WeakMap<Document, InterestListener>();

export function reportPromo2Interest(event: MouseEvent, action: InterestAction, id: string) {
	const target = event.target;
	if (target instanceof Element && target.isConnected)
		interestListeners.get(target.ownerDocument)?.(event, action, id);
}

type CatalogAction = 'favorite' | 'model' | 'glass';
const catalogListeners = new WeakMap<Document, (event: Event, action: CatalogAction) => void>();
// The favorites route and the project route can mount different SiteAnalytics instances.
const catalogDepartures = new WeakMap<MouseEvent, {
	from: string;
	href: string;
	counterId: string;
	licenseId: string;
	kind: string | undefined;
	projectId: string | undefined;
}>();

export function reportCatalogAction(event: Event, action: 'favorite' | 'model') {
	if (event.target instanceof Element) catalogListeners.get(event.target.ownerDocument)?.(event, action);
}

export function behaviorScenarios(
	template: string,
	domain: string
): {
	ctas: CtaScenario[];
	galleries: GalleryScenario[];
} {
	if (template === 'Promo-1') return { ctas: promo1Ctas, galleries: promo1Galleries };
	if (template === 'Promo-3') return { ctas: promo3Ctas, galleries: [] };
	if (template === zovTemplate) {
		const isZov = isZovDomain(domain);
		return {
			ctas: isZov ? zovCtas : [],
			galleries: isZov ? [...zovGalleries, promo2NavigationGallery] : [promo2NavigationGallery]
		};
	}
	return { ctas: [], galleries: [] };
}

const projectGallery = '[data-behavior-project-gallery]';

function matchingPage<T extends BehaviorPage>(pages: T[], path: string) {
	const segments = path.split('/');
	return pages.find(({ path: pattern }) => {
		const parts = pattern.split('/');
		return (
			parts.length === segments.length &&
			parts.every((part, index) =>
				part.startsWith('{') ? Boolean(segments[index]) : part === segments[index]
			)
		);
	});
}

const photoListeners = new WeakMap<Document, (event: MouseEvent, rail: HTMLElement, id: string, savedAt?: number) => void>();

export function reportZovGalleryPhotoOpen(event: MouseEvent, id: string, savedAt?: number) {
	const target = event.currentTarget;
	if (!(target instanceof Element)) return;
	const rail = target.closest<HTMLElement>(galleryRail);
	if (rail) photoListeners.get(rail.ownerDocument)?.(event, rail, id, savedAt);
}

type BehaviorContext = {
	disabledRubrics?: unknown;
	url: URL;
	from?: URL;
	counterId: string;
	template: string;
	licenseId?: string;
	publicPage?: boolean;
};
type Landing = {
	template: string;
	gallery?: GalleryScenario;
	cta?: { id: string; buttons: string[] };
};
const pagePath = (url: URL) => url.pathname.replace(/\/$/, '') || '/';

function resolveLanding({ template, url, from }: BehaviorContext): Landing {
	const { ctas, galleries } = behaviorScenarios(template, url.hostname);
	const path = pagePath(url);
	const internalTransition = from?.origin === url.origin && pagePath(from) !== path;
	const promo2GalleryInteraction = internalTransition ? 'rail-after-navigation' : 'rail';
	const gallery = galleries.find(
		({ interaction, pages }) =>
			(template !== zovTemplate || interaction === promo2GalleryInteraction) &&
			matchingPage(pages, path)
	);
	const landing = { template, gallery };
	for (const scenario of ctas) {
		const page = matchingPage(scenario.pages, path);
		if (page) return { ...landing, cta: { id: scenario.id, buttons: page.buttons } };
	}
	return landing;
}

type Track = (
	event: Event,
	template: string,
	goal: string,
	signal: AbortSignal
) => Promise<boolean>;

export function installSiteBehavior(
	doc: Document,
	getContext: () => BehaviorContext | null,
	track: Track,
	lookupFavoriteDate: (id: string) => number | undefined = () => undefined
) {
	let controller = new AbortController();
	let key = '';
	let landing: ReturnType<typeof resolveLanding> | undefined;
	// All tabs on this origin share activity and visit steps for this counter.
	let lastTouch = 0;
	let lastScope = '';
	const visitMemory = new Map<string, string>();
	const visitStorage = {
		getItem(key: string) {
			try { return window.localStorage.getItem(key) ?? visitMemory.get(key) ?? null; }
			catch { return visitMemory.get(key) ?? null; }
		},
		setItem(key: string, value: string) {
			visitMemory.set(key, value);
			try { window.localStorage.setItem(key, value); } catch { /* Use document memory. */ }
		}
	};
	function visit(context: BehaviorContext, force = false) {
		const now = Date.now();
		const scope = context.template === 'Promo-1'
			? `leget:promo1:interest:${context.licenseId}:${context.counterId}`
			: `leget:promo2:interest:${context.counterId}`;
		if (!force && lastScope === scope && now - lastTouch < 1000) return;
		const last = Number(visitStorage.getItem(scope + ':active'));
		if (!last || now - last >= 30 * 60_000 || now < last) {
			clearProgress();
			visitStorage.setItem(scope + ':start', String(now));
		}
		const start = Number(visitStorage.getItem(scope + ':start'));
		visitStorage.setItem(scope + ':active', String(now));
		lastScope = scope;
		lastTouch = now;
		return { storage: visitStorage, scope, start };
	}
	function interest(event: MouseEvent, action: InterestAction, id: string) {
		const page = current(event);
		const context = getContext();
		if (page?.template !== zovTemplate || !context?.publicPage || !id) return;
		const viewed = activePhoto?.id === id && Date.now() - activePhoto.at >= photoDelay;
		if (!viewed && !(action === 'favorite' && comparison?.last === id)) return;
		finishVisitGoal(event, context, promo2Interest[action].id);
	}
	function finishVisitGoal(event: Event, context: BehaviorContext, goal: string, requiresOldFavorite = false, savedAt?: number) {
		const state = visit(context, true);
		if (requiresOldFavorite && (!state || !savedAt || savedAt >= state.start)) return;
		if (requiresOldFavorite && context.template === zovTemplate && state && savedAt &&
			state.start - savedAt < 30 * 60_000) return;
		if (state && Number(state.storage.getItem(state.scope + ':' + goal)) === state.start) return;
		if (state && window.navigator?.locks) {
			const goalKey = state.scope + ':' + goal;
			const signal = controller.signal;
			void window.navigator.locks.request(goalKey, async () => {
				if (signal.aborted || Number(state.storage.getItem(goalKey)) >= state.start) return;
				if (await track(event, context.template, goal, signal))
					state.storage.setItem(goalKey, String(state.start));
			}).catch(() => { /* An unavailable lock must not interrupt the UI. */ });
			return;
		}
		complete(
			event,
			context.template,
			goal,
			state
				? () => {
						state.storage.setItem(state.scope + ':' + goal, String(state.start));
					}
				: undefined,
			state?.start
		);
	}
	let scrollIntentAt = -Infinity;
	let pageScrolled = false;
	let gallery: { element: HTMLElement; interacted: boolean } | undefined;
	let previousScrollTop = doc.scrollingElement?.scrollTop ?? 0;
	const completed = new Set<string>();
	let manualScroll: { rail: HTMLElement; left: number; at: number } | undefined;
	let startTouch: { rail: HTMLElement; x: number; y: number } | undefined;

	// Project IDs stay in this document. Only goal IDs go to analytics.
	let comparison: { first: string; firstAt: number; last: string; comparedAt?: number } | undefined;
	let activePhoto: { id: string; at: number; savedAt?: number; galleryGoal?: string } | undefined;
	let firstScroll: number | undefined;
	let depthAt: number | undefined;
	function clearProgress() {
		comparison = undefined;
		activePhoto = undefined;
		firstScroll = depthAt = undefined;
		if (landing?.template === zovTemplate) {
			scrollIntentAt = -Infinity;
			gallery = manualScroll = startTouch = undefined;
		}
	}
	doc.addEventListener('visibilitychange', clearProgress);

	function reset() {
		clearProgress();
		controller.abort();
		controller = new AbortController();
		key = '';
		landing = undefined;
		scrollIntentAt = -Infinity;
		pageScrolled = false;
		previousScrollTop = doc.scrollingElement?.scrollTop ?? 0;
		completed.clear();
		gallery = undefined;
		manualScroll = undefined;
		startTouch = undefined;
	}

	function current(event: Event) {
		if (!event.isTrusted || doc.visibilityState !== 'visible') return;
		const context = getContext();
		if (context?.template === zovTemplate && (!context.publicPage || window.navigator?.webdriver))
			return;
		if (context && event.type !== 'scroll' && (context.template === zovTemplate ||
			(context.template === 'Promo-1' && context.publicPage && context.licenseId)))
			visit(context);
		const currentKey = context
			? `${context.template}:${context.counterId}:${context.url.origin}${context.url.pathname}`
			: '';
		if (currentKey !== key) {
			reset();
			key = currentKey;
			landing = context ? resolveLanding(context) : undefined;
		}
		return landing;
	}

	function intent(event: Event) {
		if (event.type === 'keydown') {
			const { key, target } = event as KeyboardEvent;
			if (
				!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(key) ||
				(target instanceof Element &&
					target.closest('input, textarea, select, [contenteditable="true"]'))
			)
				return;
		}
		const page = current(event);
		if (page?.template === zovTemplate && (event.type === 'pointerdown' ||
			(event.type === 'keydown' && (event as KeyboardEvent).repeat))) return;
		if (page?.cta || page?.gallery) scrollIntentAt = event.timeStamp;
	}

	// Native scroll events also fire during autoplay. Arm the step only from a gallery control or gesture.
	function galleryIntent(event: Event) {
		const page = current(event);
		if (
			!page ||
			page.gallery?.interaction === 'thumbnail' ||
			!gallery ||
			!(event.target instanceof Element)
		)
			return;
		const rail = gallery.element;
		const targetRail =
			event.target.closest(galleryRail) ??
			(event.type === 'click' && event.target.closest('button')?.closest(galleryControls)
				? event.target.closest(gallerySection)?.querySelector(galleryRail)
				: null);
		if (targetRail !== rail) return;

		if (event.type === 'touchstart') {
			const touch = (event as TouchEvent).touches[0];
			startTouch = touch && { rail, x: touch.clientX, y: touch.clientY };
			return;
		}
		if (event.type === 'touchmove') {
			const touch = (event as TouchEvent).touches[0];
			if (
				!touch ||
				startTouch?.rail !== rail ||
				Math.abs(touch.clientX - startTouch.x) <= Math.abs(touch.clientY - startTouch.y)
			)
				return;
		}
		if (event.type === 'wheel') {
			const { deltaX, deltaY, shiftKey } = event as WheelEvent;
			if (!deltaX && !(shiftKey && deltaY)) return;
		}
		if (
			event.type === 'keydown' &&
			!['ArrowLeft', 'ArrowRight'].includes((event as KeyboardEvent).key)
		)
			return;
		if (event.type === 'click' && !event.target.closest('button')?.closest(galleryControls)) return;
		manualScroll = { rail, left: rail.scrollLeft, at: event.timeStamp };
	}

	// Only the completed scenario checks the engagement budget and emits a goal.
	function complete(
		event: Event,
		template: string,
		goal: string,
		onSent?: () => void,
		visitStart?: number
	) {
		const completionKey = visitStart ? goal + visitStart : goal;
		if (completed.has(completionKey)) return;
		completed.add(completionKey);
		const signal = controller.signal;
		void track(event, template, goal, signal).then((sent) => {
			if (!sent && !signal.aborted) completed.delete(completionKey);
			if (sent && onSent) {
				try {
					onSent();
				} catch {
					/* Storage may become unavailable. */
				}
			}
		});
	}

	function scroll(event: Event) {
		const page = current(event);
		if (!page) return;
		const galleryScenario = page.gallery;
		if (event.target && event.target !== doc) {
			const state = gallery;
			if (
				!galleryScenario ||
				galleryScenario.interaction === 'thumbnail' ||
				!state ||
				event.target !== state.element ||
				manualScroll?.rail !== state.element ||
				event.timeStamp - manualScroll.at > 1800 ||
				Math.abs(state.element.scrollLeft - manualScroll.left) < 32
			)
				return;
			manualScroll = undefined;
			state.interacted = true;
			return;
		}

		const root = doc.scrollingElement;
		if (!root) return;
		const scrolledDown = root.scrollTop > previousScrollTop;
		previousScrollTop = root.scrollTop;
		if (event.timeStamp - scrollIntentAt > 3000) return;
		const afterNavigation = galleryScenario?.interaction === 'rail-after-navigation';
		if (galleryScenario && !gallery && root.scrollTop > 0 && (!afterNavigation || scrolledDown)) {
			const element = doc.querySelector<HTMLElement>(
				galleryScenario.interaction === 'thumbnail' ? projectGallery : galleryRail
			);
			if (
				element &&
				(galleryScenario.interaction !== 'rail' || element.scrollWidth > element.clientWidth + 1)
			) {
				const rect = element.getBoundingClientRect();
				const visible = Math.min(rect.bottom, root.clientHeight) - Math.max(rect.top, 0);
				if (rect.height > 0 && visible >= Math.min(rect.height / 4, 120))
					gallery = { element, interacted: false };
			}
		}

		if (!page.cta || pageScrolled) return;
		const distance = root.scrollHeight - root.clientHeight;
		if (page.template === zovTemplate) {
			if (!scrolledDown || distance <= 0) return;
			firstScroll ??= scrollIntentAt;
			if (scrollIntentAt - firstScroll >= 1000 && root.scrollTop / distance >= scrollPercent / 100)
				depthAt ??= Date.now();
			return;
		}
		pageScrolled = distance > 0 && root.scrollTop / distance >= scrollPercent / 100;
	}

	function click(event: MouseEvent, goal: string) {
		const page = current(event);
		if (page?.template === zovTemplate && comparison?.comparedAt) {
			const context = getContext();
			if (context?.publicPage && zovScenarios.some(s =>
				s.path === pagePath(context.url) && s.buttons.includes(goal)
			)) {
				finishVisitGoal(event, context, promo2Interest.contactAfterComparison.id);
			}
		}
		if (page?.template === zovTemplate && page.cta?.buttons.includes(goal) &&
			depthAt !== undefined && Date.now() - depthAt >= 3000) {
			const context = getContext();
			if (context?.publicPage) finishVisitGoal(event, context, page.cta.id);
		}
		if (pageScrolled && page?.cta?.buttons.includes(goal))
			complete(event, page.template, page.cta.id);
	}

	function comparePhoto(event: Event, id: string, now: number) {
		const context = getContext();
		if (!context?.publicPage || !id) return;
		const path = pagePath(context.url);
		if (!matchingPage(furniturePages, path)) return;
		if (!comparison) {
			comparison = { first: id, firstAt: now, last: id };
			return;
		}
		if (comparison.last === id) return;
		comparison.last = id;
		if (id !== comparison.first && now - comparison.firstAt >= comparisonDelay) {
			comparison.comparedAt ??= now;
			const scenario = path === '/kitchens'
				? promo2Interest.kitchensCompared
				: promo2Interest.wardrobesCompared;
			finishVisitGoal(event, context, scenario.id);
		} else if (id === comparison.first && comparison.comparedAt &&
			now - comparison.comparedAt >= returnDelay) {
			finishVisitGoal(event, context, promo2Interest.reconsidered.id);
		}
	}

	function photo(event: MouseEvent, rail: HTMLElement, id: string, savedAt?: number) {
		const page = current(event);
		if (page?.template !== zovTemplate || !getContext()?.publicPage || !id) return;
		const ready = gallery?.element === rail &&
			(gallery.interacted || (page.gallery?.interaction === 'rail-after-navigation' &&
				rail.scrollWidth <= rail.clientWidth + 1));
		activePhoto = { id, at: Date.now(), savedAt, galleryGoal: ready ? page.gallery?.id : undefined };
	}

	function photoClosed(event: Event) {
		if (!activePhoto || !(event.target instanceof Element) ||
			event.target.getAttribute('data-project-photo') !== activePhoto.id) return;
		const page = current(event);
		const context = getContext();
		const view = activePhoto;
		activePhoto = undefined;
		if (!view || page?.template !== zovTemplate || !context?.publicPage ||
			Date.now() - view.at < photoDelay) return;
		comparePhoto(event, view.id, view.at);
		if (view.galleryGoal) finishVisitGoal(event, context, view.galleryGoal);
		if (view.savedAt) finishVisitGoal(event, context, promo2Interest.revisit.id, true, view.savedAt);
	}
	doc.addEventListener('close', photoClosed, true);

	function projectPhoto(event: MouseEvent) {
		const page = current(event);
		const target = event.target;
		if (page?.gallery?.interaction !== 'thumbnail' || !gallery || !(target instanceof Element))
			return;
		if (target.closest(projectGallery) !== gallery.element) return;
		const thumbnail = target.closest('[data-behavior-project-thumbnail]');
		if (thumbnail && thumbnail.getAttribute('aria-pressed') === 'false') {
			gallery.interacted = true;
		} else if (gallery.interacted && target.closest('[data-behavior-project-photo]')) {
			complete(event, page.template, page.gallery.id);
		}
	}

	const inputEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
	for (const type of inputEvents)
		doc.addEventListener(type, intent, { passive: true, capture: true });
	const galleryInputEvents = ['wheel', 'touchstart', 'touchmove', 'keydown', 'click'];
	for (const type of galleryInputEvents)
		doc.addEventListener(type, galleryIntent, { passive: true, capture: true });
	doc.addEventListener('click', projectPhoto, true);
	doc.addEventListener('scroll', scroll, { passive: true, capture: true });
	function disabled(context: BehaviorContext, path: string) {
		const rubric = '/' + path.split('/')[1];
		return Array.isArray(context.disabledRubrics) && context.disabledRubrics.includes(rubric);
	}

	function catalogAction(event: Event, action: CatalogAction) {
		const context = getContext();
		if (current(event)?.template !== 'Promo-1' || !context?.publicPage || !context.licenseId) return;
		const path = pagePath(context.url);
		const scenario = promo1Interest[action];
		if (!matchingPage(scenario.pages, path) || disabled(context, action === 'glass' ? path : '/mebel')) return;
		finishVisitGoal(event, context, scenario.id);
	}

	function descriptionInput(event: Event) {
		const input = event as InputEvent;
		if (event.target instanceof Element && event.target.matches('textarea[data-catalog-description]') &&
			['insertText', 'insertFromPaste', 'insertFromDrop', 'insertCompositionText'].includes(input.inputType) &&
			(event.target as HTMLTextAreaElement).value.trim()) catalogAction(event, 'glass');
	}
	doc.addEventListener('input', descriptionInput, true);
	catalogListeners.set(doc, catalogAction);

	const galleryDepartures = new WeakMap<MouseEvent, string>();
	function catalogDeparture(event: MouseEvent, to: URL) {
		const context = getContext();
		if (context?.template === zovTemplate && context.publicPage && current(event) && comparison &&
			to.origin === context.url.origin) {
			galleryDepartures.set(event, key);
		}
		if (context?.template !== 'Promo-1' || !context.publicPage || !context.licenseId ||
			!event.isTrusted || to.origin !== context.url.origin ||
			disabled(context, pagePath(context.url)) || disabled(context, pagePath(to))) return;
		const link = event.target instanceof Element
			? event.target.closest<HTMLAnchorElement>('a[data-catalog-link]')
			: null;
		if (!link || link.href !== to.href) return;
		catalogDepartures.set(event, {
			from: context.url.href,
			href: link.href,
			counterId: context.counterId,
			licenseId: context.licenseId,
			kind: link.dataset.catalogLink,
			projectId: link.dataset.projectId
		});
	}

	function catalogArrival(event: MouseEvent, from: URL) {
		const departure = catalogDepartures.get(event);
		catalogDepartures.delete(event);
		const context = getContext();
		if (!departure || context?.template !== 'Promo-1' || !context.publicPage ||
			departure.from !== from.href || departure.href !== context.url.href ||
			departure.licenseId !== context.licenseId || departure.counterId !== context.counterId ||
			!current(event)) return;
		const origin = pagePath(from);
		const destination = pagePath(context.url);
		if (origin === destination || disabled(context, destination)) return;
		const { kind, projectId } = departure;
		if (kind === 'project' && origin === '/favorites' && matchingPage([catalogTransitions.project.destination], destination)) {
			finishVisitGoal(event, context, promo1Interest.revisit.id, true, lookupFavoriteDate(projectId ?? ''));
			return;
		}
		for (const scenario of Object.values(catalogTransitions)) {
			const expected = scenario === catalogTransitions.project ? 'project' : origin.startsWith('/mebel/') ? 'tag' : 'directory';
			if (kind === expected && matchingPage(scenario.sources, origin) && matchingPage([scenario.destination], destination)) {
				finishVisitGoal(event, context, scenario.id);
				return;
			}
		}
	}
	// Called after SvelteKit commits the link navigation, using its original user event.
	function galleryArrival(event: MouseEvent, from: URL) {
		const context = getContext();
		const link =
			event.target instanceof Element
				? event.target.closest<HTMLAnchorElement>('a[data-gallery-destination]')
				: null;
		if (
			context?.template !== zovTemplate || !context.publicPage ||
			galleryDepartures.get(event) !== `${context.template}:${context.counterId}:${from.origin}${from.pathname}` ||
			!link ||
			from.origin !== context.url.origin ||
			!matchingPage(furniturePages, pagePath(from)) ||
			!matchingPage(promo2GalleryDestinations, pagePath(context.url)) ||
			link.href !== context.url.href
		)
			return;
		galleryDepartures.delete(event);
		if (current(event)) finishVisitGoal(event, context, promo2Interest.sections.id);
	}
	function pageView() {
		const context = getContext();
		if (context && doc.visibilityState === 'visible' &&
			((context.template === zovTemplate && context.publicPage && !window.navigator?.webdriver) || (context.template === 'Promo-1' && context.publicPage && context.licenseId)))
			visit(context, true);
	}
	pageView();
	interestListeners.set(doc, interest);
	photoListeners.set(doc, photo);
	return {
		pageView,
		catalogDeparture,
		catalogArrival,
		galleryArrival,
		click,
		reset,
		destroy() {
			reset();
			doc.removeEventListener('visibilitychange', clearProgress);
			doc.removeEventListener('close', photoClosed, true);
			for (const type of inputEvents) doc.removeEventListener(type, intent, true);
			for (const type of galleryInputEvents) doc.removeEventListener(type, galleryIntent, true);
			doc.removeEventListener('click', projectPhoto, true);
			doc.removeEventListener('scroll', scroll, true);
			doc.removeEventListener('input', descriptionInput, true);
			if (catalogListeners.get(doc) === catalogAction) catalogListeners.delete(doc);
			if (interestListeners.get(doc) === interest) interestListeners.delete(doc);
			if (photoListeners.get(doc) === photo) photoListeners.delete(doc);
		}
	};
}
