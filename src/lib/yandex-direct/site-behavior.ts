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
	interaction: 'rail' | 'thumbnail';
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

export function behaviorScenarios(
	template: string,
	domain: string
): {
	ctas: CtaScenario[];
	galleries: GalleryScenario[];
} {
	if (template === 'Promo-1') return { ctas: promo1Ctas, galleries: promo1Galleries };
	if (template === zovTemplate && isZovDomain(domain))
		return { ctas: zovCtas, galleries: zovGalleries };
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

const photoListeners = new WeakMap<Document, (event: MouseEvent, rail: HTMLElement) => void>();

export function reportZovGalleryPhotoOpen(event: MouseEvent) {
	const target = event.currentTarget;
	if (!(target instanceof Element)) return;
	const rail = target.closest<HTMLElement>(galleryRail);
	if (rail) photoListeners.get(rail.ownerDocument)?.(event, rail);
}

type BehaviorContext = { url: URL; counterId: string; template: string };
function resolveLanding({ template, url }: BehaviorContext) {
	const { ctas, galleries } = behaviorScenarios(template, url.hostname);
	const path = url.pathname.replace(/\/$/, '') || '/';
	const gallery = galleries.find((scenario) => matchingPage(scenario.pages, path));
	for (const scenario of ctas) {
		const page = matchingPage(scenario.pages, path);
		if (page) return { template, gallery, cta: { id: scenario.id, buttons: page.buttons } };
	}
	return { template, gallery };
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
	track: Track
) {
	let controller = new AbortController();
	let key = '';
	let landing: ReturnType<typeof resolveLanding> | undefined;
	let scrollIntentAt = -Infinity;
	let pageScrolled = false;
	let gallery: { element: HTMLElement; interacted: boolean } | undefined;
	const completed = new Set<string>();
	let manualScroll: { rail: HTMLElement; left: number; at: number } | undefined;
	let startTouch: { rail: HTMLElement; x: number; y: number } | undefined;

	function reset() {
		controller.abort();
		controller = new AbortController();
		key = '';
		landing = undefined;
		scrollIntentAt = -Infinity;
		pageScrolled = false;
		completed.clear();
		gallery = undefined;
		manualScroll = undefined;
		startTouch = undefined;
	}

	function current(event: Event) {
		if (!event.isTrusted || doc.visibilityState !== 'visible') return;
		const context = getContext();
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
		if (page?.cta || page?.gallery) scrollIntentAt = event.timeStamp;
	}

	// Native scroll events also fire during autoplay. Arm the step only from a gallery control or gesture.
	function galleryIntent(event: Event) {
		if (
			current(event)?.gallery?.interaction !== 'rail' ||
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
		if (targetRail !== rail || gallery.interacted) return;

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
	function complete(event: MouseEvent, template: string, goal: string) {
		if (completed.has(goal)) return;
		completed.add(goal);
		const signal = controller.signal;
		void track(event, template, goal, signal).then((sent) => {
			if (!sent && !signal.aborted) completed.delete(goal);
		});
	}

	function scroll(event: Event) {
		const page = current(event);
		if (!page) return;
		const galleryScenario = page.gallery;
		if (event.target && event.target !== doc) {
			const state = gallery;
			if (
				galleryScenario?.interaction !== 'rail' ||
				!state ||
				state.interacted ||
				event.target !== state.element ||
				manualScroll?.rail !== state.element ||
				event.timeStamp - manualScroll.at > 1800 ||
				Math.abs(state.element.scrollLeft - manualScroll.left) <= 1
			)
				return;
			state.interacted = true;
			return;
		}

		const root = doc.scrollingElement;
		if (!root || event.timeStamp - scrollIntentAt > 3000) return;
		if (galleryScenario && !gallery && root.scrollTop > 0) {
			const element = doc.querySelector<HTMLElement>(
				galleryScenario.interaction === 'rail' ? galleryRail : projectGallery
			);
			if (
				element &&
				(galleryScenario.interaction === 'thumbnail' ||
					element.scrollWidth > element.clientWidth + 1)
			) {
				const rect = element.getBoundingClientRect();
				const visible = Math.min(rect.bottom, root.clientHeight) - Math.max(rect.top, 0);
				if (rect.height > 0 && visible >= Math.min(rect.height / 4, 120)) {
					gallery = { element, interacted: false };
				}
			}
		}

		if (!page.cta || pageScrolled) return;
		const distance = root.scrollHeight - root.clientHeight;
		pageScrolled = distance > 0 && root.scrollTop / distance >= scrollPercent / 100;
	}

	function click(event: MouseEvent, goal: string) {
		const page = current(event);
		if (pageScrolled && page?.cta?.buttons.includes(goal))
			complete(event, page.template, page.cta.id);
	}

	function photo(event: MouseEvent, rail: HTMLElement) {
		const page = current(event);
		if (page?.gallery?.interaction === 'rail' && gallery?.interacted && gallery.element === rail)
			complete(event, page.template, page.gallery.id);
	}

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
	photoListeners.set(doc, photo);
	return {
		click,
		reset,
		destroy() {
			reset();
			for (const type of inputEvents) doc.removeEventListener(type, intent, true);
			for (const type of galleryInputEvents) doc.removeEventListener(type, galleryIntent, true);
			doc.removeEventListener('click', projectPhoto, true);
			doc.removeEventListener('scroll', scroll, true);
			if (photoListeners.get(doc) === photo) photoListeners.delete(doc);
		}
	};
}
