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

export const zovBehaviorEvents = [...zovScenarios, ...zovGalleryScenarios].map(({ id }) => id);

const photoListeners = new WeakMap<Document, (event: MouseEvent, rail: HTMLElement) => void>();

export function reportZovGalleryPhotoOpen(event: MouseEvent) {
	const target = event.currentTarget;
	if (!(target instanceof Element)) return;
	const rail = target.closest<HTMLElement>(galleryRail);
	if (rail) photoListeners.get(rail.ownerDocument)?.(event, rail);
}

type BehaviorContext = { url: URL; counterId: string; template: string };
type Track = (
	event: Event,
	template: string,
	goal: string,
	signal: AbortSignal
) => Promise<boolean>;

export function installZovBehavior(
	doc: Document,
	getContext: () => BehaviorContext | null,
	track: Track
) {
	let controller = new AbortController();
	let key = '';
	let scrollIntentAt = -Infinity;
	let pageScrolled = false;
	let gallery: { rail: HTMLElement; scrolled: boolean } | undefined;
	const completed = new Set<string>();
	let manualScroll: { rail: HTMLElement; left: number; at: number } | undefined;
	let startTouch: { rail: HTMLElement; x: number; y: number } | undefined;

	function reset() {
		controller.abort();
		controller = new AbortController();
		key = '';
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
		}
		if (context?.template !== zovTemplate || !isZovDomain(context.url.hostname)) return;
		return context.url.pathname.replace(/\/$/, '') || '/';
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
		if (current(event)) scrollIntentAt = event.timeStamp;
	}

	// Native scroll events also fire during autoplay. Arm the step only from a gallery control or gesture.
	function galleryIntent(event: Event) {
		const path = current(event);
		if (!path || !gallery || !(event.target instanceof Element)) return;
		const rail = gallery.rail;
		const targetRail =
			event.target.closest(galleryRail) ??
			(event.type === 'click' && event.target.closest('button')?.closest(galleryControls)
				? event.target.closest(gallerySection)?.querySelector(galleryRail)
				: null);
		if (targetRail !== rail || gallery.scrolled) return;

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
	function complete(event: MouseEvent, goal: string) {
		if (completed.has(goal)) return;
		completed.add(goal);
		const signal = controller.signal;
		void track(event, zovTemplate, goal, signal).then((sent) => {
			if (!sent && !signal.aborted) completed.delete(goal);
		});
	}

	function scroll(event: Event) {
		const path = current(event);
		if (!path) return;
		const galleryScenario = zovGalleryScenarios.find((scenario) => scenario.path === path);
		if (event.target && event.target !== doc) {
			const state = gallery;
			if (
				!galleryScenario ||
				!state ||
				state.scrolled ||
				event.target !== state.rail ||
				manualScroll?.rail !== state.rail ||
				event.timeStamp - manualScroll.at > 1800 ||
				Math.abs(state.rail.scrollLeft - manualScroll.left) <= 1
			)
				return;
			state.scrolled = true;
			return;
		}

		const root = doc.scrollingElement;
		if (!root || event.timeStamp - scrollIntentAt > 3000) return;
		if (galleryScenario && !gallery && root.scrollTop > 0) {
			const rail = doc.querySelector<HTMLElement>(galleryRail);
			if (rail && rail.scrollWidth > rail.clientWidth + 1) {
				const rect = rail.getBoundingClientRect();
				const visible = Math.min(rect.bottom, root.clientHeight) - Math.max(rect.top, 0);
				if (rect.height > 0 && visible >= Math.min(rect.height / 4, 120)) {
					gallery = { rail, scrolled: false };
				}
			}
		}

		if (!zovScenarios.some((scenario) => scenario.path === path) || pageScrolled) return;
		const distance = root.scrollHeight - root.clientHeight;
		pageScrolled = distance > 0 && root.scrollTop / distance >= scrollPercent / 100;
	}

	function click(event: MouseEvent, goal: string) {
		const path = current(event);
		const scenario = zovScenarios.find((scenario) => scenario.path === path);
		if (pageScrolled && scenario?.buttons.includes(goal)) complete(event, scenario.id);
	}

	function photo(event: MouseEvent, rail: HTMLElement) {
		const path = current(event);
		const scenario = zovGalleryScenarios.find((scenario) => scenario.path === path);
		if (scenario && gallery?.scrolled && gallery.rail === rail) complete(event, scenario.id);
	}

	const inputEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
	for (const type of inputEvents)
		doc.addEventListener(type, intent, { passive: true, capture: true });
	const galleryInputEvents = ['wheel', 'touchstart', 'touchmove', 'keydown', 'click'];
	for (const type of galleryInputEvents)
		doc.addEventListener(type, galleryIntent, { passive: true, capture: true });
	doc.addEventListener('scroll', scroll, { passive: true, capture: true });
	photoListeners.set(doc, photo);
	return {
		click,
		reset,
		destroy() {
			reset();
			for (const type of inputEvents) doc.removeEventListener(type, intent, true);
			for (const type of galleryInputEvents) doc.removeEventListener(type, galleryIntent, true);
			doc.removeEventListener('scroll', scroll, true);
			if (photoListeners.get(doc) === photo) photoListeners.delete(doc);
		}
	};
}
