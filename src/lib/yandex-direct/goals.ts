import { templateGoalName } from './tracking';
import { promo1Interest, catalogDrafts } from './promo1-interest';
import buttons from './button-goals.json';
import { formAcceptedEvent } from '../utils/form-submission';
import { formGoals } from './form-goals';
import {
	behaviorScenarios,
	ctaStep,
	photoStep,
	promo2Interest,
	scrollPercent,
	type CtaScenario,
	type GalleryScenario
} from './site-behavior';

export type GoalType = 'compound' | typeof formAcceptedEvent;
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
	formId?: string;
	id: string;
	name: string;
	type: GoalType;
	status: 'draft' | 'implemented';
	priority: GoalPriority;
	description?: string;
	eventName: string;
	condition: string;
	pages: GoalPage[];
	dependsOn?: string[];
}

/**
 * Проект карты целей. Эти записи описывают будущий контракт аналитики, но сами
 * цели в Яндекс Метрике/Директе пока не создают и события на сайте не отправляют.
 */
export const goalDefinitions: GoalDefinition[] = [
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
		dependsOn: ['Нажатие на телефон или коммерческую кнопку', 'Глубина просмотра ≥ 2']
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

// Only for locating previously published button events. Never add them to the creation queue.
export function legacyButtonEvents(template: string) {
	return new Set(buttons.filter((button) => button.templates.includes(template))
		.map((button) => templateGoalName(template, button.id)));
}

export function creationQueue(goals: GoalDefinition[]) {
	const rank = { [formAcceptedEvent]: 0, compound: 1 };
	return goals.filter((goal) => goal.status === 'implemented').sort((a, b) => rank[a.type] - rank[b.type]);
}

export function goalsForTemplate(template: string, domain = ''): GoalDefinition[] {
	const acceptedForms: GoalDefinition[] = formGoals
		.filter((form) => form.template === template)
		.map(({ formId, eventName, label, button }) => ({
			formId,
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
		...acceptedForms,
		...ctas.map(ctaBehaviorGoal),
		...galleries.map(galleryBehaviorGoal),
		...(template === 'Promo-2' ? Object.values(promo2Interest) : template === 'Promo-1' ? Object.values(promo1Interest) : []).map(scenario => interestGoal(scenario, 'implemented')),
		...(template === 'Promo-1' ? catalogDrafts.map(scenario => interestGoal(scenario, 'draft')) : []),
		...(template === 'Promo-1' ? goalDefinitions : [])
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
	const depth = scenario.id.startsWith('promo_2_zov_') ? ctaStep : `Прокрутка до ${scrollPercent}%`;
	return {
		id: scenario.id,
		name: `${scenario.name} (JS)`,
		type: 'compound',
		status: 'implemented',
		priority: 'high',
		eventName: scenario.id,
		condition: `${depth}. Затем действие на этой же странице — ${scenario.action.toLowerCase()}.`,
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
			depth,
			scenario.action
		]
	};
}

function galleryBehaviorGoal(scenario: GalleryScenario): GoalDefinition {
	const viewed = photoStep + ' и закрыл его';
	const manual = 'Ручное листание галереи от 32 пикселей';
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
			? `Переход с другой страницы сайта → прокрутка вниз до галереи → ${manual} (если лента прокручивается) → ${viewed}.`
			: thumbnails
				? 'Посетитель прокручивает страницу до галереи, выбирает другую фотографию по миниатюре и открывает её.'
				: `Прямой или внешний вход → прокрутка до галереи → ${manual} → ${viewed}.`,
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
					manual + ' (если лента прокручивается)',
					viewed
				]
			: [
					thumbnails
						? `Просмотр страницы «${scenario.pages[0].page}»`
						: `Прямой вход или переход с другого сайта на страницу «${scenario.pages[0].page}»`,
					'Прокрутка страницы до галереи',
					thumbnails ? 'Выбор другой фотографии' : manual,
					thumbnails ? 'Открытие фотографии' : viewed
				]
	};
}
