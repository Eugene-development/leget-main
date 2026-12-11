type Page = { path: string; page: string; articles: string[] };
function route(path: string, page: string, ...articles: string[]): Page {
	return { path, page, articles };
}

const category = route('/mebel/{category}', 'Категория мебели', '1.17.3.1');
const project = route('/mebel/{category}/{project}', 'Проект мебели', '1.18.2.1');
const similar = route(project.path, project.page, '1.18.4.1');
const feed = route('/projects', 'Проекты', '1.26.1.1', '1.26.2.1', '1.26.2.2');
const favorites = route('/favorites', 'Избранное', '1.33.1.1');
const glass = route('/steklo-i-zerkala', 'Стекло и зеркала', '1.34.1.1');

function scenario(key: string, name: string, pages: Page[], ...steps: string[]) {
	return { id: 'promo_1_behavior_' + key, name, pages, steps };
}
function transition(key: string, name: string, sources: Page[], destination: Page, step: string) {
	return { ...scenario(key, name, [...sources, destination], step, 'Открылась публичная страница в текущей вкладке'), sources, destination };
}

export const catalogTransitions = {
	project: transition('project_opened', 'Открыл мебельный проект', [category, feed, similar], project, 'Выбрал проект в категории, ленте или похожих проектах'),
	countertop: transition('countertop_brand_opened', 'Открыл бренд столешниц', [
		route('/stoleshnica', 'Столешницы', '1.19.1.1', '1.19.8.1'),
		route('/stoleshnica/{material}', 'Материал столешницы', '1.29.1.1', '1.29.3.1'), project
	], route('/stoleshnica/{material}/{brand}', 'Бренд столешниц', '1.30.2.1'), 'Выбрал бренд в каталоге, на странице материала или по тегу проекта'),
	appliance: transition('appliance_brand_opened', 'Открыл бренд бытовой техники', [
		route('/bytovaya-tehnika', 'Бытовая техника', '1.20.1.1', '1.20.3.1'), project
	], route('/bytovaya-tehnika/{brand}', 'Бренд бытовой техники', '1.28.2.1'), 'Выбрал бренд в каталоге или по тегу проекта'),
	plumbing: transition('plumbing_brand_opened', 'Открыл бренд сантехники', [
		route('/santehnika', 'Сантехника', '1.21.1.1', '1.21.3.1'), project
	], route('/santehnika/{brand}', 'Бренд сантехники', '1.31.2.1'), 'Выбрал бренд в каталоге или по тегу проекта'),
	hardware: transition('hardware_shop_opened', 'Открыл магазин фурнитуры', [
		route('/furnitura', 'Фурнитура', '1.22.1.1', '1.22.3.1')
	], route('/furnitura/{shop}', 'Магазин фурнитуры', '1.36.2.1'), 'Выбрал магазин в каталоге фурнитуры')
};

export const promo1Interest = {
	...catalogTransitions,
	glass: scenario('glass_request_started', 'Начал описывать изделие из стекла или зеркала', [glass], 'Вручную ввёл текст в описание изделия'),
	favorite: scenario('project_favorited', 'Сохранил мебельный проект', [category, feed, project, favorites], 'Добавил проект в избранное', 'Браузер сохранил проект'),
	revisit: scenario('favorite_project_revisited', 'Вернулся к сохранённому проекту', [favorites, project], 'Сохранил проект в предыдущем визите', 'Из избранного открыл тот же проект после перерыва в активности от 30 минут'),
	model: scenario('project_3d_viewed', 'Посмотрел проект в 3D', [route(project.path, project.page, '1.18.6.1')], 'Запустил просмотр 3D', 'Модель загрузилась и окно открылось')
};

export const catalogDrafts = [
	['lighting', 'Освещение', '/osveshchenie', '1.35.3.1'],
	['door', 'Двери', '/dveri', '1.38.3.1'],
	['window', 'Окна', '/okna', '1.40.3.1'],
	['tile', 'Плитка', '/plitka', '1.23.3.1']
].map(([key, name, path, article]) => scenario(key + '_brand_opened', name + ' — переход к бренду', [route(path, name, article)], 'После публикации рубрики и страниц брендов: переход из каталога на действующую страницу бренда'));
