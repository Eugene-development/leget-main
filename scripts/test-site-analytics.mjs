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
		referrer: 'https://search.example/',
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
	const page = {
		data: directSite ? { site } : { pageData: { site } },
		url: new URL(path, `https://${hostname}`)
	};
	const context = vm.createContext({
		window: target,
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
	const zov = evaluate(behavior, { './button-goals.json': goals });
	const trackingModule = evaluate(tracking, { './button-goals.json': goals });
	const source = (path) => readFileSync(new URL('../src/lib/' + path, import.meta.url), 'utf8');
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
				engagement.createEngagementBudget(() => undefined, () => time),
			checkEngagement: (_template, goal, signal) =>
				target.checkEngagement?.(signal, goal) ?? Promise.resolve(true)
		},
		'$app/environment': { browser: true },
		'$app/state': { page },
		'$app/navigation': {
			afterNavigate: (fn) => navigations.push(fn),
			beforeNavigate: (fn) => before.push(fn)
		},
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
				open(isTrusted = true) {
					zov.reportZovGalleryPhotoOpen({
						type: 'click',
						isTrusted,
						timeStamp: time,
						currentTarget: photo
					});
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
	test(`Promo-${templateId} goals use the template from the renderPage response`, () => {
		const counterId = String(10000000 + templateId);
		const app = mount({ templateId, data: { yandexMetrica: counterId } });
		const goal = goals.find(
			(goal) => !goal.baseId && goal.templates.includes(`Promo-${templateId}`)
		);
		app.click(goal.id);
		const sent = app.target.ym.a.filter((args) => args[1] === 'reachGoal');
		assert.equal(sent.length, 1);
		assert.deepEqual(Array.from(sent[0]), [
			Number(counterId),
			'reachGoal',
			`promo_${templateId}_${goal.id}`
		]);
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
	assert.equal(app.target.ym.a.at(-1)[2], `promo_2_${goal.id}`);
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

test('first real CTA is counted once; synthetic clicks never send a protected goal', async () => {
	const app = mount({ antibot: true, path: '/?yclid=123&utm_source=direct' });
	const goal = goals.find((g) => !g.baseId && g.templates.includes('Promo-1'));
	app.click(goal.id, false);
	assert.equal(app.target.ym, undefined);
	app.click(goal.id);
	await new Promise(setImmediate);
	assert.deepEqual(Array.from(app.target.ym.a.map((a) => a[1])), ['init', 'hit', 'reachGoal']);
	assert.equal(app.target.ym.a[1][2], 'https://one.example/?yclid=123&utm_source=direct');
	assert.equal(app.target.ym.a[1][3].referer, 'https://search.example/');
	app.click(goal.id);
	await new Promise(setImmediate);
	assert.equal(app.target.ym.a.filter((a) => a[1] === 'reachGoal').length, 1);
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
	app.click(goals.find((g) => !g.baseId && g.templates.includes('Promo-1')).id);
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
	app.doc.scrollingElement.scrollTop = 399;
	app.event('scroll');
	await new Promise(setImmediate);
	assert.deepEqual(behaviorEvents(), []);
	app.doc.scrollingElement.scrollTop = 400;
	app.event('scroll');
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
	app.doc.scrollingElement.scrollTop = 500;
	app.event('wheel');
	app.event('scroll');
	assert.equal(finish, undefined);
	app.click('pages_wardrobes_wardrobescta_open');
	app.leave('/goals');
	finish(true);
	await new Promise(setImmediate);
	assert.ok(!app.target.ym.a.some((a) => /^promo_2_zov_/.test(a[2])));
	app.destroy();
});

for (const [path, input] of [
	['kitchens', 'wheel'],
	['wardrobes', 'click'],
	['wardrobes', 'touchmove']
]) {
	test(`ZOV ${path} gallery reports page scroll, manual ${input} movement and one photo in order`, async () => {
		const app = mount({
			hostname: 'mebelzov.com',
			templateId: 2,
			antibot: true,
			path: `/${path}?yclid=42`
		});
		const { rail, photo, arrow, open } = app.mountGallery();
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
		open();
		await new Promise(setImmediate);
		assert.deepEqual(names(), [`promo_2_zov_${path}_gallery`]);
		app.destroy();
	});
}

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
