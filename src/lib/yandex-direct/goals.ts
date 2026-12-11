import { promo1Interest, catalogDrafts } from './promo1-interest';
import buttons from './button-goals.json';
import { formAcceptedEvent } from '../utils/form-submission';
import { formGoals } from './form-goals';
import { templateGoalName } from './tracking';
import {
	behaviorScenarios,
	promo2Interest,
	scrollPercent,
	type CtaScenario,
	type GalleryScenario
} from './site-behavior';

export type GoalType = 'click' | 'compound' | typeof formAcceptedEvent;
export type GoalPriority = 'high' | 'medium' | 'low';

export interface RouteGoalPage {
	scope: 'route';
	label: string;
	path: string;
}

export interface SitewideGoalPage {
	scope: 'sitewide';
	label: string;
}

export type GoalPage = (RouteGoalPage | SitewideGoalPage) & { articles?: string[] };

export interface GoalDefinition {
	id: string;
	name: string;
	type: GoalType;
	status: 'draft' | 'implemented';
	priority: GoalPriority;
	description?: string;
	eventName: string;
	condition: string;
	pages: GoalPage[];
	buttonLabel?: string;
	selector?: string;
	dependsOn?: string[];
}

/**
 * Проект карты целей. Эти записи описывают будущий контракт аналитики, но сами
 * цели в Яндекс Метрике/Директе пока не создают и события на сайте не отправляют.
 */
export const goalDefinitions: GoalDefinition[] = [
	{
		id: 'click-phone',
		name: 'Клик по номеру телефона',
		type: 'click',
		status: 'draft',
		priority: 'high',
		description: 'Фиксирует намерение позвонить из шапки, футера или контактного блока.',
		eventName: 'click_phone',
		condition: 'Клик по любой ссылке с протоколом tel:',
		pages: [{ scope: 'sitewide', label: 'Весь сайт' }],
		buttonLabel: 'Позвонить',
		selector: 'a[href^="tel:"]'
	},
	{
		id: 'click-calculation',
		name: 'Запрос расчёта стоимости',
		type: 'click',
		status: 'draft',
		priority: 'high',
		description: 'Главный коммерческий CTA для посетителя, который уже выбирает решение.',
		eventName: 'click_calculation',
		condition: 'Клик по CTA с ролью расчёта стоимости',
		pages: [
			{ scope: 'route', label: 'Главная', path: '/' },
			{ scope: 'route', label: 'Мебель', path: '/mebel' }
		],
		buttonLabel: 'Рассчитать стоимость',
		selector: '[data-goal="calculation"]'
	},
	{
		id: 'click-consultation',
		name: 'Запрос консультации',
		type: 'click',
		status: 'draft',
		priority: 'high',
		description: 'Открытие формы или переход к контакту для разговора со специалистом.',
		eventName: 'click_consultation',
		condition: 'Клик по CTA консультации независимо от варианта компонента',
		pages: [
			{ scope: 'route', label: 'Контакты', path: '/contacts' },
			{ scope: 'route', label: 'Главная', path: '/' }
		],
		buttonLabel: 'Получить консультацию',
		selector: '[data-goal="consultation"]'
	},
	{
		id: 'click-measurement',
		name: 'Заявка на замер',
		type: 'click',
		status: 'draft',
		priority: 'high',
		description: 'Отделяет посетителей с предметным интересом от общего трафика.',
		eventName: 'click_measurement',
		condition: 'Клик по кнопке заказа замера',
		pages: [
			{ scope: 'route', label: 'Мебель', path: '/mebel' },
			{ scope: 'route', label: 'Контакты', path: '/contacts' }
		],
		buttonLabel: 'Заказать замер',
		selector: '[data-goal="measurement"]'
	},
	{
		id: 'click-partnership',
		name: 'Партнёрское обращение',
		type: 'click',
		status: 'draft',
		priority: 'medium',
		description: 'Отдельная конверсия для дизайнеров, бригад и производителей.',
		eventName: 'click_partnership',
		condition: 'Клик по основному CTA партнёрской страницы',
		pages: [{ scope: 'route', label: 'Партнёрство', path: '/partnership' }],
		buttonLabel: 'Стать партнёром',
		selector: '[data-goal="partnership"]'
	},
	{
		id: 'behavior-engaged',
		name: 'Вовлечённый посетитель',
		type: 'compound',
		status: 'draft',
		priority: 'medium',
		description: 'Показывает содержательные визиты без обязательного клика по CTA.',
		eventName: 'behavior_engaged',
		condition: 'Не менее 90 секунд на сайте И просмотр не менее 2 страниц',
		pages: [{ scope: 'sitewide', label: 'Весь сайт' }],
		dependsOn: ['Время на сайте ≥ 90 сек.', 'Глубина просмотра ≥ 2']
	},
	{
		id: 'behavior-catalog-depth',
		name: 'Глубокий интерес к каталогу',
		type: 'compound',
		status: 'draft',
		priority: 'medium',
		description: 'Выделяет посетителей, которые изучили каталог и открыли предметную страницу.',
		eventName: 'behavior_catalog_depth',
		condition: 'Просмотр каталога И переход в категорию И глубина визита не менее 3 страниц',
		pages: [
			{ scope: 'route', label: 'Мебель', path: '/mebel' },
			{ scope: 'route', label: 'Каталог', path: '/catalog' }
		],
		dependsOn: ['Просмотр каталога', 'Переход в категорию', 'Глубина просмотра ≥ 3']
	},
	{
		id: 'behavior-high-intent',
		name: 'Высокое намерение обратиться',
		type: 'compound',
		status: 'draft',
		priority: 'high',
		description: 'Собирает самые тёплые визиты для последующей оптимизации рекламы.',
		eventName: 'behavior_high_intent',
		condition: 'Коммерческий CTA ИЛИ клик по телефону, после просмотра не менее 2 страниц',
		pages: [{ scope: 'sitewide', label: 'Весь сайт' }],
		dependsOn: ['click_phone ИЛИ любой коммерческий CTA', 'Глубина просмотра ≥ 2']
	}
];

export const goalTemplates = [...new Set(buttons.flatMap((button) => button.templates))].sort();

const pageNames: Record<string, string> = {
	'/': 'Главная',
	'/about': 'О компании',
	'/contact': 'Обратная связь',
	'/contacts': 'Контакты',
	'/brands': 'Бренды',
	'/collections': 'Коллекции',
	'/materials': 'Материалы',
	'/services': 'Услуги',
	'/yandex-direct': 'Рекламная страница',
	'/partnership': 'Партнёрство',
	'/installment': 'Рассрочка',
	'/vacancy': 'Вакансии',
	'/vacancies': 'Вакансии',
	'/careers': 'Карьера',
	'/university': 'Университет',
	'/university/auth': 'Регистрация студента',
	'/university/learn/[slug]': 'Учебный курс',
	'/designers': 'Дизайнерам',
	'/mebel': 'Мебель',
	'/bytovaya-tehnika': 'Бытовая техника',
	'/santehnika': 'Сантехника',
	'/stoleshnica': 'Столешницы'
};

type ButtonGoal = (typeof buttons)[number];

const actions: Record<string, string> = {
	open: 'открытие формы',
	close: 'закрытие формы',
	submit_click: 'нажатие отправки',
	reset: 'повторное заполнение'
};

const specificActions: Record<string, string> = {
	request_modal_success_close: 'закрытие подтверждения заявки',
	lead_catcher_success_close: 'закрытие подтверждения заявки',
	serviceorderisland_close_2: 'закрытие подтверждения заявки',
	mebel_project_model_open: 'открытие объёмной модели',
	mebel_project_model_close: 'закрытие объёмной модели',
	mebel_project_ar_open: 'переход к размещению мебели в комнате',
	mebel_project_ar_activate: 'запуск размещения мебели в комнате',
	mebel_project_ar_close: 'возврат к объёмной модели'
};

function nameParts(button: ButtonGoal, template: string) {
	const locations = button.locations.filter((location) => location.template === template);
	// An event can have multiple callers. Only the title needs one representative location.
	const primary =
		locations.find((location) => location.article && location.page === button.route) ??
		locations.find((location) => location.article) ??
		locations[0];
	const path = primary?.page ?? button.route ?? '(layout)';
	return {
		page: path === '/' ? 'home' : path === '(layout)' ? 'весь сайт' : path.slice(1),
		action:
			button.action === 'interact'
				? button.label.toLowerCase()
				: specificActions[button.baseId ?? button.id] ?? actions[button.action],
		article: primary?.article || 'без артикула'
	};
}

function buttonNames(templateButtons: ButtonGoal[], template: string): string[] {
	const parts = templateButtons.map((button) => nameParts(button, template));
	const format = ({ page, action, article }: (typeof parts)[number]) =>
		`${page}-${action}-${article}`;
	const counts = new Map<string, number>();
	for (const part of parts) {
		const name = format(part);
		counts.set(name, (counts.get(name) ?? 0) + 1);
	}
	const used = new Set([...counts].filter(([, count]) => count === 1).map(([name]) => name));
	return parts.map((part, index) => {
		const baseName = format(part);
		if (counts.get(baseName) === 1) return baseName;
		const label = templateButtons[index].label.toLowerCase();
		const action = /\p{Script=Latin}/u.test(label) ? part.action : `${part.action} (${label})`;
		let name = format({ ...part, action });
		for (let ordinal = 2; used.has(name); ordinal++) {
			name = format({ ...part, action: `${action}, кнопка ${ordinal}` });
		}
		used.add(name);
		return name;
	});
}

function pagesForButton(button: ButtonGoal, template: string): GoalPage[] {
	const groups = new Map<string, Set<string>>();
	for (const location of button.locations) {
		if (location.template !== template) continue;
		const articles = groups.get(location.page) ?? new Set<string>();
		if (location.article) articles.add(location.article);
		groups.set(location.page, articles);
	}
	if (groups.size === 0) groups.set(button.route || '(layout)', new Set<string>());
	return Array.from(groups, ([path, articles]) =>
		path === '(layout)'
			? { scope: 'sitewide', label: 'Весь сайт', articles: [...articles] }
			: { scope: 'route', label: pageNames[path] || 'Страница', path, articles: [...articles] }
	);
}

export function goalsForTemplate(template: string, domain = ''): GoalDefinition[] {
	const templateButtons = buttons.filter((button) => button.templates.includes(template));
	const names = buttonNames(templateButtons, template);
	const implemented: GoalDefinition[] = templateButtons.map((button, index) => ({
		id: templateGoalName(template, button.id),
		name: names[index],
		type: 'click',
		status: 'implemented',
		priority: button.action === 'submit_click' ? 'high' : 'medium',
		description: button.mock
			? 'Демонстрационная форма. Серверная отправка не реализована.'
			: undefined,
		eventName: templateGoalName(template, button.id),
		condition:
			button.action === 'submit_click'
				? 'Нажатие кнопки отправки. Не подтверждает валидацию или приём данных сервером.'
				: 'Нажатие отмеченной кнопки.',
		pages: pagesForButton(button, template),
		buttonLabel: button.label,
		selector:
			'baseId' in button
				? `[data-metrika-goal="${button.baseId}"][data-goal-variant="${button.variant}"]`
				: `[data-metrika-goal="${button.id}"]`
	}));
	const acceptedForms: GoalDefinition[] = formGoals
		.filter((form) => form.template === template)
		.map(({ eventName, label, button }) => ({
			id: eventName,
			eventName,
			name: `Форма отправлена — ${label}`,
			type: formAcceptedEvent,
			status: 'implemented',
			priority: 'high',
			condition:
				'Посетитель инициировал отправку. Сервер сохранил заявку и подтвердил проверку антибота.',
			pages: pagesForButton(button, template)
		}));
	const { ctas, galleries } = behaviorScenarios(template, domain);
	return [
		...implemented,
		...acceptedForms,
		...ctas.map(ctaBehaviorGoal),
		...galleries.map(galleryBehaviorGoal),
		...(template === 'Promo-2' ? Object.values(promo2Interest) : template === 'Promo-1' ? Object.values(promo1Interest) : []).map(scenario => interestGoal(scenario, 'implemented')),
		...(template === 'Promo-1' ? catalogDrafts.map(scenario => interestGoal(scenario, 'draft')) : []),
		...(template === 'Promo-1' ? goalDefinitions.filter((goal) => goal.type === 'compound') : [])
	];
}

function interestGoal(
	{ id, name, pages, steps }: typeof promo1Interest.glass,
	status: GoalDefinition['status']
): GoalDefinition {
	const routes = new Map<string, GoalDefinition['pages'][number]>();
	for (const { path, page, articles } of pages) {
		const previous = routes.get(path);
		routes.set(path, {
			scope: 'route',
			label: page,
			path,
			articles: [...new Set([...(previous?.articles ?? []), ...articles])]
		});
	}
	return {
		id,
		eventName: id,
		name: name + ' (JS)',
		type: 'compound',
		status,
		priority: 'medium',
		condition: steps.join(' → '),
		dependsOn: steps,
		pages: [...routes.values()]
	};
}

function ctaBehaviorGoal(scenario: CtaScenario): GoalDefinition {
	return {
		id: scenario.id,
		name: `${scenario.name} (JS)`,
		type: 'compound',
		status: 'implemented',
		priority: 'high',
		eventName: scenario.id,
		condition: `Просмотр страницы, прокрутка до ${scrollPercent}% доступной глубины и затем действие на этой же странице — ${scenario.action.toLowerCase()}.`,
		pages: scenario.pages.map(({ page, path, articles }) => ({
			scope: 'route',
			label: page,
			path,
			articles
		})),
		dependsOn: [
			scenario.pages.length === 1
				? `Просмотр страницы «${scenario.pages[0].page}»`
				: 'Просмотр одной из указанных страниц',
			`Прокрутка до ${scrollPercent}%`,
			scenario.action
		]
	};
}

function galleryBehaviorGoal(scenario: GalleryScenario): GoalDefinition {
	const thumbnails = scenario.interaction === 'thumbnail';
	const afterNavigation = scenario.interaction === 'rail-after-navigation';
	return {
		id: scenario.id,
		name: `${scenario.name} (JS)`,
		type: 'compound',
		status: 'implemented',
		priority: 'medium',
		eventName: scenario.id,
		condition: afterNavigation
			? 'Посетитель переходит с другой страницы сайта в раздел кухонь или шкафов и гардеробных, прокручивает страницу вниз до галереи и вручную листает её или открывает фотографию.'
			: thumbnails
				? 'Посетитель прокручивает страницу до галереи, выбирает другую фотографию по миниатюре и открывает её.'
				: 'Посетитель начинает просмотр с этой страницы, прокручивает её до галереи, вручную листает галерею и открывает фотографию. При переходе с другой страницы сайта действует отдельная цель.',
		pages: scenario.pages.map(({ page, path, articles }) => ({
			scope: 'route',
			label: page,
			path,
			articles
		})),
		dependsOn: afterNavigation
			? [
					'Переход с другой страницы сайта в раздел кухонь или шкафов и гардеробных',
					'Прокрутка страницы вниз до галереи',
					'Ручное листание галереи или открытие фотографии'
				]
			: [
					thumbnails
						? `Просмотр страницы «${scenario.pages[0].page}»`
						: `Прямой вход или переход с другого сайта на страницу «${scenario.pages[0].page}»`,
					'Прокрутка страницы до галереи',
					thumbnails ? 'Выбор другой фотографии' : 'Ручное листание галереи',
					'Открытие фотографии'
				]
	};
}
