import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function moduleUrl(source) {
	return (
		'data:text/javascript;base64,' +
		Buffer.from(
			ts.transpileModule(source, {
				compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
			}).outputText
		).toString('base64')
	);
}
const apiUrl = moduleUrl(read('src/lib/server/metrika-api.ts'));
const { MetrikaApi, MetrikaError, counterBelongsTo, remoteGoalState } = await import(apiUrl);
const definition = { name: 'about-открытие формы-2.2.7.1', eventName: 'promo_2_form_open' };
const remote = {
	id: 42,
	name: definition.name,
	type: 'action',
	conditions: [{ type: 'exact', url: definition.eventName }]
};
const counter = {
	id: 123,
	name: 'Site',
	permission: 'own',
	site2: { site: 'https://example.test' },
	status: 'Active'
};
const ok = (data) => new Response(JSON.stringify(data), { status: 200 });
test('exact domain, mirrors and write permissions', () => {
	assert.equal(counterBelongsTo(counter, 'example.test'), true);
	for (const site of ['evil-example.test', 'example.test.evil', 'sub.example.test'])
		assert.equal(counterBelongsTo({ ...counter, site2: { site } }, 'example.test'), false);
	for (const change of [{ permission: 'view' }, { status: 'Deleted' }])
		assert.equal(counterBelongsTo({ ...counter, ...change }, 'example.test'), false);
	assert.equal(
		counterBelongsTo(
			{ ...counter, site2: { site: 'another.test' }, mirrors2: [{ site: 'example.test' }] },
			'example.test'
		),
		true
	);
});
test('exact action matching, existing names, deleted goals and conflicts', () => {
	assert.equal(remoteGoalState([remote], definition).state, 'created');
	assert.equal(
		remoteGoalState([{ ...remote, name: 'Предыдущее название' }], definition).state,
		'created'
	);
	assert.equal(remoteGoalState([{ ...remote, type: 'url' }], definition).state, 'conflict');
	assert.equal(
		remoteGoalState(
			[{ ...remote, conditions: [{ type: 'contain', url: definition.eventName }] }],
			definition
		).state,
		'conflict'
	);
	assert.equal(remoteGoalState([{ ...remote, status: 'deleted' }], definition).state, 'missing');
});
test('POST once, exact payload, duplicate avoidance and lost-response reconciliation', async () => {
	for (const loseResponse of [false, true]) {
		let saved = false;
		const calls = [];
		const api = new MetrikaApi('test-only-token', async (url, init) => {
			calls.push({ url, init });
			if (init.method === 'POST') {
				saved = true;
				if (loseResponse) throw new Error('lost');
				return ok({ goal: remote });
			}
			return ok({ goals: saved ? [remote] : [] });
		});
		assert.equal((await api.create('123', definition)).id, 42);
		assert.equal((await api.create('123', definition)).outcome, 'existing');
		const posts = calls.filter((c) => c.init.method === 'POST');
		assert.equal(posts.length, 1);
		assert.deepEqual(JSON.parse(posts[0].init.body), {
			goal: {
				name: definition.name,
				type: 'action',
				conditions: [{ type: 'exact', url: definition.eventName }]
			}
		});
		assert.equal(posts[0].init.headers.Authorization, 'OAuth test-only-token');
		assert.equal(posts[0].init.redirect, 'error');
	}
});
test('safe errors: conflict, quota, revoked token and missing configuration', async () => {
	let writes = 0;
	const api = new MetrikaApi('test', async (_url, init) => {
		if (init.method === 'POST') writes++;
		return ok({ goals: [{ ...remote, type: 'url' }] });
	});
	await assert.rejects(api.create('123', definition), (e) => e.status === 409);
	assert.equal(writes, 0);
	for (const status of [401, 403, 429, 500])
		await assert.rejects(
			new MetrikaApi(
				'secret-token',
				async () => new Response('secret-token upstream', { status })
			).goals('123'),
			(e) => e instanceof MetrikaError && !e.message.includes('secret-token')
		);
	await assert.rejects(new MetrikaApi('').goals('123'), (e) => e.status === 503);
});
const strip = (s) => s.replace(/^import [^;]+;\n/gm, '');
const access = await import(
	moduleUrl(`export const mocks={authStatus:200,licenses:[],requests:0};
function error(status,message){throw {status,body:{message}};}
async function adminAuthApi(url,init){mocks.requests++;mocks.last={url,init};return new Response(JSON.stringify(url.endsWith("/requests") ? mocks.rows : {counts:mocks.counts,daily:mocks.daily}),{status:mocks.authStatus});}
function createGraphQLClient(){return {request:async()=>({myLicenses:mocks.licenses})};}
function normalizeYandexCounterId(v){return typeof v==='string'?v:'';}
${read('src/lib/yandex-direct/goal-reasons.ts')}
${strip(read('src/lib/server/goals-access.ts'))}`)
);
test('real ownership guard: missing/expired session, foreign license, own license', async () => {
	const cookies = { get: () => null, delete: () => {} };
	await assert.rejects(access.requireGoalsSite(cookies, 'example.test'), (e) => e.status === 401);
	assert.equal(access.mocks.requests, 0);
	cookies.get = () => 'owner-session';
	access.mocks.authStatus = 401;
	await assert.rejects(access.requireGoalsSite(cookies, 'example.test'), (e) => e.status === 401);
	access.mocks.authStatus = 200;
	access.mocks.licenses = [{ id: '2', domain: 'another.test' }];
	await assert.rejects(access.requireGoalsSite(cookies, 'example.test'), (e) => e.status === 403);
	access.mocks.licenses = [
		{
			id: '1',
			userId: 7,
			isActive: true,
			domain: 'example.test',
			templateId: 1,
			headerData: { yandexMetrica: '123' }
		}
	];
	const session = await access.requireGoalsSite(cookies, 'example.test');
	assert.equal(session.site.id, '1');
	const readCounts = () => session.countRequests('2024-01-01', '2024-01-31', ['promo1-contact']);
	for (const counts of [{}, { 'promo1-contact': -1 }, { 'promo1-contact': null }]) {
		access.mocks.counts = counts;
		await assert.rejects(readCounts());
	}
	access.mocks.counts = { 'promo1-contact': 0 };
	assert.deepEqual(await readCounts(), { counts: { 'promo1-contact': 0 }, daily: {} });
	access.mocks.daily = { 'promo1-contact': {} };
	assert.deepEqual((await readCounts()).daily, { 'promo1-contact': {} });
	access.mocks.counts = { 'promo1-contact': 3 };
	for (const bad of [
		{ '2024-01-03': 1 },
		{ '2024-01-32': 3 },
		{ '2024-02-01': 3 },
		{ '2024-01-01': -1, '2024-01-02': 4 },
		null
	]) {
		access.mocks.daily = { 'promo1-contact': bad };
		assert.deepEqual(await readCounts(), { counts: { 'promo1-contact': 3 }, daily: {} });
	}
	access.mocks.daily = { 'promo1-contact': { '2024-01-01': 2, '2024-01-31': 1 } };
	assert.deepEqual((await readCounts()).daily, access.mocks.daily);
	assert.equal(access.mocks.last.url, '/goals/1/request-counts');
	assert.equal(access.mocks.last.init.headers.Authorization, 'Bearer owner-session');
	assert.deepEqual(JSON.parse(access.mocks.last.init.body), {
		start: '2024-01-01',
		end: '2024-01-31',
		forms: ['promo1-contact']
	});
});
const route = await import(
	moduleUrl(`import {MetrikaApi,MetrikaError,goalCapacity,remoteGoalState,validCounterId} from '${apiUrl}';
${read('src/lib/site-settings/analytics.ts')}
export const mocks={authError:false,token:'test',saved:null,site:{id:'1',domain:'example.test',templateId:1,headerData:{yandexMetrica:'123',untouched:'keep'}}};
function credentialsFor(){return {read: async()=>mocks.token?{token:mocks.token}:null, save:async c=>{mocks.token=c.token;},remove:async()=>{mocks.token='';}};}
function json(data,init){return new Response(JSON.stringify(data),{...init,headers:{...init?.headers,'Content-Type':'application/json'}});}
function isHttpError(e){return !!e?.body;}
async function requireGoalsSite(){if(mocks.authError)throw {status:401,body:{message:'Auth required'}};return {site:mocks.site,counterId:'123',dayRequests:async(form,day,page,delivery,reason)=>{mocks.drill={form,day,page,delivery,...(reason?{reason}:{})};return {items:[],pages:1,total:0};},countRequests:async(start,end,forms)=>{mocks.lastCounts={start,end,forms};return {counts:{'promo1-contact':18},daily:{'promo1-contact':{'2024-04-01':7,'2024-04-05':11}}};},client:{request:async(_query,v)=>{mocks.saved=v;Object.assign(mocks.site.headerData,v.patch);return {updateLicense:{id:'1',headerData:mocks.site.headerData}};}}};}
function siteTemplate(){return 'Promo-1';}
function legacyButtonEvents(){return new Set(['promo_1_old_open']);}
function goalsForTemplate(){return [{...${JSON.stringify(definition)},status:'implemented',formId:'promo1-contact'}];}
${strip(read('src/lib/server/metrika-report.ts'))}
${read('src/lib/yandex-direct/goal-reasons.ts')}
${strip(read('src/routes/goals/metrika/+server.ts'))}
export function resetLimits(){rates.clear();}`)
);
function event(input, origin = 'https://example.test') {
	return {
		url: new URL('https://example.test/goals/metrika'),
		cookies: {},
		getClientAddress: () => '127.0.0.1',
		request: new Request('https://example.test/goals/metrika', {
			method: 'POST',
			headers: { origin, 'Content-Type': 'application/json' },
			body: JSON.stringify(input)
		})
	};
}
const input = {
	operation: 'create',
	template: 'Promo-1',
	counterId: '123',
	eventName: definition.eventName
};
test('endpoint CSRF, auth, template/goal allowlist and stale counter guards', async () => {
	assert.equal((await route.POST(event(input, 'https://evil.test'))).status, 403);
	route.mocks.authError = true;
	assert.equal((await route.POST(event(input))).status, 401);
	route.mocks.authError = false;
	for (const change of [{ template: 'Promo-2' }, { eventName: 'arbitrary' }, { counterId: '456' }])
		assert.ok((await route.POST(event({ ...input, ...change }))).status >= 400);
	route.mocks.token = '';
	assert.equal((await route.POST(event(input))).status, 409);
	route.mocks.token = 'test';
});
test('connection preserves settings; status filters foreign counters', async () => {
	const original = globalThis.fetch;
	try {
		globalThis.fetch = async (url) =>
			url.includes('/counters?')
				? ok({ counters: [counter, { ...counter, id: 9, site2: { site: 'another.test' } }] })
				: url.endsWith('/goals')
					? ok({ goals: [remote] })
					: ok({ counter });
		assert.equal((await route.POST(event({ operation: 'connect', counterId: '123' }))).status, 200);
		assert.deepEqual(route.mocks.saved.headerData, { yandexMetrica: '123', untouched: 'keep' });
		const response = await route.POST(event({ operation: 'status' }));
		assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
		const data = await response.json();
		assert.deepEqual(data.capacity, { used: 1, limit: 200, free: 199 });
		assert.deepEqual(data.counters, [{ id: '123', name: 'Site' }]);
		assert.equal(data.states[definition.eventName].state, 'created');
		globalThis.fetch = async () => ok({ counter: { ...counter, site2: { site: 'another.test' } } });
		assert.equal((await route.POST(event({ operation: 'connect', counterId: '123' }))).status, 403);
	} finally {
		globalThis.fetch = original;
	}
});
test('delete requires confirmation, exact identity and a current counter; recalculate from the fresh list', async () => {
	const original = globalThis.fetch;
	const legacy = {
		...remote,
		id: 43,
		name: 'Old',
		conditions: [{ type: 'exact', url: 'promo_1_old_open' }]
	};
	const other = { ...legacy, id: 44, conditions: [{ type: 'exact', url: 'other' }] };
	let goals = [remote, legacy, other];
	const calls = [];
	const remove = (extra = {}) =>
		route.POST(
			event({
				...input,
				operation: 'delete',
				confirmed: true,
				goalId: '42',
				name: remote.name,
				...extra
			})
		);
	try {
		globalThis.fetch = async (url, init) => {
			if (init.method === 'DELETE') {
				calls.push(url);
				assert.equal(init.body, undefined);
				goals = goals.map((g) => (url.endsWith('/' + g.id) ? { ...g, status: 'Deleted' } : g));
				return ok({ success: true });
			}
			return url.endsWith('/goals') ? ok({ goals }) : ok({ counter });
		};
		for (const change of [
			{ confirmed: false },
			{ confirmed: 'true' },
			{ name: 'renamed' },
			{ goalId: '43' },
			{ counterId: '456' },
			{ template: 'Promo-2' },
			{ eventName: 'other', goalId: '44', name: 'Old' }
		])
			assert.ok((await remove(change)).status >= 400);
		assert.equal(
			(await route.POST(event({ ...input, operation: 'create', eventName: 'promo_1_old_open' })))
				.status,
			400
		);
		assert.equal(calls.length, 0);
		const result = await (await remove()).json();
		assert.equal(result.states[definition.eventName].state, 'missing');
		assert.deepEqual(result.capacity, { used: 2, free: 198, limit: 200 });
		assert.deepEqual(result.legacyGoals, [{ id: 43, name: 'Old', eventName: 'promo_1_old_open' }]);
		assert.equal((await remove()).status, 409);
		const cleaned = await (
			await remove({ goalId: '43', name: 'Old', eventName: 'promo_1_old_open' })
		).json();
		assert.deepEqual(cleaned.legacyGoals, []);
		assert.equal(cleaned.capacity.free, 199);
		assert.deepEqual(
			calls,
			['42', '43'].map(
				(id) => 'https://api-metrika.yandex.net/management/v1/counter/123/goal/' + id
			)
		);
	} finally {
		globalThis.fetch = original;
	}
});

test('DELETE never retries a lost response and requires absence of the goal', async () => {
	for (const mode of ['lost', 'refused', 'stale', 'conflict']) {
		let goals = [mode === 'conflict' ? { ...remote, type: 'url' } : remote];
		let writes = 0;
		const api = new MetrikaApi('test', async (_url, init) => {
			if (init.method !== 'DELETE') return ok({ goals });
			writes++;
			if (mode === 'lost') {
				goals = [];
				throw new Error('lost');
			}
			return ok({ success: mode === 'stale' });
		});
		const deletion = api.deleteGoal('123', definition, '42');
		if (mode === 'lost') assert.deepEqual(await deletion, []);
		else await assert.rejects(deletion);
		assert.equal(writes, mode === 'conflict' ? 0 : 1);
	}
});

test('pause and resume persist at capacity without changing any Yandex goal', async () => {
	const original = globalThis.fetch;
	const key = route.goalPauseKey('123', definition.eventName);
	const toggle = (operation, goalId = '42') => route.POST(event({ ...input, operation, goalId }));
	let writes = 0;
	try {
		const goals = [
			remote,
			...Array.from({ length: 199 }, (_, i) => ({ id: i + 100, type: 'url', name: String(i) }))
		];
		globalThis.fetch = async (url, init) => {
			if (init.method === 'POST') writes++;
			if (url.includes('/counters?')) return ok({ counters: [counter] });
			return url.endsWith('/goals') ? ok({ goals }) : ok({ counter });
		};
		assert.equal((await toggle('pause', '43')).status, 409);
		assert.equal(route.mocks.site.headerData[key], undefined);
		const paused = await (await toggle('pause')).json();
		assert.equal(paused.state, 'paused');
		assert.equal(paused.capacity.free, 0);
		assert.deepEqual(route.mocks.saved, { id: '1', patch: { [key]: true } });
		const status = async () =>
			(await (await route.POST(event({ operation: 'status' }))).json()).states[definition.eventName]
				.state;
		assert.equal(await status(), 'paused');
		assert.equal((await route.POST(event(input))).status, 409);
		assert.equal((await toggle('resume')).status, 200);
		assert.equal(await status(), 'created');
		assert.equal(route.mocks.site.headerData.untouched, 'keep');
		assert.equal(writes, 0);
	} finally {
		delete route.mocks.site.headerData[key];
		globalThis.fetch = original;
	}
});

test('endpoint rejects oversized queue before writing even with stale client capacity', async () => {
	const original = globalThis.fetch;
	let writes = 0;
	try {
		globalThis.fetch = async (url, init) => {
			if (init.method === 'POST') writes++;
			return url.endsWith('/goals')
				? ok({ goals: [{ id: 8, type: 'url', name: 'Other' }] })
				: ok({ counter });
		};
		const response = await route.POST(event({ ...input, remaining: '200' }));
		assert.equal(response.status, 409);
		assert.match((await response.json()).message, /199/);
		assert.equal(writes, 0);
	} finally {
		globalThis.fetch = original;
	}
});

test('concurrent click is locked; subsequent retry finds the goal', async () => {
	const original = globalThis.fetch;
	let release;
	let started;
	const waiting = new Promise((resolve) => (started = resolve));
	let saved = false;
	let writes = 0;
	try {
		globalThis.fetch = async (url, init) => {
			if (url.includes('?field=mirrors')) return ok({ counter });
			if (init.method === 'POST') {
				writes++;
				started();
				await new Promise((resolve) => (release = resolve));
				saved = true;
				return ok({ goal: remote });
			}
			return ok({ goals: saved ? [remote] : [] });
		};
		const first = route.POST(event(input));
		await waiting;
		assert.equal((await route.POST(event(input))).status, 409);
		release();
		assert.equal((await first).status, 200);
		assert.equal((await route.POST(event(input))).status, 200);
		assert.equal(writes, 1);
	} finally {
		globalThis.fetch = original;
	}
});

test('capacity includes unrelated goals, excludes deleted and guards the entire remaining queue', async () => {
	const goals = Array.from({ length: 199 }, (_, id) => ({
		id: id + 100,
		type: 'url',
		name: String(id)
	}));
	goals.push({ ...remote, status: 'Deleted' });
	let writes = 0;
	const api = new MetrikaApi('test', async (_url, init) => {
		if (init.method === 'POST') {
			writes++;
			goals.push(remote);
			return ok({ goal: remote });
		}
		return ok({ goals });
	});
	await assert.rejects(api.create('123', definition, 2), (e) => e.status === 409);
	assert.equal(writes, 0);
	assert.deepEqual((await api.create('123', definition)).capacity, {
		used: 200,
		limit: 200,
		free: 0
	});
	assert.equal((await api.create('123', definition)).outcome, 'existing');
	await assert.rejects(
		api.create('123', { name: 'extra', eventName: 'extra' }),
		(e) => e.status === 409
	);
	assert.equal(writes, 1);
});

test('only confirmed forms and compound scenarios can be published, in that order', async () => {
	const sources = [
		'src/lib/utils/service-order-form-id.ts',
		'src/lib/yandex-direct/form-goals.ts',
		'src/lib/yandex-direct/promo1-interest.ts',
		'src/lib/yandex-direct/site-behavior.ts',
		'src/lib/yandex-direct/goals.ts'
	].map((path) => strip(read(path)));
	const { goalsForTemplate, creationQueue } = await import(
		moduleUrl(
			`const formAcceptedEvent='form_accepted';const buttons=${read('src/lib/yandex-direct/button-goals.json')};function templateGoalName(template,id){return template.toLowerCase().replaceAll('-','_')+'_'+id;}
			${sources.join('\n')}`
		)
	);
	for (const template of ['Promo-1', 'Promo-2', 'Promo-3', 'Test']) {
		let saved = [];
		const api = new MetrikaApi('test', async (_url, init) => {
			if (init.method === 'POST') {
				const goal = { ...JSON.parse(init.body).goal, id: saved.length + 1 };
				saved.push(goal);
				return ok({ goal });
			}
			return ok({ goals: saved });
		});
		const definitions = goalsForTemplate(template, 'mebelzov.com').filter(
			(g) => g.status === 'implemented'
		);
		const queue = creationQueue(goalsForTemplate(template, 'mebelzov.com'));
		assert.deepEqual(
			queue,
			['form_accepted', 'compound'].flatMap((type) => definitions.filter((g) => g.type === type))
		);
		const all = [];
		for (let i = 0; i < queue.length; i += 200) {
			saved = [];
			const batch = queue.slice(i, i + 200);
			for (const goal of batch) assert.equal((await api.create('123', goal)).outcome, 'created');
			for (const goal of batch) assert.equal((await api.create('123', goal)).outcome, 'existing');
			all.push(...saved);
		}
		saved = all;
		assert.equal(saved.length, definitions.length);
		assert.equal(new Set(saved.map((goal) => goal.name)).size, saved.length);
		assert.ok(saved.every((goal) => goal.name.length <= 255));
	}
});

test('owner credentials: validate app and domain before replacing, never return token', async () => {
	const original = globalThis.fetch;
	const clientId = 'a'.repeat(32);
	const token = 'test-only-credential-111';
	const save = () => route.POST(event({ operation: 'save', clientId, token }));
	try {
		globalThis.fetch = async () => ok({ client_id: 'different' });
		assert.equal((await save()).status, 400);
		assert.equal(route.mocks.token, 'test');
		globalThis.fetch = async (url) =>
			url.startsWith('https://login.yandex.ru/')
				? ok({ client_id: clientId })
				: ok({ counters: [] });
		assert.equal((await save()).status, 403);
		assert.equal(route.mocks.token, 'test');
		globalThis.fetch = async (url) =>
			url.startsWith('https://login.yandex.ru/')
				? ok({ client_id: clientId })
				: ok({ counters: [counter] });
		assert.deepEqual(await (await save()).json(), { clientId });
		assert.equal(route.mocks.token, token);
		assert.equal((await route.POST(event({ operation: 'disconnect' }))).status, 200);
		assert.equal((await route.POST(event({ operation: 'status' }))).status, 409);
	} finally {
		globalThis.fetch = original;
		route.mocks.token = 'test';
	}
});
test('encrypted storage survives reopening, separates owners, domains and licenses', async () => {
	const source = read('src/lib/server/metrika-credentials.ts')
		.replace(
			"import { env } from '$env/dynamic/private';",
			"const env={FORM_CONTEXT_SECRET:'x'.repeat(32)};"
		)
		.replace("from './metrika-api'", "from '" + apiUrl + "'");
	const { credentialsFor } = await import(moduleUrl(source));
	const dir = await mkdtemp(join(tmpdir(), 'goals-test-'));
	const site = { id: '1', userId: 7, domain: 'example.test' };
	const credentials = { clientId: 'abc', token: 'unique-secret-token' };
	try {
		const store = credentialsFor(site, dir);
		await store.save(credentials);
		assert.deepEqual(await credentialsFor(site, dir).read(), credentials);
		const [file] = await readdir(dir);
		assert.equal((await readFile(join(dir, file))).includes(credentials.token), false);
		for (const change of [{ userId: 8 }, { id: '2' }, { domain: 'other.test' }])
			assert.equal(await credentialsFor({ ...site, ...change }, dir).read(), null);
		await store.save({ ...credentials, token: 'replacement' });
		assert.equal((await store.read()).token, 'replacement');
		await store.remove();
		assert.equal(await store.read(), null);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test('endpoint limits repeated authenticated requests', async (t) => {
	t.after(() => route.resetLimits());
	let response;
	for (let i = 0; i < 125; i++) response = await route.POST(event({ operation: 'invalid' }));
	assert.equal(response.status, 429);
});

test('a legacy native composite does not prevent publishing one final JS event', async () => {
	const definition = {
		name: 'ЗОВ — просмотр галереи кухонь (JS)',
		eventName: 'promo_2_zov_kitchens_gallery'
	};
	const legacy = { name: 'ЗОВ — просмотр галереи кухонь', type: 'step', id: 41 };
	const goal = {
		id: 51,
		type: 'action',
		name: definition.name,
		conditions: [{ type: 'exact', url: definition.eventName }]
	};
	assert.equal(remoteGoalState([legacy], definition).state, 'missing');
	let posted;
	let writes = 0;
	const api = new MetrikaApi('test-token', async (_url, init) => {
		if (init.method === 'POST') {
			writes++;
			posted = JSON.parse(init.body).goal;
			throw new Error('lost');
		}
		return ok({ goals: posted ? [legacy, goal] : [legacy] });
	});
	const { id, ...payload } = goal;
	assert.deepEqual(await api.create('123', definition), {
		id,
		outcome: 'existing',
		capacity: { used: 2, limit: 200, free: 198 }
	});
	assert.deepEqual(posted, payload);
	assert.deepEqual(await api.create('123', definition), {
		id,
		outcome: 'existing',
		capacity: { used: 2, limit: 200, free: 198 }
	});
	assert.equal(writes, 1);
});

test('report periods use Moscow dates, inclusive comparison across leap days and strict dates', () => {
	const now = Date.parse('2024-02-29T21:05:00Z');
	const period = (period) => route.reportRange({ period }, now);
	assert.deepEqual(period('1'), {
		start: '2024-03-01',
		end: '2024-03-01',
		previousStart: '2024-02-29',
		previousEnd: '2024-02-29'
	});
	assert.equal(period('yesterday').start, '2024-02-29');
	for (const days of ['7', '30', '90']) {
		const r = period(days);
		assert.equal((Date.parse(r.start) - Date.parse(r.previousStart)) / 86400000, Number(days));
	}
	const custom = (start, end) => route.reportRange({ period: 'custom', start, end }, now);
	assert.deepEqual(custom('2024-02-28', '2024-03-01'), {
		start: '2024-02-28',
		end: '2024-03-01',
		previousStart: '2024-02-25',
		previousEnd: '2024-02-27'
	});
	for (const invalid of ['2024-02-30', '2024-2-1', '2024-03-02', '', null])
		assert.throws(() => custom(invalid, '2024-03-01'));
	assert.throws(() => custom('2024-02-20', '2024-03-02'));
	assert.throws(() => period('bad'));
});

test('report uses only current exact goals, reads aggregate totals and verifies ownership even on cache hits', async () => {
	const original = globalThis.fetch;
	const requests = [];
	let verified = 0;
	const load = (args = {}) =>
		route.POST(
			event({
				...input,
				operation: 'report',
				period: 'custom',
				start: '2024-04-01',
				end: '2024-04-30',
				goalIds: [555],
				...args
			})
		);
	try {
		globalThis.fetch = async (url, init) => {
			if (url.endsWith('/goals'))
				return ok({ goals: [remote, { ...remote, id: 555, name: 'foreign', conditions: [] }] });
			if (url.includes('/stat/v1/data?')) {
				const q = new URL(url).searchParams;
				requests.push(q);
				assert.equal(q.get('ids'), '123');
				assert.equal(q.get('timezone'), '+03:00');
				assert.equal(init.method, 'GET');
				assert.equal(init.headers.Authorization, 'OAuth test');
				return q.get('date1') === '2024-04-01'
					? ok({
							totals: [15, 7, 2.4],
							sampled: true,
							data: [{ dimensions: [{ name: '2024-04-01' }], metrics: [15, 7, 2.4] }]
						})
					: ok({ totals: [10] });
			}
			verified++;
			return ok({ counter });
		};
		for (const change of [{ counterId: '456' }, { template: 'Promo-2' }, { period: 'invalid' }])
			assert.ok((await load(change)).status >= 400);
		const response = await load();
		assert.equal(response.status, 200);
		const result = await response.json();
		assert.deepEqual(result.rows, {
			42: {
				reaches: 15,
				reachesByDate: { '2024-04-01': 15 },
				users: 7,
				conversion: 2.4,
				previous: 10,
				change: 50
			}
		});
		assert.equal(result.sampled, true);
		assert.deepEqual(route.mocks.lastCounts, {
			start: '2024-04-01',
			end: '2024-04-30',
			forms: ['promo1-contact']
		});
		assert.deepEqual(result.comparisons[definition.eventName], {
			requests: 18,
			requestsByDate: { '2024-04-01': 7, '2024-04-05': 11 },
			goalId: 42,
			mismatchDays: 2,
			difference: -3
		});
		assert.equal(
			requests[0].get('metrics'),
			'ym:s:goal42reaches,ym:s:goal42users,ym:s:goal42conversionRate'
		);
		assert.equal(requests[0].get('dimensions'), 'ym:s:date');
		assert.equal(requests[1].has('dimensions'), false);
		assert.equal(requests[1].get('date1'), '2024-03-02');
		assert.equal(requests[1].get('date2'), '2024-03-31');
		await load();
		assert.equal(verified, 2);
		assert.equal(requests.length, 2);
		await load({ force: true });
		assert.equal(requests.length, 4);
	} finally {
		globalThis.fetch = original;
	}
});

test('40 goals fit nine reports; cache expires at 15 minutes, isolates sites and deduplicates loads', async () => {
	const original = Date.now;
	let now = Date.parse('2026-03-01');
	const ids = Array.from({ length: 40 }, (_, i) => i + 1);
	const range = route.reportRange({ period: '30' }, now);
	let calls = 0;
	const api = {
		reportTotals: async (counter, metrics, start) => {
			calls++;
			assert.ok(metrics.length <= 20);
			return {
				sampled: false,
				totals: metrics.map((name) =>
					start === range.start
						? name.includes('goal1reaches')
							? 0
							: 3
						: name === 'ym:s:goal40reaches'
							? 6
							: 0
				)
			};
		}
	};
	const load = (site = 'A') => route.goalReport(api, site, '123', ids, range, false);
	try {
		Date.now = () => now;
		const [result] = await Promise.all([load(), load()]);
		assert.equal(calls, 9);
		assert.equal(result.rows[1].change, 0);
		assert.equal(result.rows[2].change, null);
		assert.equal(result.rows[40].change, -50);
		now += 899999;
		await load();
		assert.equal(calls, 9);
		await load('B');
		assert.equal(calls, 18);
		now++;
		await load();
		assert.equal(calls, 27);
	} finally {
		Date.now = original;
	}
});

test('malformed report is not cached or replaced by zero', async () => {
	const range = route.reportRange({ period: '7' });
	const api = new MetrikaApi('test', async () => ok({ totals: [null] }));
	await assert.rejects(
		route.goalReport(api, 'C', '123', [45], range, false),
		(e) => e.status === 502
	);
	const good = new MetrikaApi('test', async (url) =>
		ok({
			totals: new URL(url).searchParams
				.get('metrics')
				.split(',')
				.map(() => 2)
		})
	);
	assert.equal((await route.goalReport(good, 'C', '123', [45], range, false)).rows[45].users, 2);
});

test('expanded goal validates the site, event and ID before loading daily traffic sources', async () => {
	const original = globalThis.fetch;
	const requests = [];
	let current = remote;
	const load = (args = {}) =>
		route.POST(
			event({
				...input,
				operation: 'details',
				goalId: '42',
				period: 'custom',
				start: '2024-02-28',
				end: '2024-03-01',
				...args
			})
		);
	const row = (source, date, n) => ({
		dimensions: [{ name: source }, { name: date }],
		metrics: [n]
	});
	try {
		globalThis.fetch = async (url, init) => {
			if (url.endsWith('/goals')) return ok({ goals: [current] });
			if (url.includes('/stat/v1/data?')) {
				const q = new URL(url).searchParams;
				requests.push(q);
				assert.equal(init.method, 'GET');
				assert.equal(q.get('metrics'), 'ym:s:goal42reaches');
				assert.equal(q.get('ids'), '123');
				assert.equal(q.get('dimensions'), 'ym:s:lastTrafficSource,ym:s:date');
				assert.equal(q.get('timezone'), '+03:00');
				assert.equal(q.get('include_undefined'), 'true');
				assert.equal(q.get('lang'), 'ru');
				assert.equal(q.get('date1'), '2024-02-28');
				assert.equal(q.get('date2'), '2024-03-01');
				return ok({
					data: [
						row('Поиск', '2024-03-01', 3),
						row('Поиск', '2024-02-28', 2),
						row('Реклама', '2024-02-28', 4),
						row(null, '2024-03-01', 1),
						row('Другое', '2024-02-29', 0)
					],
					totals: [10],
					total_rows: 5
				});
			}
			return ok({ counter });
		};
		for (const change of [
			{ counterId: '456' },
			{ goalId: '43' },
			{ template: 'Promo-2' },
			{ eventName: 'unknown' },
			{ period: 'invalid' }
		])
			assert.ok((await load(change)).status >= 400);
		assert.equal(requests.length, 0);
		const response = await load();
		assert.equal(response.status, 200);
		const report = await response.json();
		assert.deepEqual(report.daily, [6, 0, 4]);
		assert.equal(report.total, 10);
		assert.deepEqual(report.sources, [
			{ name: 'Поиск', reaches: 5 },
			{ name: 'Реклама', reaches: 4 },
			{ name: 'Источник не определён', reaches: 1 }
		]);
		await load();
		assert.equal(requests.length, 1);
		await load({ force: true });
		assert.equal(requests.length, 2);
		current = { ...remote, type: 'url' };
		assert.equal((await load()).status, 409);
		assert.equal(requests.length, 2);
	} finally {
		globalThis.fetch = original;
	}
});

test('breakdown handles a single day, long ranges, empty data, separate cache keys and malformed rows', async () => {
	let calls = 0;
	let response = { data: [], totals: [0] };
	const api = {
		goalBreakdown: async () => {
			calls++;
			return response;
		}
	};
	const load = (
		site = 'B',
		counter = '234',
		id = 42,
		start = '2024-01-01',
		end = start,
		force = false
	) => route.goalDetails(api, site, counter, id, { start, end }, force);
	assert.deepEqual((await load()).daily, [0]);
	await load();
	assert.equal(calls, 1);
	await load('C');
	await load('B', '235');
	await load('B', '234', 43);
	const long = await load('B', '234', 42, '2024-01-01', '2024-12-31');
	assert.equal(long.daily.length, 366);
	assert.equal(calls, 5);
	for (const invalid of [
		{ data: [], total_rows: 3 },
		{ data: [], totals: [10] },
		{ data: [{ dimensions: [{}, { name: '2023-12-31' }], metrics: [1] }] },
		{ data: [{ metrics: [null] }] }
	]) {
		response = invalid;
		await assert.rejects(
			load('B', '234', 42, '2024-01-01', '2024-01-01', true),
			(e) => e.status === 502
		);
	}
	assert.deepEqual((await load()).daily, [0]);
});

test('form comparison preserves zeros, distinguishes missing goals and isolates failures and cache', async () => {
	const report = {
		range: { start: '2024-05-01', end: '2024-05-15' },
		updatedAt: Date.now(),
		rows: {
			1: { reaches: 0, reachesByDate: {} },
			2: { reaches: 4, reachesByDate: { '2024-05-04': 4 } },
			3: { reaches: 3, reachesByDate: { '2024-05-05': 3 } }
		}
	};
	const forms = ['a', 'b', 'c', 'd'].map((formId, i) => ({
		formId,
		eventName: 'form_' + formId,
		goalId: i < 3 ? i + 1 : undefined
	}));
	let calls = 0;
	const load = async () => {
		calls++;
		return {
			counts: { a: 0, b: 2, c: 6, d: 7 },
			daily: { a: {}, b: { '2024-05-04': 2 }, c: { '2024-05-05': 6 }, d: { '2024-05-01': 7 } }
		};
	};
	const compare = (site = 'site', force = false, read = load) =>
		route.compareForms(report, site, 'counter', forms, read, force);
	assert.deepEqual(await compare(), {
		form_a: { mismatchDays: 0, requestsByDate: {}, requests: 0, goalId: 1, difference: 0 },
		form_b: {
			mismatchDays: 1,
			requestsByDate: { '2024-05-04': 2 },
			requests: 2,
			goalId: 2,
			difference: 2
		},
		form_c: {
			mismatchDays: 1,
			requestsByDate: { '2024-05-05': 6 },
			requests: 6,
			goalId: 3,
			difference: -3
		},
		form_d: { requests: 7 }
	});
	await compare();
	assert.equal(calls, 1);
	await compare('site', true);
	await compare('other');
	assert.equal(calls, 3);
	assert.equal(
		await compare('unavailable', false, async () => {
			throw new Error('unavailable');
		}),
		null
	);
	assert.equal((await compare('unavailable')).form_d.requests, 7);
	assert.deepEqual(await route.compareForms(report, 'site', 'counter', [], load, false), {});
	assert.equal(calls, 4);
});

test('equal totals still flag offsetting dates in closed forms; missing dates and invalid series are distinct', async () => {
	const range = route.reportRange({ period: 'custom', start: '2024-02-28', end: '2024-03-01' });
	const api = new MetrikaApi('test', async (url) => {
		const q = new URL(url).searchParams;
		if (!q.has('dimensions')) return ok({ totals: [0, 0, 0, 0] });
		return ok({
			totals: [3, 2, 20, 3, 2, 20, 4, 1, 30, 1, 1, 10],
			data: [
				{ dimensions: [{ name: '2024-03-01' }], metrics: [3, 2, 20, 2, 1, 20, 3, 1, 30, 1, 1, 10] },
				{ dimensions: [{ name: '2024-02-28' }], metrics: [0, 0, 0, 1, 1, 20, 0, 0, 0, 0, 0, 0] }
			]
		});
	});
	const report = await route.goalReport(
		api,
		'leap',
		'123',
		[1, 2, 3, 4],
		range,
		false,
		new Set([1, 2, 3])
	);
	assert.equal(report.rows[4].reachesByDate, undefined);
	const forms = [1, 2, 3].map((id) => ({
		eventName: 'event' + id,
		formId: 'form' + id,
		goalId: id
	}));
	const result = await route.compareForms(
		report,
		'leap',
		'123',
		forms,
		async () => ({
			counts: { form1: 3, form2: 3, form3: 4 },
			daily: {
				form1: { '2024-02-29': 3 },
				form2: { '2024-02-28': 1, '2024-03-01': 2 },
				form3: { '2024-03-01': 4 }
			}
		}),
		false
	);
	assert.equal(result.event1.difference, 0);
	assert.equal(result.event1.mismatchDays, 2);
	assert.equal(result.event2.mismatchDays, 0);
	assert.equal(result.event3.mismatchDays, undefined);
});

test('request list uses the verified license and hides all contact details in both sessions', async () => {
	const site = '01J00000000000000000000001';
	const id = '01J00000000000000000000002';
	access.mocks.licenses = [
		{ id: site, userId: 7, domain: 'owner.test', isActive: true, templateId: 1 }
	];
	const counts = { all: 1, sent: 0, skipped: 0, unknown: 1 };
	access.mocks.rows = {
		counts,
		total: 1,
		pages: 1,
		items: [
			{
				id,
				status: 'new',
				created_at: '2024-02-29 17:18:19',
				name: 'Private',
				phone: 'Private',
				email: 'Private',
				message: 'Private'
			}
		]
	};
	for (const editor of [false, true]) {
		const cookies = { get: (key) => (key === 'leget_goals_jwt' && !editor ? undefined : 'test') };
		const session = await access.requireGoalsSite(cookies, 'owner.test');
		const rows = await session.dayRequests('promo1-contact', '2024-02-29', 1);
		assert.equal(access.mocks.last.url, '/goals/' + site + '/requests');
		assert.deepEqual(JSON.parse(access.mocks.last.init.body), {
			form: 'promo1-contact',
			day: '2024-02-29',
			page: 1,
			delivery: 'all'
		});
		assert.deepEqual(rows, {
			reasons: {},
			counts,
			total: 1,
			pages: 1,
			items: [
				{
					id,
					time: '17:18:19',
					goalStatus: 'unknown',
					goalCounter: null,
					status: 'new',
					href: editor
						? '/crm-access?site=' + site + '&incoming=' + id
						: '/crm/incoming/' + id + '?site=' + site
				}
			]
		});
		Object.assign(access.mocks.rows.items[0], { goal_status: 'sent', goal_counter: '123' });
		access.mocks.rows.counts = { all: 4, sent: 1, skipped: 2, unknown: 1 };
		access.mocks.rows.reasons = { duplicate: 1, paused: 1 };
		const confirmed = await session.dayRequests('promo1-contact', '2024-02-29', 1, 'sent');
		assert.equal(JSON.parse(access.mocks.last.init.body).delivery, 'sent');
		assert.deepEqual(confirmed.counts, access.mocks.rows.counts);
		await assert.rejects(session.dayRequests('promo1-contact', '2024-02-29', 1, 'skipped'));
		Object.assign(access.mocks.rows.items[0], { goal_status: 'duplicate', goal_counter: null });
		const skipped = await session.dayRequests(
			'promo1-contact',
			'2024-02-29',
			1,
			'skipped',
			'duplicate'
		);
		assert.deepEqual(skipped.reasons, { duplicate: 1, paused: 1 });
		assert.equal(JSON.parse(access.mocks.last.init.body).reason, 'duplicate');
		access.mocks.rows.reasons = { duplicate: 1 };
		await assert.rejects(
			session.dayRequests('promo1-contact', '2024-02-29', 1, 'skipped', 'duplicate')
		);
		delete access.mocks.rows.reasons;
		access.mocks.rows.counts = { ...counts, all: 5 };
		await assert.rejects(session.dayRequests('promo1-contact', '2024-02-29', 1));
		access.mocks.rows.counts = counts;
		assert.equal(confirmed.items[0].goalStatus, 'sent');
		assert.equal(confirmed.items[0].goalCounter, '123');
		delete access.mocks.rows.items[0].goal_status;
		delete access.mocks.rows.items[0].goal_counter;
		await assert.rejects(session.dayRequests('promo1-contact', '2024-03-01', 1));
	}
});
test('drill down binds the form on the server and rejects invalid dates, templates and stale counters', async () => {
	const body = {
		...input,
		operation: 'requests',
		day: '2024-02-29',
		page: '2',
		form: 'attacker',
		site: 'other'
	};
	for (const change of [
		{ counterId: '456' },
		{ template: 'Promo-2' },
		{ eventName: 'unknown' },
		{ day: '2024-02-30' },
		{ page: '-1' },
		{ delivery: 'processed' },
		{ delivery: ['sent'] },
		{ delivery: 'sent', reason: 'paused' },
		{ delivery: 'skipped', reason: 'error' },
		{ delivery: 'skipped', reason: 'constructor' },
		{ delivery: 'skipped', reason: ['duplicate'] }
	]) {
		assert.ok((await route.POST(event({ ...body, ...change }))).status >= 400);
	}
	assert.equal(route.mocks.drill, undefined);
	const response = await route.POST(event(body));
	assert.equal(response.status, 200);
	assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
	assert.deepEqual(route.mocks.drill, {
		form: 'promo1-contact',
		day: '2024-02-29',
		page: 2,
		delivery: 'all'
	});
	for (const delivery of ['sent', 'skipped', 'unknown']) {
		const filtered = await route.POST(event({ ...body, delivery }));
		assert.equal(filtered.status, 200);
		assert.equal(route.mocks.drill.delivery, delivery);
	}
});

test('reason filters pass through only for skipped goals and preserve the page number', async () => {
	for (const reason of Object.keys(route.goalReasons)) {
		const response = await route.POST(
			event({
				...input,
				operation: 'requests',
				day: '2024-02-29',
				page: '2',
				delivery: 'skipped',
				reason
			})
		);
		assert.equal(response.status, 200);
		assert.deepEqual(route.mocks.drill, {
			form: 'promo1-contact',
			day: '2024-02-29',
			page: 2,
			delivery: 'skipped',
			reason
		});
	}
});
