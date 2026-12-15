import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import ts from 'typescript';
const registry = JSON.parse(
	readFileSync(new URL('../src/lib/yandex-direct/button-goals.json', import.meta.url))
);
const source = readFileSync(
	new URL('../src/lib/yandex-direct/tracking.ts', import.meta.url),
	'utf8'
).replace(
	"import buttonGoals from './button-goals.json';",
	`const buttonGoals = ${JSON.stringify(registry)};`
);
const { outputText } = ts.transpileModule(source, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
});
const { installGoalTracking, templateGoalName } = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const behaviorSource = readFileSync(
	new URL('../src/lib/yandex-direct/site-behavior.ts', import.meta.url),
	'utf8'
);
const stripImports = (source) => source.replace(/^import [^;]+;\n/gm, '');
const formGoalsSource = ['utils/service-order-form-id.ts', 'yandex-direct/form-goals.ts']
	.map((file) => stripImports(readFileSync(new URL('../src/lib/' + file, import.meta.url), 'utf8')))
	.join('\n');
const goalDefinitionsSource = readFileSync(
	new URL('../src/lib/yandex-direct/goals.ts', import.meta.url),
	'utf8'
)
	.replace("import { promo1Interest, catalogDrafts } from './promo1-interest';", readFileSync(new URL('../src/lib/yandex-direct/promo1-interest.ts', import.meta.url), 'utf8'))
	.replace(
		"import buttons from './button-goals.json';",
		`const buttons = ${JSON.stringify(registry)};`
	)
	.replace(
		"import { formAcceptedEvent } from '../utils/form-submission';",
		"const formAcceptedEvent = 'form_accepted';"
	)
	.replace("import { formGoals } from './form-goals';", '')
	.replace(/import \{[^}]+\} from '\.\/site-behavior';/, stripImports(behaviorSource))
	.replace(
		"import { templateGoalName } from './tracking';",
		`const templateGoalName = ${templateGoalName};`
	);
const goalDefinitionsJs = ts.transpileModule(goalDefinitionsSource + '\n' + formGoalsSource, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
}).outputText;
const { goalTemplates, goalsForTemplate, formGoals, formGoalForReceipt } = await import(
	`data:text/javascript;base64,${Buffer.from(goalDefinitionsJs).toString('base64')}`
);
for (const template of goalTemplates) {
	const definitions = goalsForTemplate(template);
	const accepted = definitions.filter((goal) => goal.type === 'form_accepted');
	assert.equal(
		accepted.length,
		{ 'Promo-1': 25, 'Promo-2': 16, 'Promo-3': 4, Test: 0 }[template],
		template
	);
	assert.equal(new Set(accepted.map((goal) => goal.eventName)).size, accepted.length, template);
	assert.ok(accepted.every((goal) => goal.status === 'implemented'));
	assert.ok(accepted.every((goal) => goal.condition.includes('антибота')));
	assert.ok(
		accepted.every((goal) =>
			goal.eventName.startsWith(templateGoalName(template, 'form_accepted_'))
		)
	);
	const goals = definitions.filter((goal) => goal.type === 'click');
	assert.equal(new Set(goals.map((goal) => goal.name)).size, goals.length, template);
	for (const goal of goals) {
		const locations = goal.pages.flatMap((page) => {
			const slug = page.scope === 'sitewide' ? 'весь сайт' : page.path.slice(1) || 'home';
			return (page.articles?.length ? page.articles : ['без артикула']).map((article) => ({
				prefix: `${slug}-`,
				suffix: `-${article}`
			}));
		});
		assert.ok(goal.name.length <= 255, goal.name);
		assert.ok(
			locations.some(({ prefix, suffix }) => {
				if (!goal.name.startsWith(prefix) || !goal.name.endsWith(suffix)) return false;
				const action = goal.name.slice(prefix.length, -suffix.length);
				return /\p{Script=Cyrillic}/u.test(action) && !/\p{Script=Latin}/u.test(action);
			}),
			goal.name
		);
	}
}
assert.equal(
	new Set(formGoals.map(({ template, formId }) => `${template}:${formId}`)).size,
	formGoals.length
);
assert.equal(formGoalForReceipt('Promo-2', 'promo2-contact'), 'promo_2_form_accepted_contact');
assert.equal(
	formGoalForReceipt('Promo-2', 'promo2-modal-estimate'),
	'promo_2_form_accepted_modal_estimate'
);
assert.equal(
	formGoalForReceipt('Promo-2', 'promo2-modal-kitchen-render'),
	'promo_2_form_accepted_modal_kitchen_render'
);
assert.equal(formGoalForReceipt('Promo-2', 'promo1-contact'), undefined);
assert.equal(formGoalForReceipt('Promo-2', 'order-question'), undefined);
const promo1Behavior = goalsForTemplate('Promo-1', 'one.example').filter(
	({ status, type }) => status === 'implemented' && type === 'compound'
);
assert.deepEqual(
	promo1Behavior.map(({ eventName }) => eventName),
	[
		'promo_1_behavior_home',
		'promo_1_behavior_furniture',
		'promo_1_behavior_countertops',
		'promo_1_behavior_appliances',
		'promo_1_behavior_plumbing',
		'promo_1_behavior_project_gallery',
		...['project_opened','countertop_brand_opened','appliance_brand_opened','plumbing_brand_opened','hardware_shop_opened','glass_request_started','project_favorited','favorite_project_revisited','project_3d_viewed'].map(suffix => 'promo_1_behavior_' + suffix)
	]
);
assert.ok(
	promo1Behavior.every(
		({ pages }) => pages.length && pages.every(({ articles }) => articles.length)
	)
);
for (const { pages, eventName } of promo1Behavior)
	assert.equal(new Set(pages.map(({ path }) => path)).size, pages.length, eventName);
const projectOpened = promo1Behavior.find(
	({ eventName }) => eventName === 'promo_1_behavior_project_opened'
);
assert.deepEqual(
	new Set(projectOpened.pages.find(({ path }) => path === '/mebel/{category}/{project}').articles),
	new Set(['1.18.2.1', '1.18.4.1'])
);
assert.deepEqual(goalsForTemplate('Promo-1').filter(g => g.status === 'draft' && g.id.startsWith('promo_1_behavior_')).map(g => g.id),
	['lighting','door','window','tile'].map(r => 'promo_1_behavior_' + r + '_brand_opened'));
for (const source of new Set(formGoals.map(({ button }) => button.source))) {
	const file = readFileSync(new URL('../src/lib/components/' + source, import.meta.url), 'utf8');
	const { fragment } = parse(file, { modern: true });
	const controls = new Set(
		formGoals
			.filter(({ button }) => button.source === source)
			.map(({ button }) => button.baseId ?? button.id)
	);
	function inspect(node, protectedForm = false) {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) {
			node.forEach((child) => inspect(child, protectedForm));
			return;
		}
		if (node.type === 'RegularElement' && node.name === 'form') {
			protectedForm = node.attributes.some(
				(attribute) => attribute.type === 'UseDirective' && attribute.name === 'verifyForm'
			);
		}
		const goal = node.attributes?.find((attribute) => attribute.name === 'data-metrika-goal')
			?.value?.[0]?.data;
		if (controls.has(goal)) {
			assert.ok(protectedForm, `${source}: ${goal} needs the form verification action`);
			controls.delete(goal);
		}
		Object.values(node).forEach((child) => inspect(child, protectedForm));
	}
	inspect(fragment);
	assert.deepEqual([...controls], [], source);
}
const aboutGoals = new Map(goalsForTemplate('Promo-2').map((goal) => [goal.eventName, goal.name]));
assert.equal(
	aboutGoals.get('promo_2_request_modal_close_design_project'),
	'about-закрытие формы-2.2.7.1'
);
assert.equal(
	aboutGoals.get('promo_2_request_modal_success_close_design_project'),
	'about-закрытие подтверждения заявки-2.2.7.1'
);

class TestElement {
	constructor(goal, parent = null) {
		this.dataset = goal ? { metrikaGoal: goal } : {};
		this.parent = parent;
	}
	closest(selector) {
		if (selector === '[inert]') return this.inert || this.parent?.closest(selector);
		return this.dataset.metrikaGoal ? this : this.parent?.closest(selector);
	}
	matches() {
		return this.disabled ?? false;
	}
}
globalThis.Element = TestElement;
const listeners = new Set();
const doc = {
	addEventListener: (type, fn, capture) => {
		assert.equal(type, 'click');
		assert.equal(capture, true);
		listeners.add(fn);
	},
	removeEventListener: (_type, fn) => listeners.delete(fn)
};
let config = { counterId: '123', template: 'Promo-1', enabled: true };
const calls = [];
const remove = installGoalTracking(
	doc,
	() => config,
	(...args) => calls.push(args)
);
const shared = registry.find(
	(goal) => goal.templates.includes('Promo-2') && goal.templates.includes('Promo-1')
);
const button = new TestElement(shared.id);
const svg = new TestElement(null, button);
const click = (target = svg) => [...listeners].forEach((listener) => listener({ target }));
click();
assert.deepEqual(calls.pop(), [123, 'reachGoal', templateGoalName('Promo-1', shared.id)]);
config = { ...config, counterId: '456', template: 'Promo-2' };
click();
assert.deepEqual(calls.pop(), [456, 'reachGoal', templateGoalName('Promo-2', shared.id)]);
button.disabled = true;
click();
button.disabled = false;
button.inert = true;
click();
button.inert = false;
config.enabled = false;
click();
config.enabled = true;
config.counterId = null;
click();
config.counterId = '123';
click(new TestElement('unregistered'));
click(
	new TestElement(
		registry.find((goal) => goal.templates.length === 1 && goal.templates[0] === 'Promo-1').id
	)
);
click(null);
assert.equal(calls.length, 0);
remove();
click();
assert.equal(calls.length, 0);
assert.equal(listeners.size, 0);
const removeThrowing = installGoalTracking(
	doc,
	() => config,
	() => {
		throw new Error('blocked analytics');
	}
);
assert.doesNotThrow(() => click());
removeThrowing();
const ids = registry.flatMap((goal) =>
	goal.templates.map((template) => templateGoalName(template, goal.id))
);
assert.equal(new Set(ids).size, ids.length);
assert.ok(ids.every((id) => /^[a-z0-9_]+$/.test(id) && id.length < 255));

config = { counterId: '123', template: 'Promo-1', enabled: true };
const removeVariants = installGoalTracking(
	doc,
	() => config,
	(...args) => calls.push(args)
);
for (const goal of registry.filter((goal) => goal.baseId)) {
	config.template = goal.templates[0];
	const variantButton = new TestElement(goal.baseId);
	variantButton.dataset.goalVariant = goal.variant;
	click(new TestElement(null, variantButton));
	assert.deepEqual(
		calls.splice(0),
		[[123, 'reachGoal', templateGoalName(config.template, goal.id)]],
		'one event per variant click'
	);
	variantButton.dataset.goalVariant = 'unregistered-sensitive-value';
	click(variantButton);
	delete variantButton.dataset.goalVariant;
	click(variantButton);
	assert.equal(calls.length, 0, 'missing/unknown variants must never reach analytics');
}
config.template = 'Promo-1';
for (const id of ['mebel_project_model_open', 'mebel_project_model_close']) {
	const goal = registry.find((goal) => goal.id === id);
	assert.ok(goal, `missing 3D goal: ${id}`);
	assert.ok(
		goal.locations.some(
			(location) =>
				location.article === '1.18.6.1' && location.page === '/mebel/{category}/{project}'
		)
	);
	const modelButton = new TestElement(id);
	click(modelButton);
	assert.deepEqual(
		calls.splice(0),
		[[123, 'reachGoal', templateGoalName('Promo-1', id)]],
		'one event per 3D control click'
	);
	modelButton.disabled = true;
	click(modelButton);
	assert.equal(calls.length, 0, 'disabled loading button must not create a second event');
}
removeVariants();
const heroGoals = registry.filter(
	(goal) => goal.baseId === 'pages_services_shared_serviceheroform_submit_click_1'
);
assert.equal(heroGoals.length, 5);
for (const goal of heroGoals) {
	assert.ok(goal.locations.length > 0, `${goal.id}: location missing`);
	assert.ok(goal.locations.every((location) => location.page === '/' + goal.variant));
}
const sidebarGoals = registry.filter((goal) => goal.source.endsWith('/CatalogSidebar.svelte'));
const configuredVariants = JSON.parse(
	readFileSync(new URL('./goal-variants.json', import.meta.url))
);
assert.deepEqual(
	new Set(sidebarGoals.map((goal) => goal.variant)),
	new Set(
		configuredVariants['templates/Promo-1/pages/_shared/CatalogSidebar.svelte'].map(
			(variant) => variant.value
		)
	)
);
for (const goal of sidebarGoals)
	assert.ok(goal.locations.every((location) => location.page.startsWith('/' + goal.variant)));
console.log(
	'PASS: per-form and per-rubric goals, no duplicate events, no unregistered context, accurate service locations.'
);
console.log(
	'PASS: nested targets, template/counter switching, disabled/inert/editor/no-counter, unknown/wrong-template goals, cleanup, exception isolation, unique IDs.'
);

for (const goal of registry.filter(
	(goal) => goal.source === 'templates/Promo-2/forms/RequestModal.svelte'
)) {
	assert.deepEqual(goal.templates, ['Promo-2']);
	assert.ok(goal.locations.length > 0, `${goal.id}: missing callers`);
	assert.ok(goal.locations.every((location) => location.template === 'Promo-2'));
}

const behavior = (template, domain) =>
	goalsForTemplate(template, domain).filter(
		(goal) => goal.type === 'compound' && goal.status === 'implemented'
	);
const promo2Behavior = behavior('Promo-2', 'other.test');
assert.equal(promo2Behavior.length, 5);
const [navigationGallery] = promo2Behavior;
assert.equal(navigationGallery.eventName, 'promo_2_behavior_gallery_after_navigation');
assert.deepEqual(
	navigationGallery.pages.map(({ path, articles }) => [path, articles]),
	[
		['/kitchens', ['2.9.2.1']],
		['/wardrobes', ['2.10.2.1']]
	]
);
assert.match(navigationGallery.dependsOn[2], /или открытие фотографии/);
assert.deepEqual(behavior('Promo-1', 'mebelzov.com'), promo1Behavior);
const zov = behavior('Promo-2', 'mebelzov.com');
assert.deepEqual(zov.slice(5), promo2Behavior);
assert.deepEqual(
	zov.slice(0, 5).map((goal) => [goal.pages[0].path, goal.eventName, goal.dependsOn.length]),
	[
		['/', 'promo_2_zov_furniture', 3],
		['/kitchens', 'promo_2_zov_kitchens', 3],
		['/wardrobes', 'promo_2_zov_wardrobes', 3],
		['/kitchens', 'promo_2_zov_kitchens_gallery', 4],
		['/wardrobes', 'promo_2_zov_wardrobes_gallery', 4]
	]
);
assert.deepEqual(behavior('Promo-2', 'www.mebelzov.com'), zov);
for (const goal of zov.slice(3, 5))
	assert.match(goal.dependsOn[0], /Прямой вход или переход с другого сайта/);
for (const goal of zov) {
	assert.equal(goal.id, goal.eventName);
	assert.match(goal.name, /\(JS\)$/);
	assert.ok(!('steps' in goal));
}
