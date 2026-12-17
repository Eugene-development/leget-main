import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { parse } from 'svelte/compiler';
import ts from 'typescript';
import { loadServerModule } from './test-server-module.mjs';

const component = readFileSync(
	new URL('../src/lib/components/SiteAnalytics.svelte', import.meta.url),
	'utf8'
);
const script = parse(component).instance.content;
const tracking = readFileSync(
	new URL('../src/lib/yandex-direct/tracking.ts', import.meta.url),
	'utf8'
);
const behavior = readFileSync(
	new URL('../src/lib/yandex-direct/site-behavior.ts', import.meta.url),
	'utf8'
);
const goals = JSON.parse(
	readFileSync(new URL('../src/lib/yandex-direct/button-goals.json', import.meta.url), 'utf8')
);
const analytics = loadServerModule(
	new URL('../src/lib/site-settings/analytics.ts', import.meta.url),
	{}
);

test('settings summary distinguishes persisted counters from unsaved changes', () => {
	const status = analytics.analyticsSettingsStatus;
	assert.equal(status('12345678', '12345678', 'yandex'), 'Подключена');
	assert.equal(status('', '', 'yandex'), 'Отключена');
	assert.equal(status('12345678', '', 'yandex'), 'Будет подключена после сохранения');
	assert.equal(status('87654321', '12345678', 'yandex'), 'Будет подключена после сохранения');
	assert.equal(status('', '12345678', 'yandex'), 'Будет отключена после сохранения');
	assert.equal(status(' 12345678 ', '12345678', 'yandex'), 'Подключена');
	assert.equal(status('invalid', '12345678', 'yandex'), 'Некорректный ID');
	assert.equal(status('g-test1234', 'G-TEST1234', 'google'), 'Подключён');
	assert.equal(status('', '', 'google'), 'Отключён');
	assert.equal(status('G-TEST1234', '', 'google'), 'Будет подключён после сохранения');
	assert.equal(status('', 'G-TEST1234', 'google'), 'Будет отключён после сохранения');
	assert.equal(status('invalid', '', 'google'), 'Некорректный ID');
	// Failed saves retain the persisted baseline; successful saves return the new baseline from load.
	assert.equal(status('87654321', '12345678', 'yandex'), 'Будет подключена после сохранения');
	assert.equal(status('87654321', '87654321', 'yandex'), 'Подключена');
});
const lifecycle = loadServerModule(
	new URL('../src/lib/growth/analytics-lifecycle.ts', import.meta.url),
	{}
);
const visits = loadServerModule(new URL('../src/lib/antibot/visit-gate.ts', import.meta.url), {});
const engagement = loadServerModule(
	new URL('../src/lib/antibot/engagement.ts', import.meta.url),
	{}
);

class Button {
	constructor(id) {
		this.dataset = { metrikaGoal: id };
	}
	closest(selector) {
		return selector === '[data-metrika-goal]' ? this : null;
	}
	matches() {
		return false;
	}
}

// Execute the actual component script; only Svelte lifecycle and browser surfaces
// are replaced. Each mount models a separate document/domain, with no network hits.
function mount({
	hostname = 'one.example',
	templateId = 1,
	directSite = false,
	enabled = true,
	antibot = false,
	path = '/',
	referrer = 'https://search.example/',
	navigationType = 'navigate',
	data = { yandexMetrica: '12345678', googleAnalytics: 'G-ONE12345' },
	target = {}
} = {}) {
	const mounts = [],
		effects = [],
		navigations = [],
		scripts = [],
		clicks = new Set(),
		listeners = new Map(),
		destroys = [],
		before = [];
	let time = 0;
	const timers = new Map();
	let timerId = 0;
	let galleryRail;
	const doc = {
		querySelector: () => galleryRail,
		visibilityState: 'visible',
		scrollingElement: { scrollTop: 0, scrollHeight: 2000, clientHeight: 1000 },
		referrer,
		getElementById: (id) => scripts.find((script) => script.id === id),
		createElement: () => ({}),
		head: { appendChild: (script) => scripts.push(script) },
		addEventListener: (type, fn) => {
			if (!listeners.has(type)) listeners.set(type, new Set());
			listeners.get(type).add(fn);
			if (type === 'click') clicks.add(fn);
		},
		removeEventListener: (type, fn) => {
			listeners.get(type)?.delete(fn);
			clicks.delete(fn);
		}
	};
	const gate = visits.createVisitGate(doc, {
		now: () => time,
		set: (fn, ms) => {
			timers.set(++timerId, { fn, at: time + ms });
			return timerId;
		},
		clear: (id) => timers.delete(id)
	});
	const site = { templateId };
	const renderedPage = { licenseId: 'site-1', requestedSlug: path.split("?")[0] };
	const page = {
		status: 200,
		data: directSite ? { site } : { pageData: { site, page: renderedPage } },
		url: new URL(path, `https://${hostname}`)
	};
	target.performance = { getEntriesByType: () => [{ type: navigationType }] };
	const context = vm.createContext({
		window: target,
		Event,
		Date: class extends Date {
			static now() {
				return 10000000 + time;
			}
		},
		AbortController,
		URL,
		Element: Button,
		document: doc,
		$props: () => ({ data, enabled }),
		$derived: (value) => value,
		$effect: (fn) => effects.push(fn)
	});
	function evaluate(source, dependencies) {
		const { outputText } = ts.transpileModule(source, {
			compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
		});
		const module = { exports: {} };
		vm.runInContext(`(function(require, module, exports) { ${outputText}\n})`, context)(
			(name) => {
				assert.ok(Object.hasOwn(dependencies, name), name);
				return dependencies[name];
			},
			module,
			module.exports
		);
		return module.exports;
	}

	const trackingModule = evaluate(tracking, { './button-goals.json': goals });
	const source = (path) => readFileSync(new URL('../src/lib/' + path, import.meta.url), 'utf8');
	const zov = evaluate(behavior, { './button-goals.json': goals, './promo1-interest': evaluate(source('yandex-direct/promo1-interest.ts'), {}) });
	const favorites = evaluate(source('utils/favorites.ts'), {});
	const formGoals = evaluate(source('yandex-direct/form-goals.ts'), {
		'./button-goals.json': goals,
		'../utils/service-order-form-id': evaluate(source('utils/service-order-form-id.ts'), {}),
		'./tracking': trackingModule
	});
	evaluate(component.slice(script.start, script.end), {
		svelte: { onMount: (fn) => mounts.push(fn), onDestroy: (fn) => destroys.push(fn) },
		'$env/dynamic/public': { env: { PUBLIC_ANTIBOT_ENABLED: String(antibot) } },
		'$lib/antibot/visit-gate': { documentVisitGate: () => gate },
		'$lib/antibot/engagement': {
			...engagement,
			documentEngagementBudget: () =>
				engagement.createEngagementBudget(
					() => undefined,
					() => time
				),
			checkEngagement: (_template, goal, signal) =>
				target.checkEngagement?.(signal, goal) ?? Promise.resolve(true)
		},
		'$app/environment': { browser: true },
		'$app/state': { page },
		'$app/navigation': {
			afterNavigate: (fn) => navigations.push(fn),
			beforeNavigate: (fn) => before.push(fn)
		},
		'$lib/growth/lead-id': { startLead() {}, stopLead() {} },
		'$lib/utils/favorites': favorites,
		'$lib/site-settings/analytics': analytics,
		'$lib/growth/analytics-lifecycle': lifecycle,
		'$lib/yandex-direct/tracking': trackingModule,
		'$lib/yandex-direct/form-goals': formGoals,
		'$lib/yandex-direct/site-behavior': zov,
		'$lib/utils/form-submission': {
			formAcceptedEvent: 'form_accepted',
			onFormAccepted(listener) {
				const accepted = ({ detail: { formId, ...receipt } }) => listener(formId, receipt);
				doc.addEventListener('form_accepted', accepted);
				return () => doc.removeEventListener('form_accepted', accepted);
			}
		}
	});
	mounts.forEach((fn) => {
		const cleanup = fn();
		if (cleanup) destroys.push(cleanup);
	});
	const sync = () => {
		effects.forEach((fn) => fn());
		navigations.forEach((fn) => fn());
	};
	sync();
	return {
		target,
		scripts,
		page,
		sync,
		doc,
		gate,
		navigate(path, event = { type: 'click', isTrusted: true }, type = 'link', commit = () => {}) {
			const from = { url: page.url };
			const to = { url: new URL(path, page.url) };
			let cancelled = false;
			if (event.target?.dataset?.catalogLink || event.target?.dataset?.galleryDestination !== undefined)
				before.forEach((fn) => fn({ type, event, from, to, cancel: () => (cancelled = true) }));
			if (cancelled) return;
			page.url = to.url;
			renderedPage.requestedSlug = to.url.pathname;
			commit(renderedPage);
			doc.scrollingElement.scrollTop = 0;
			navigations.forEach((fn) => fn({ type, event, from, to }));
		},
		advance(ms) {
			time += ms;
			for (const [id, timer] of timers)
				if (timer.at <= time) {
					timers.delete(id);
					timer.fn();
				}
		},
		event: (type, isTrusted = true, extra = {}) =>
			listeners
				.get(type)
				?.forEach((fn) => fn({ type, isTrusted, timeStamp: time, target: doc, ...extra })),
		interest(action, id, isTrusted = true) {
			const target = Object.assign(new Button(), { ownerDocument: doc, isConnected: true });
			zov.reportPromo2Interest({ type: 'click', isTrusted, target }, action, id);
		},
		catalogAction(event, action) { zov.reportCatalogAction(event, action); },
		favorites,
		projectModel(format) {
			const readComponent = (name, pattern) => {
				const file = source('components/templates/Promo-1/pages/mebel/' + name + '.svelte');
				assert.match(file, pattern);
				const { start, end } = parse(file).instance.content;
				return file.slice(start, end);
			};
			const model = { format, url: `https://models.example/project.${format}` };
			const props = (value) => Object.assign(() => value, { id: () => 'model' });
			const state = (value) => value;
			Object.assign(context, { $state: Object.assign(state, { raw: state }), $bindable: state });
			context.$props = props({ data: { project: { id: '42' } } });
			const { start, ready, fail } = evaluate(
				readComponent('MebelProjectModel', /onready=\{ready\}\s+onclose=\{close\}\s+onerror=\{fail\}/) +
					'\nexport { start, ready, fail };',
				{
					svelte: { tick: async () => {} },
					'./project-model': { readProjectModel: () => model },
					'$lib/utils/page-edit': {},
					'$lib/yandex-direct/site-behavior': zov
				}
			);
			let opened = 0;
			let load;
			let reject;
			doc.body = { style: {} };
			context.$props = props({ model, title: 'Project', onready: ready, onerror: fail });
			context.modal = { isConnected: true, showModal: () => opened++ };
			const { show, mountViewer } = evaluate(
				readComponent('MebelProjectModelDialog', /<HtmlProjectModel[\s\S]*?onready=\{show\}\s+\{onerror\}[\s\S]*?use:mountViewer/) +
					'\ndialog = globalThis.modal; export { show, mountViewer };',
				{
					svelte: { tick: async () => {} },
					'./project-glb-viewer': {
						createGlbViewer(_node, _url, _title, onLoad, onError) {
							load = onLoad;
							reject = onError;
							return { dispose() {} };
						}
					}
				}
			);
			return {
				start: (event) => {
					start(event);
					if (format === 'glb') mountViewer({});
				},
				success: () => format === 'html' ? show() : load(false),
				failure: () => format === 'html' ? fail() : reject(),
				opened: () => opened
			};
		},
		mountGallery() {
			galleryRail = {
				ownerDocument: doc,
				scrollLeft: 0,
				scrollWidth: 1200,
				clientWidth: 600,
				rect: { top: 1000, bottom: 1400, height: 400 },
				getBoundingClientRect() {
					return this.rect;
				}
			};
			const photo = new Button();
			photo.closest = (selector) => (selector === '[data-zov-gallery-rail]' ? galleryRail : null);
			const arrow = new Button();
			arrow.closest = (selector) =>
				({
					button: arrow,
					'[data-zov-gallery-controls]': arrow,
					'[data-zov-gallery]': doc
				})[selector] ?? null;
			return {
				rail: galleryRail,
				photo,
				arrow,
				open(isTrusted = true, id = 'a', savedAt) {
					zov.reportZovGalleryPhotoOpen({
						type: 'click',
						isTrusted,
						timeStamp: time,
						currentTarget: photo
					}, id, savedAt);
				},
				close(id = 'a', isTrusted = true) {
					const dialog = new Button();
					dialog.getAttribute = key => key === 'data-project-photo' ? id : null;
					listeners.get('close')?.forEach(fn => fn({ type: 'close', isTrusted, target: dialog }));
				}
			};
		},
		visibility(state) {
			doc.visibilityState = state;
			listeners.get('visibilitychange')?.forEach((fn) => fn({}));
		},
		leave(path) {
			before.forEach((fn) => fn({ to: { url: new URL(path, page.url) }, willUnload: true }));
		},
		destroy() {
			destroys.forEach((fn) => fn());
		},
		click: (id, isTrusted = true) =>
			clicks.forEach((fn) => fn({ target: new Button(id), isTrusted }))
	};
}

test('each domain queues Google commands in the Arguments format accepted by gtag.js', () => {
	for (const [hostname, googleAnalytics, yandexMetrica] of [
		['one.example', 'G-ONE12345', '12345678'],
		['two.example', 'G-TWO12345', '87654321']
	]) {
		const app = mount({ hostname, data: { googleAnalytics, yandexMetrica } });
		const queue = app.target.dataLayer;
		assert.equal(queue.length, 2, 'effect and afterNavigate must not duplicate initial hits');
		for (const command of queue) {
			assert.equal(Object.prototype.toString.call(command), '[object Arguments]');
			assert.equal(Array.isArray(command), false);
		}
		assert.equal(queue[0][0], 'js');
		assert.equal(queue[1][0], 'config');
		assert.equal(queue[1][1], googleAnalytics);
		assert.equal(queue[1][2].page_location, `https://${hostname}/`);
		assert.ok(
			app.scripts.some(
				(script) => script.src === `https://www.googletagmanager.com/gtag/js?id=${googleAnalytics}`
			)
		);
		assert.equal(app.target.ym.a[1][0], Number(yandexMetrica));
		app.page.url = new URL(`https://${hostname}/about`);
		app.sync();
		assert.equal(queue.length, 3);
		assert.equal(queue[2][1], googleAnalytics);
		assert.equal(queue[2][2].page_location, app.page.url.href);
	}
});

for (const templateId of [1, 2, 3]) {
	test(`Promo-${templateId} standalone clicks never send a goal`, () => {
		const counterId = String(10000000 + templateId);
		const app = mount({ templateId, data: { yandexMetrica: counterId } });
		const goal = goals.find(
			(goal) => !goal.baseId && goal.templates.includes(`Promo-${templateId}`)
		);
		app.click(goal.id);
		const sent = app.target.ym.a.filter((args) => args[1] === 'reachGoal');
		assert.equal(sent.length, 0);
		assert.equal(app.target.ym.a[0][0], Number(counterId));
	});
}

test('form acceptance uses the site template and the engagement gate', async () => {
	const app = mount({ templateId: 2, antibot: true });
	const accept = (formId, goalEligible = true) =>
		app.event('form_accepted', false, {
			detail: { formId, goalEligible, event: { isTrusted: true } }
		});
	accept('promo2-contact', false);
	assert.equal(app.target.ym, undefined);
	app.event('keydown');
	accept('promo2-contact');
	accept('promo2-modal-estimate');
	accept('promo1-contact');
	accept('private unknown form');
	await Promise.resolve();
	assert.deepEqual(
		Array.from(
			app.target.ym.a.filter((args) => args[1] === 'reachGoal'),
			(args) => args[2]
		),
		['promo_2_form_accepted_contact', 'promo_2_form_accepted_modal_estimate']
	);
	app.leave('/admin');
	accept('promo2-contact');
	await Promise.resolve();
	assert.equal(
		app.target.ym.a.some((args) => args[1] === 'reachGoal'),
		false
	);
});

test('paused form is silent only on the configured counter, other receipts still count', async () => {
	for (const antibot of [true,false]) {
		for (const counter of ['123','456']) {
			const data = {yandexMetrica:counter,[analytics.goalPauseKey('123','promo_2_form_accepted_contact')]:true};
			const app = mount({templateId:2,antibot,data});
			app.advance(8000);
			for (const formId of ['promo2-contact','promo2-modal-estimate']) {
				app.event('form_accepted', false, {detail:{formId,goalEligible:true,event:{isTrusted:true}}});
			}
			await Promise.resolve();
			assert.deepEqual(Array.from(app.target.ym.a.filter(a=>a[1]==='reachGoal'),a=>a[2]),
				counter==='123' ? ['promo_2_form_accepted_modal_estimate'] : ['promo_2_form_accepted_contact','promo_2_form_accepted_modal_estimate']);
			app.destroy();
		}
	}
});

test('paused compound scenario remains silent after all steps', async () => {
	const data = {yandexMetrica:'123',[analytics.goalPauseKey('123','promo_3_behavior_service_interest')]:true};
	const app = mount({templateId:3,path:'/services',data,antibot:true});
	app.advance(8000);
	app.event('wheel');
	app.doc.scrollingElement.scrollTop = 400;
	app.event('scroll');
	app.advance(1000);
	app.click('service_cta');
	await new Promise(setImmediate);
	assert.equal(app.target.ym.a.some(a=>a[1]==='reachGoal'),false);
	app.destroy();
});

test('form goals need an eligible receipt and a trusted submit even after the timer', async () => {
	for (const antibot of [true, false]) {
		const app = mount({ templateId: 2, antibot });
		const accept = (formId, goalEligible, submitTrusted) =>
			app.event('form_accepted', false, {
				detail: { formId, goalEligible, event: { isTrusted: submitTrusted } }
			});
		app.advance(8000);
		for (const formId of ['promo2-lead-catcher', 'promo2-modal-estimate']) {
			accept(formId, true, false);
			accept(formId, false, true);
			accept(formId, undefined, true);
		}
		await Promise.resolve();
		assert.equal(
			app.target.ym.a.some((args) => args[1] === 'reachGoal'),
			false
		);
		accept('promo2-lead-catcher', true, true);
		accept('promo2-modal-estimate', true, true);
		await Promise.resolve();
		assert.deepEqual(
			Array.from(
				app.target.ym.a.filter((args) => args[1] === 'reachGoal'),
				(args) => args[2]
			),
			['promo_2_form_accepted_lead_catcher', 'promo_2_form_accepted_modal_estimate']
		);
	}
});

test('calculator and university retain the direct site data contract', () => {
	const app = mount({ templateId: 2, directSite: true });
	const goal = goals.find((goal) => !goal.baseId && goal.templates.includes('Promo-2'));
	app.click(goal.id);
	assert.equal(app.target.ym.a.at(-1)[1], 'hit');
});

test('disabled, private and unconfigured sites do not load analytics scripts', () => {
	for (const options of [
		{ enabled: false },
		{ path: '/crm' },
		{ path: '/?draft=secret' },
		{ data: {} }
	]) {
		const app = mount(options);
		assert.equal(app.scripts.length, 0);
		assert.equal(app.target.dataLayer, undefined);
		assert.equal(app.target.ym, undefined);
	}
});

test('an existing Google tag function and queued commands are preserved', () => {
	const calls = [],
		queued = { event: 'existing' };
	const gtag = (...args) => calls.push(args);
	const app = mount({ target: { gtag, dataLayer: [queued] } });
	assert.equal(app.target.gtag, gtag);
	assert.equal(app.target.dataLayer[0], queued);
	assert.equal(calls[1][1], 'G-ONE12345');
});

test('protected visits wait for activity or eight visible seconds, while Google starts immediately', () => {
	const app = mount({ antibot: true });
	assert.equal(app.target.ym, undefined);
	assert.equal(
		app.scripts.some((s) => s.id === 'leget-yandex-metrica'),
		false
	);
	assert.ok(app.target.dataLayer);
	app.advance(3000);
	app.visibility('hidden');
	app.advance(60000);
	assert.equal(app.target.ym, undefined);
	app.visibility('visible');
	app.advance(4999);
	assert.equal(app.target.ym, undefined);
	app.advance(1);
	assert.equal(app.target.ym.a.filter((a) => a[1] === 'hit').length, 1);
	app.sync();
	assert.equal(app.target.ym.a.filter((a) => a[1] === 'hit').length, 1);
	app.destroy();
});

for (const type of [
	'pointerdown',
	'touchstart',
	'keydown',
	'scroll',
	'pointermove',
	'mousemove',
	'wheel',
	'click'
]) {
	test(`${type} activates a visit only for trusted input`, () => {
		const app = mount({ antibot: true });
		app.event(type, false);
		assert.equal(app.target.ym, undefined);
		app.event(type);
		assert.equal(app.target.ym.a[0][1], 'init');
		app.destroy();
	});
}

test('a real click activates the visit without sending a standalone goal', async () => {
	const app = mount({ antibot: true, path: '/?yclid=123&utm_source=direct' });
	const goal = goals.find((g) => !g.baseId && g.templates.includes('Promo-1'));
	app.click(goal.id, false);
	assert.equal(app.target.ym, undefined);
	app.click(goal.id);
	await new Promise(setImmediate);
	assert.deepEqual(Array.from(app.target.ym.a.map((a) => a[1])), ['init', 'hit']);
	assert.equal(app.target.ym.a[1][2], 'https://one.example/?yclid=123&utm_source=direct');
	assert.equal(app.target.ym.a[1][3].referer, 'https://search.example/');
	app.click(goal.id);
	await new Promise(setImmediate);
	assert.equal(app.target.ym.a.filter((a) => a[1] === 'reachGoal').length, 0);
	app.destroy();
});

test('delayed activation sends the original landing before the current SPA page', () => {
	const app = mount({ antibot: true, path: '/?yclid=42' });
	app.page.url = new URL('https://one.example/about');
	app.sync();
	app.advance(8000);
	assert.deepEqual(Array.from(app.target.ym.a.filter((a) => a[1] === 'hit').map((a) => a[2])), [
		'https://one.example/?yclid=42',
		'https://one.example/about'
	]);
	app.sync();
	assert.equal(app.target.ym.a.filter((a) => a[1] === 'hit').length, 2);
	app.destroy();
});

test('leaving for a private page cancels delayed goals and the activation timer', async () => {
	let finish;
	const app = mount({
		antibot: true,
		target: {
			checkEngagement: () =>
				new Promise((resolve) => {
					finish = resolve;
				})
		}
	});
	app.event('form_accepted', false, {
		detail: { formId: 'promo1-contact', goalEligible: true, event: { isTrusted: true } }
	});
	app.leave('/crm');
	finish(true);
	await new Promise(setImmediate);
	assert.equal(
		app.target.ym.a.some((a) => a[1] === 'reachGoal'),
		false
	);
	app.destroy();
	const passive = mount({ antibot: true });
	passive.leave('/crm');
	passive.advance(8000);
	assert.equal(passive.target.ym, undefined);
	passive.destroy();
});

test('ZOV requires trusted scrolling and a later CTA for the same landing', async () => {
	const app = mount({
		hostname: 'mebelzov.com',
		templateId: 2,
		antibot: true,
		path: '/kitchens?yclid=42'
	});
	const behaviorEvents = () =>
		Array.from(app.target.ym.a.filter((a) => /^promo_2_zov_/.test(a[2])).map((a) => a[2]));
	const cta = 'pages_kitchens_kitchenscta_open';
	app.click(cta);
	app.doc.scrollingElement.scrollTop = 500;
	app.event('scroll');
	app.event('wheel', false);
	app.event('scroll');
	await new Promise(setImmediate);
	assert.deepEqual(behaviorEvents(), []);
	app.event('wheel');
	app.doc.scrollingElement.scrollTop = 0;
	app.event('scroll');
	app.doc.scrollingElement.scrollTop = 399;
	app.event('scroll');
	await new Promise(setImmediate);
	assert.deepEqual(behaviorEvents(), []);
	app.advance(1200);
	app.event('wheel');
	app.doc.scrollingElement.scrollTop = 400;
	app.event('scroll');
	app.click(cta);
	app.advance(3000);
	app.click('pages_home_cta_open');
	app.click(cta, false);
	await new Promise(setImmediate);
	assert.deepEqual(behaviorEvents(), []);
	app.click(cta);
	app.click(cta);
	await new Promise(setImmediate);
	assert.deepEqual(behaviorEvents(), ['promo_2_zov_kitchens']);
	assert.equal(app.target.ym.a[1][2], 'https://mebelzov.com/kitchens?yclid=42');
	app.destroy();
});

test('ZOV cancels a completed scenario when navigating while approval is pending', async () => {
	let finish;
	const app = mount({
		hostname: 'mebelzov.com',
		templateId: 2,
		antibot: true,
		path: '/wardrobes',
		target: {
			checkEngagement: (_signal, goal) =>
				goal === 'promo_2_zov_wardrobes'
					? new Promise((resolve) => {
							finish = resolve;
						})
					: Promise.resolve(true)
		}
	});
	app.event('wheel');
	app.doc.scrollingElement.scrollTop = 100;
	app.event('scroll');
	app.advance(1100);
	app.event('wheel');
	app.doc.scrollingElement.scrollTop = 500;
	app.event('scroll');
	app.advance(3000);
	assert.equal(finish, undefined);
	app.click('pages_wardrobes_wardrobescta_open');
	app.leave('/goals');
	finish(true);
	await new Promise(setImmediate);
	assert.ok(!app.target.ym.a.some((a) => /^promo_2_zov_/.test(a[2])));
	app.destroy();
});

for (const [path, input, referrer] of [
	['kitchens', 'wheel', ''],
	['wardrobes', 'click', ''],
	['wardrobes', 'touchmove', 'https://search.example/']
]) {
	test(`ZOV ${path} gallery reports page scroll, manual ${input} movement and one photo in order`, async () => {
		const app = mount({
			hostname: 'mebelzov.com',
			templateId: 2,
			antibot: true,
			path: `/${path}?yclid=42`,
			referrer
		});
		const { rail, photo, arrow, open, close } = app.mountGallery();
		const names = () =>
			Array.from(
				app.target.ym.a
					.filter((a) => a[1] === 'reachGoal' && a[2].includes('_gallery'))
					.map((a) => a[2])
			);
		app.event('wheel');
		app.doc.scrollingElement.scrollTop = 100;
		app.event('scroll');
		open();
		await new Promise(setImmediate);
		assert.deepEqual(names(), []);
		rail.rect = { top: 500, bottom: 900, height: 400 };
		app.event('scroll');
		open();
		rail.scrollLeft = 100;
		app.event('scroll', true, { target: rail }); // Autoplay also emits a trusted scroll.
		app.event('wheel', true, { target: photo, deltaX: 0, deltaY: 100 });
		rail.scrollLeft = 200;
		app.event('scroll', true, { target: rail });
		open();
		await new Promise(setImmediate);
		assert.deepEqual(names(), []);
		if (input === 'touchmove') {
			app.event('touchstart', true, { target: photo, touches: [{ clientX: 200, clientY: 100 }] });
			app.event(input, true, { target: photo, touches: [{ clientX: 100, clientY: 105 }] });
		} else {
			app.event(input, true, { target: input === 'click' ? arrow : photo, deltaX: 100 });
		}
		app.event('scroll', true, { target: rail }); // Input without a position change is insufficient.
		open();
		await new Promise(setImmediate);
		assert.deepEqual(names(), []);
		rail.scrollLeft = 300;
		app.event('scroll', true, { target: rail });
		open(false);
		await new Promise(setImmediate);
		assert.deepEqual(names(), []);
		open();
		app.advance(2999);
		close();
		assert.deepEqual(names(), []);
		open();
		app.advance(3000);
		close();
		await new Promise(setImmediate);
		assert.deepEqual(names(), [`promo_2_zov_${path}_gallery`]);
		app.destroy();
	});
}

const navigationGalleryGoal = 'promo_2_behavior_gallery_after_navigation';
const navigationGalleryHits = (app) =>
	app.target.ym.a.filter((args) => args[1] === 'reachGoal' && args[2] === navigationGalleryGoal)
		.length;

for (const [landing, action, referrer] of [
	['/kitchens', 'scroll', ''],
	['/wardrobes', 'photo', ''],
	['/kitchens', 'photo', 'https://mebelzov.com/contacts']
]) {
	const navigation = referrer ? 'document navigation' : 'client navigation';
	test(`Promo-2 gallery after ${navigation} requires more than ${action} alone on ${landing}`, async () => {
		const app = mount({
			hostname: 'mebelzov.com',
			templateId: 2,
			antibot: true,
			path: referrer ? landing : '/about',
			referrer
		});
		if (!referrer) app.navigate(landing);
		const { rail, arrow, open, close } = app.mountGallery();
		open();
		app.event('wheel');
		app.doc.scrollingElement.scrollTop = 20;
		app.event('scroll');
		open(); // The gallery is still below the viewport.
		rail.rect = { top: 500, bottom: 900, height: 400 };
		app.doc.scrollingElement.scrollTop = 100;
		app.event('scroll');
		rail.scrollLeft = 100;
		app.event('scroll', true, { target: rail }); // Autoplay.
		open(false);
		await new Promise(setImmediate);
		assert.equal(navigationGalleryHits(app), 0);

		if (action === 'scroll') {
			app.event('click', true, { target: arrow });
			app.event('scroll', true, { target: rail });
			await new Promise(setImmediate);
			assert.equal(navigationGalleryHits(app), 0);
			rail.scrollLeft = 200;
			app.event('scroll', true, { target: rail });
		} else {
			open();
			await new Promise(setImmediate);
			assert.equal(navigationGalleryHits(app), 0);
			app.event('click', true, { target: arrow });
			rail.scrollLeft = 200;
			app.event('scroll', true, { target: rail });
		}
		await new Promise(setImmediate);
		assert.equal(navigationGalleryHits(app), 0);
		open();
		app.advance(3000);
		close();
		await new Promise(setImmediate);
		assert.equal(navigationGalleryHits(app), 1);
		assert.equal(
			app.target.ym.a.some((args) => args[2] === `promo_2_zov_${landing.slice(1)}_gallery`),
			false
		);
		app.destroy();
	});
}

test('Promo-2 gallery requires a different same-site page and downward scrolling', async () => {
	for (const [referrer, navigationType, expected] of [
		['', 'navigate', 0],
		['https://search.example/results', 'navigate', 0],
		['https://one.example/kitchens/?utm_source=direct', 'navigate', 0],
		['https://one.example/favorites', 'reload', 0],
		['https://one.example/favorites', 'navigate', 1]
	]) {
		const app = mount({ templateId: 2, path: '/kitchens', referrer, navigationType });
		const { rail, open, close } = app.mountGallery();
		rail.rect = { top: 500, bottom: 900, height: 400 };
		rail.scrollWidth = rail.clientWidth; // Opening a single image also qualifies.
		app.doc.scrollingElement.scrollTop = 200;
		app.event('wheel');
		app.doc.scrollingElement.scrollTop = 100;
		app.event('scroll');
		open();
		await new Promise(setImmediate);
		assert.equal(navigationGalleryHits(app), 0);
		app.doc.scrollingElement.scrollTop = 300;
		app.event('scroll');
		open();
		app.advance(3000);
		close();
		await new Promise(setImmediate);
		assert.equal(navigationGalleryHits(app), expected, referrer);
		app.destroy();
	}
});

test('Promo-3 separates CTA clicks from interest after a manual scroll on the same page', async () => {
	for (const [path, button, behavior] of [
		['/services', 'service_cta', 'behavior_service_interest'],
		['/yandex-direct', 'campaign_offer', 'behavior_offer_interest']
	]) {
		const app = mount({ templateId: 3, path, antibot: true });
		const hits = () => Array.from(
			app.target.ym.a.filter((args) => args[1] === 'reachGoal'), (args) => args[2]
		);
		app.advance(8000);
		app.click(button);
		await new Promise(setImmediate);
		assert.deepEqual(hits(), []);
		app.event('wheel');
		app.doc.scrollingElement.scrollTop = 400;
		app.event('scroll');
		app.advance(1000);
		app.click(button, false);
		await new Promise(setImmediate);
		assert.equal(hits().length, 0);
		app.click(button);
		app.click(button);
		await new Promise(setImmediate);
		assert.deepEqual(hits(), ['promo_3_' + behavior]);
		app.destroy();
	}
});

test('Promo-1 matches commercial CTAs with the right landing, trusted scroll and engagement approval', async () => {
	const cases = [
		['/', 'pages_home_heromain_v3_heromain_open_1', 'home'],
		['/mebel', 'pages_mebel_mebelhero_open_1', 'furniture'],
		['/mebel/kuhni/project/', 'pages_mebel_mebelprojecthero_open_2', 'furniture'],
		['/stoleshnica/quartz/brand', 'pages_stoleshnica_stoleshnicabrandhero_open_2', 'countertops'],
		['/bytovaya-tehnika/brand', 'pages_bytovaya_tehnika_byttehnikabrandhero_open_1', 'appliances'],
		['/santehnika', 'pages_santehnika_santehnikacta_open_1', 'plumbing']
	];
	for (const [path, button, goal] of cases) {
		const checked = [];
		const id = 'promo_1_behavior_' + goal;
		const app = mount({
			path,
			antibot: true,
			target: {
				checkEngagement: (_signal, name) => {
					checked.push(name);
					return name !== id;
				}
			}
		});
		app.click(button);
		app.doc.scrollingElement.scrollTop = 500;
		app.event('scroll');
		app.click(button, false);
		assert.ok(!checked.some((name) => name.startsWith('promo_1_behavior_')));
		app.event('wheel');
		app.event('scroll');
		app.click('clientauthbuttons_open_1');
		if (path === '/mebel') app.click('pages_mebel_mebelprojecthero_open_1');
		assert.ok(!checked.some((name) => name.startsWith('promo_1_behavior_')));
		app.click(button);
		await new Promise(setImmediate);
		assert.deepEqual(
			checked.filter((name) => name.startsWith('promo_1_behavior_')),
			[id]
		);
		assert.ok(!app.target.ym.a.some((args) => args[1] === 'reachGoal' && args[2] === id));
		app.destroy();
	}
});

test('Promo-1 project gallery needs a trusted scroll, a different thumbnail and a trusted photo open', async () => {
	const app = mount({ path: '/mebel/kuhni/sample', antibot: true });
	const { rail } = app.mountGallery();
	rail.rect = { top: 50, bottom: 450, height: 400 };
	const photo = new Button();
	const alreadySelected = new Button();
	const another = new Button();
	photo.closest = (selector) =>
		({ '[data-behavior-project-gallery]': rail, '[data-behavior-project-photo]': photo })[
			selector
		] ?? null;
	for (const [thumbnail, selected] of [
		[alreadySelected, true],
		[another, false]
	]) {
		thumbnail.closest = (selector) =>
			({ '[data-behavior-project-gallery]': rail, '[data-behavior-project-thumbnail]': thumbnail })[
				selector
			] ?? null;
		thumbnail.getAttribute = () => String(selected);
	}
	const click = (target, trusted = true) => app.event('click', trusted, { target });
	const sent = () =>
		Array.from(app.target.ym.a.filter((args) => args[2] === 'promo_1_behavior_project_gallery'));
	app.doc.scrollingElement.scrollTop = 50;
	app.event('wheel');
	click(another);
	click(photo);
	app.event('scroll');
	click(alreadySelected);
	click(another, false);
	click(photo);
	await new Promise(setImmediate);
	assert.equal(sent().length, 0);
	click(another);
	click(photo, false);
	await new Promise(setImmediate);
	assert.equal(sent().length, 0);
	click(photo);
	click(photo);
	await new Promise(setImmediate);
	assert.equal(sent().length, 1);
	app.destroy();
});

test('Promo-1 receipt goals keep the authenticated server decision and trusted submit requirements', async () => {
	const app = mount({ templateId: 1, antibot: true });
	app.advance(8000);
	for (const [goalEligible, isTrusted] of [
		[true, false],
		[false, true],
		[true, true]
	]) {
		app.event('form_accepted', false, {
			detail: { formId: 'promo1-footer-subscription', event: { isTrusted }, goalEligible }
		});
	}
	await new Promise(setImmediate);
	assert.deepEqual(
		Array.from(
			app.target.ym.a.filter((args) => args[1] === 'reachGoal'),
			(args) => args[2]
		),
		['promo_1_form_accepted_footer_subscription']
	);
	app.destroy();
});

test('Promo-1 branches reset on navigation and discard approval from the previous landing', async () => {
	const goal = 'promo_1_behavior_furniture';
	const approvals = [];
	const app = mount({
		path: '/mebel/kitchens',
		antibot: true,
		target: {
			checkEngagement: (_signal, name) =>
				name === goal ? new Promise((resolve) => approvals.push(resolve)) : Promise.resolve(true)
		}
	});
	const cta = 'pages_mebel_mebelcategoryhero_open_1';
	const scroll = () => {
		app.doc.scrollingElement.scrollTop = 500;
		app.event('wheel');
		app.event('scroll');
	};
	const sent = () => app.target.ym.a.filter((args) => args[1] === 'reachGoal' && args[2] === goal);
	scroll();
	app.click(cta);
	assert.equal(approvals.length, 1);
	app.page.url = new URL('/mebel/wardrobes', app.page.url);
	approvals[0](true);
	await new Promise(setImmediate);
	assert.equal(sent().length, 0);
	app.sync();
	app.click(cta);
	assert.equal(approvals.length, 1);
	app.advance(1000);
	scroll();
	app.click(cta);
	app.click(cta);
	assert.equal(approvals.length, 2);
	approvals[1](true);
	await new Promise(setImmediate);
	assert.equal(sent().length, 1);
	app.destroy();
});

test('Promo-2 interest goals distinguish saved, copied, selected and returning visitors', async () => {
	const values = new Map();
	const app = mount({
		templateId: 2,
		path: '/kitchens',
		target: {
			localStorage: {
				getItem: (key) => values.get(key) ?? null,
				setItem: (key, value) => values.set(key, value)
			}
		}
	});
	const names = () =>
		Array.from(app.target.ym?.a ?? [])
			.filter((a) => a[1] === 'reachGoal')
			.map((a) => a[2]);
	app.interest('favorite', undefined, false);
	app.navigate('/facades');
	assert.deepEqual(names(), []);
	app.navigate('/kitchens');
	const gallery = app.mountGallery();
	gallery.open();
	app.interest('favorite', 'a');
	app.interest('copy', 'a');
	app.advance(3000);
	app.interest('favorite', 'b');
	app.interest('copy', 'b');
	assert.deepEqual(names(), []);
	app.interest('favorite', 'a');
	app.interest('copy', 'a');
	gallery.close();
	await new Promise(setImmediate);
	app.navigate('/facades');
	app.advance(30 * 60_000);
	app.navigate('/kitchens');
	gallery.open(true, 'a', 10000000);
	app.advance(3000);
	gallery.close();
	assert.deepEqual(names(), [
		'promo_2_behavior_favorite_added',
		'promo_2_behavior_photo_link_copied',
		'promo_2_behavior_favorite_revisited'
	]);
});

for (const from of ['/kitchens', '/wardrobes']) {
	for (const to of ['/facades', '/furniture', '/equipment']) {
		test(`Promo-2 counts arrival from ${from} at ${to} via gallery link`, () => {
			const app = mount({ templateId: 2, path: from });
			const anchor = new Button();
			anchor.dataset.galleryDestination = '';
			anchor.href = new URL(to, app.page.url).href;
			anchor.closest = (selector) => (selector === 'a[data-gallery-destination]' ? anchor : null);
			const event = { type: 'click', target: anchor, isTrusted: true };
			const hits = () =>
				app.target.ym.a.filter((a) => a[2] === 'promo_2_behavior_kitchen_to_facade').length;
			app.event('click', true, { target: anchor });
			assert.equal(hits(), 0);
			app.navigate(to, { ...event, isTrusted: false });
			app.navigate(from);
			app.page.status = 404;
			app.navigate(to, event);
			app.page.status = 200;
			app.navigate(from);
			assert.equal(hits(), 0);
			app.navigate(to, event);
			assert.equal(hits(), 0);
			app.navigate(from);
			const gallery = app.mountGallery();
			gallery.open();
			app.advance(3000);
			gallery.close();
			app.navigate(to, { ...event });
			assert.equal(hits(), 1);
			app.destroy();
		});
	}
}

const catalogHits = app => Array.from(app.target.ym?.a ?? []).filter(a => a[1] === 'reachGoal').map(a => a[2]);
function catalogLink(app, to, kind, id = '', isTrusted = true) {
	const anchor = new Button();
	anchor.href = new URL(to, app.page.url).href;
	anchor.dataset = { catalogLink: kind, projectId: id };
	anchor.closest = selector => selector === 'a[data-catalog-link]' ? anchor : null;
	return { type: 'click', isTrusted, target: anchor };
}
for (const [from,to,kind,suffix] of [
	['/projects','/mebel/kuhni/p','project','project_opened'],
	['/mebel/kuhni','/mebel/kuhni/p','project','project_opened'],
	['/mebel/kuhni/q','/mebel/kuhni/p','project','project_opened'],
	['/stoleshnica','/stoleshnica/kamen/brand','directory','countertop_brand_opened'],
	['/stoleshnica/kamen','/stoleshnica/kamen/brand','directory','countertop_brand_opened'],
	['/bytovaya-tehnika','/bytovaya-tehnika/brand','directory','appliance_brand_opened'],
	['/santehnika','/santehnika/brand','directory','plumbing_brand_opened'],
	['/mebel/kuhni/p','/stoleshnica/kamen/brand','tag','countertop_brand_opened'],
	['/mebel/kuhni/p','/bytovaya-tehnika/brand','tag','appliance_brand_opened'],
	['/mebel/kuhni/p','/santehnika/brand','tag','plumbing_brand_opened'],
	['/furnitura','/furnitura/shop','directory','hardware_shop_opened']
]) {
	test(`Promo-1 counts one successful catalog transition from ${from} to ${to}`, async () => {
		const app = mount({path:from});
		const link = catalogLink(app,to,kind);
		app.page.status = 404;
		app.navigate(to,link);
		app.page.status = 200;
		app.navigate(from);
		app.navigate(to,{...link,isTrusted:false});
		app.navigate(from);
		app.page.data.pageData.site.header = {data:{disabledRubrics:['/' + to.split('/')[1]]}};
		app.navigate(to,link);
		delete app.page.data.pageData.site.header;
		app.navigate(from);
		assert.deepEqual(catalogHits(app),[]);
		app.navigate(to,link);
		await new Promise(setImmediate);
		app.navigate(from);
		app.navigate(to,link);
		assert.deepEqual(catalogHits(app),['promo_1_behavior_' + suffix]);
	});
}
test('glass description counts manual nonempty input only', () => {
	const app = mount({path:'/steklo-i-zerkala'});
	const target = new Button();
	target.matches = selector => selector === 'textarea[data-catalog-description]';
	target.value = '';
	app.event('input',true,{target,inputType:'insertText'});
	target.value = 'private text';
	app.event('input',true,{target,inputType:'insertReplacementText'});
	app.event('input',false,{target,inputType:'insertText'});
	assert.deepEqual(catalogHits(app),[]);
	app.event('input',true,{target,inputType:'insertFromPaste'});
	app.event('input',true,{target,inputType:'insertText'});
	assert.deepEqual(catalogHits(app),['promo_1_behavior_glass_request_started']);
	assert.ok(!JSON.stringify(app.target.ym.a).includes(target.value));
});

test('glass form receipt is independent of the description event', async () => {
	const app = mount({ path: '/steklo-i-zerkala', antibot: true });
	const target = new Button();
	target.matches = (selector) => selector === 'textarea[data-catalog-description]';
	target.value = 'private text';
	app.event('input', true, { target, inputType: 'insertText' });
	await new Promise(setImmediate);
	assert.deepEqual(catalogHits(app), ['promo_1_behavior_glass_request_started']);
	app.event('form_accepted', true, {
		detail: { formId: 'promo1-glass-mirrors', goalEligible: true, event: { isTrusted: true } }
	});
	await new Promise(setImmediate);
	assert.deepEqual(catalogHits(app), [
		'promo_1_behavior_glass_request_started',
		'promo_1_form_accepted_glass_mirrors'
	]);
});

for (const format of ['html', 'glb']) {
	test(`Promo-1 ${format} goal requires a loaded model and opened dialog after a click`, async () => {
		const app = mount({ path: '/mebel/kitchens/p' });
		const target = Object.assign(new Button(), { ownerDocument: app.doc });
		const event = { type: 'click', isTrusted: true, target };
		const model = app.projectModel(format);
		model.start(event);
		await new Promise(setImmediate);
		assert.deepEqual(catalogHits(app), []);
		model.failure();
		assert.equal(model.opened(), 0);
		assert.deepEqual(catalogHits(app), []);
		model.start(event);
		await new Promise(setImmediate);
		await model.success();
		await new Promise(setImmediate);
		assert.equal(model.opened(), 1);
		assert.deepEqual(catalogHits(app), ['promo_1_behavior_project_3d_viewed']);
	});
}

test('Promo-1 ignores uncommitted links, mismatched licenses and offline snapshots', () => {
	const app = mount({ path: '/projects' });
	const to = '/mebel/kuhni/p';
	const link = () => catalogLink(app, to, 'project');
	app.navigate(to, link(), 'goto');
	app.navigate('/projects');
	app.navigate(to, link(), 'link', (page) => { page.licenseId = 'different'; });
	app.navigate('/projects');
	app.navigate(to, link(), 'link', () => { app.page.data.backendUnavailable = true; });
	assert.deepEqual(catalogHits(app), []);
});
test('favorites preserve old IDs and require an earlier visit and same saved project', async () => {
	const data = new Map([['leget:favorite-project-ids','["legacy"]']]);
	const app = mount({path:'/projects',target:{dispatchEvent(){},localStorage:{
		getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
	}}});
	const event = {type:'click',target:Object.assign(new Button(),{ownerDocument:app.doc}),isTrusted:true};
	assert.equal(app.favorites.toggleFavoriteProject('42'),true);
	app.catalogAction(event,'favorite');
	const open = id => {
		app.navigate('/favorites');
		const to = '/mebel/kitchens/' + id;
		app.navigate(to,catalogLink(app,to,'project',id));
	};
	await new Promise(setImmediate);
	open('42');
	app.advance(30 * 60_000);
	open('legacy');
	open('other');
	assert.deepEqual(catalogHits(app),['promo_1_behavior_project_favorited']);
	open('42');
	assert.deepEqual(catalogHits(app),['promo_1_behavior_project_favorited','promo_1_behavior_favorite_project_revisited']);
	assert.equal(app.favorites.toggleFavoriteProject('42'),false);
	assert.equal(app.favorites.favoriteProjectSavedAt('42'),undefined);
});

test('form delivery waits for the Yandex callback, handles late confirmation and never includes receipt data', () => {
	let expire;
	const target = {
		setTimeout(fn) { expire = fn; return 1; },
		clearTimeout() {},
		addEventListener() {},
		removeEventListener() {}
	};
	const app = mount({templateId:2,target});
	const reported = [];
	const report = (...args) => reported.push(args);
	app.event('form_accepted', false, {detail:{
		formId:'promo2-contact',event:{isTrusted:true},goalEligible:true,claimDelivery:()=>report
	}});
	const hits = app.target.ym.a.filter(a=>a[1]==='reachGoal');
	assert.equal(hits.length,1);
	assert.deepEqual(Array.from(hits[0].slice(0,3)),[12345678,'reachGoal','promo_2_form_accepted_contact']);
	assert.equal(JSON.stringify(hits[0][3]),'{}');
	assert.deepEqual(reported,[]);
	expire();
	assert.deepEqual(reported,[['unconfirmed','12345678']]);
	hits[0][4]();
	hits[0][4]();
	assert.deepEqual(reported,[['unconfirmed','12345678'],['sent','12345678']]);
	app.destroy();
});

test('suppressed form events record a reason without sending reachGoal',async()=>{
	for (const [options,reason] of [
		[{data:{}},'no_counter'],
		[{enabled:false},'disabled'],
		[{data:{yandexMetrica:'123',[analytics.goalPauseKey('123','promo_2_form_accepted_contact')]:true}},'paused'],
		[{antibot:true,target:{checkEngagement:()=>Promise.resolve(false)}},'engagement'],
		[{},'untrusted']
	]){
		const app=mount({templateId:2,...options});
		const reasons=[];
		app.event('form_accepted',false,{detail:{formId:'promo2-contact',event:{isTrusted:reason!=='untrusted'},goalEligible:true,claimDelivery:()=>code=>reasons.push(code)}});
		await new Promise(setImmediate);
		assert.deepEqual(reasons,[reason]);
		assert.equal(app.target.ym?.a?.some(args=>args[1]==='reachGoal')??false,false);
		app.destroy();
	}
});

for (const category of ['kitchens', 'wardrobes']) {
	test(`Promo-2: deliberate comparison, return and contact in ${category}`, async () => {
		const app = mount({ templateId: 2, path: '/' + category, antibot: true });
		const { open, close } = app.mountGallery();
		const names = () => Array.from(
			app.target.ym.a.filter(args => args[1] === 'reachGoal'), args => args[2]
		);
		const view = (id, duration = 3000) => {
			open(true, id);
			app.advance(duration);
			close(id);
		};
		app.advance(8000);
		app.event('wheel');
		const button = 'pages_' + category + '_hero_open';
		app.click(button);
		view('a');
		app.advance(4999);
		view('b');
		app.visibility('hidden');
		app.advance(10000);
		app.visibility('visible');
		view('c');
		app.advance(5000);
		open(false, 'd');
		view('d', 2999);
		view('c');
		app.click(button);
		await new Promise(setImmediate);
		assert.deepEqual(names(), []);
		view('d');
		app.advance(1999);
		view('c');
		await new Promise(setImmediate);
		const compared = 'promo_2_behavior_' + category + '_compared';
		assert.deepEqual(names(), [compared]);
		view('d');
		app.advance(5000);
		view('c');
		app.click(button);
		await new Promise(setImmediate);
		app.advance(2000);
		app.click(button);
		await new Promise(setImmediate);
		assert.deepEqual(names(), [
			compared,
			'promo_2_behavior_project_reconsidered',
			'promo_2_behavior_contact_after_comparison'
		]);
		app.destroy();
	});
}

test('Promo-2 comparison does not cross a navigation or an expired visit', async () => {
	const app = mount({ templateId: 2, path: '/kitchens' });
	const first = app.mountGallery();
	first.open(true, 'a');
	app.advance(9000);
	first.close('a');
	app.navigate('/wardrobes');
	const { open, close } = app.mountGallery();
	open(true, 'b');
	app.advance(3000);
	close('b');
	app.advance(30 * 60_000);
	open(true, 'c');
	app.advance(3000);
	close('c');
	app.click('pages_wardrobes_hero_open');
	await new Promise(setImmediate);
	assert.equal(app.target.ym.a.filter(args => args[1] === 'reachGoal').length, 0);
	app.destroy();
});

test('Promo-2 ignores automated behavior without interfering with confirmed receipts', async () => {
	const app = mount({ templateId: 2, path: '/kitchens', target: { navigator: { webdriver: true } } });
	const gallery = app.mountGallery();
	for (const id of ['a', 'b']) {
		gallery.open(true, id);
		app.advance(9000);
		app.interest('favorite', id);
		gallery.close(id);
	}
	app.click('pages_kitchens_hero_open');
	assert.deepEqual(catalogHits(app), []);
	app.event('form_accepted', false, {
		detail: { formId: 'promo2-modal-estimate', event: { isTrusted: true }, goalEligible: true }
	});
	await new Promise(setImmediate);
	assert.deepEqual(catalogHits(app), ['promo_2_form_accepted_modal_estimate']);
	app.destroy();
});

test('Webmaster saves only a verification code on the selected license, independently of Metrica', async () => {
	const code = 'abcdef0123456789';
	const tag = `<meta name="yandex-verification" content="${code}" />`;
	const licenses = ['other.example', 'site.example'].map((domain, id) => ({
		id, domain, templateId: null, headerData: {}
	}));
	const patches = [];
	const settings = loadServerModule(new URL('../src/routes/site-settings/+page.server.ts', import.meta.url), {
		'@sveltejs/kit': { fail: (status, data) => ({ status, ...data }) },
		'$lib/server/admin-api': { adminAuthApi: async () => ({ ok: true }) },
		'$lib/utils/graphql-client': {
			createGraphQLClient: () => ({
				async request(query, variables) {
					if (query.includes('myLicenses')) return { myLicenses: licenses };
					assert.match(query, /updateLicense/);
					assert.equal(variables.id, 1);
					patches.push(variables.headerDataPatch);
					Object.assign(licenses[1].headerData, variables.headerDataPatch);
				}
			})
		}
	});
	const form = new FormData();
	form.set('designSystem', 'base');
	const event = {
		url: new URL('https://site.example/site-settings'),
		cookies: { get: () => 'session' },
		request: { formData: async () => form }
	};
	for (const value of [tag, ` ${code} `]) {
		form.set('yandexVerification', value);
		assert.equal((await settings.actions.save(event)).success, true);
		assert.equal(patches.at(-1).yandexVerification, code);
		assert.equal((await settings.load(event)).site.yandexVerification, code);
	}
	for (const value of [tag + '<script>', 'invalid', tag.replace('yandex-verification', 'other')]) {
		form.set('yandexVerification', value);
		assert.equal((await settings.actions.save(event)).status, 400);
	}
	assert.equal(patches.length, 2);
	form.set('yandexVerification', '');
	form.set('yandexMetrica', '12345678');
	await settings.actions.save(event);
	assert.equal(patches.at(-1).yandexVerification, null);
	assert.equal(patches.at(-1).yandexMetrica, '12345678');
});
