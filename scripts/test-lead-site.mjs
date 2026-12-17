import { spawn, execFileSync, execFile } from 'node:child_process';
import { mkdtempSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dir = mkdtempSync(join(tmpdir(), 'lead-site-'));
console.log(dir);
const db = join(dir, 'lead.sqlite'),
	api = resolve('../leget-api'),
	auth = resolve('../leget-auth');
const secret = () => randomBytes(32).toString('hex');
const pass = secret(),
	fixture = secret();
const root = 'http://127.0.0.1:',
	base = root + '19473';
const env = {
	...process.env,
	APP_ENV: 'testing',
	APP_DEBUG: 'true',
	APP_KEY: 'base64:' + randomBytes(32).toString('base64'),
	JWT_SECRET: secret(),
	JWT_ALGO: 'HS256',
	DB_CONNECTION: 'sqlite',
	DB_DATABASE: db,
	DB_URL: '',
	MAIL_MAILER: 'array',
	CACHE_STORE: 'array',
	SESSION_DRIVER: 'array',
	QUEUE_CONNECTION: 'sync',
	FORM_CONTEXT_SECRET: secret(),
	SMARTCAPTCHA_SECRET: '',
	VITE_SMARTCAPTCHA_SITE_KEY: '',
	FORM_SITE_DOMAIN: '127.0.0.1',
	LEGET_PAGE_SNAPSHOT_DIR: dir,
	LEGET_API_URL: root + '19471',
	API_BACKEND_URL: root + '19471',
	PUBLIC_API_URL: root + '19471',
	PUBLIC_AUTH_URL: root + '19472',
	AUTH_BACKEND_URL: root + '19472/api',
	LEAD_RECEIVER: '19474',
	LOG_CHANNEL: 'stderr'
};
execFileSync(
	'vendor/bin/phpunit',
	['--filter=test_export_local_lead_site', 'tests/Browser/LeadSiteTest.php'],
	{
		cwd: api,
		env: { ...env, DB_DATABASE: ':memory:', LEAD_PASSWORD: pass, LEAD_FIXTURE: db },
		stdio: 'inherit'
	}
);
const sql = (q) => execFileSync('sqlite3', ['-json', db, q], { encoding: 'utf8' }).trim();
const children = [];
function launch(cwd, command, args, log) {
	const fd = openSync(join(dir, log), 'w');
	const child = spawn(command, args, { cwd, env, stdio: ['ignore', fd, fd] });
	children.push(child);
	closeSync(fd);
	child.on('exit', (code) => {
		if (code && code !== 143) console.error(log, 'exit', code);
	});
}
const receiver = createServer(async (req, res) => {
	const parts = [];
	for await (const part of req) parts.push(part);
	const body = Buffer.concat(parts).toString();
	const id = req.method === 'POST' ? 100 + uploads.length : Number(req.url.split('/').pop());
	if (req.method === 'POST') uploads.push({ url: req.url, body, auth: req.headers.authorization });
	else polls.push(id);
	if (uncertain && req.method === 'POST') {
		res.writeHead(503);
		res.end();
		return;
	}
	res.setHeader('content-type', 'application/json');
	res.end(
		JSON.stringify({
			uploading: { id, status: req.method === 'POST' ? 'UPLOADED' : 'PROCESSED', line_quantity: 1 }
		})
	);
});
const uploads = [],
	polls = [];
let uncertain = false;
const router = join(api, 'tests/Browser/lead-http.php');
const worker = (mins) =>
	new Promise((ok, fail) =>
		execFile('php', [router, String(mins)], { cwd: api, env }, (err, out) => {
			console.log(out.trim());
			if (err) fail(err);
			else ok();
		})
	);
let browser, page;
const errors = [];
try {
	await new Promise((ok, fail) => receiver.once('error', fail).listen(19474, '127.0.0.1', ok));
	launch(api, 'php', ['-S', '127.0.0.1:19471', router], 'api');
	launch(auth, 'php', ['-S', '127.0.0.1:19472', router], 'auth');
	launch(
		process.cwd(),
		'node',
		[
			'node_modules/vite/bin/vite.js',
			'dev',
			'--host',
			'127.0.0.1',
			'--strictPort',
			'--port',
			'19473'
		],
		'site'
	);
	for (let i = 0; i < 60; i++) {
		if (children.some((c) => c.exitCode !== null)) throw Error('Порт занят или сервис не запущен');
		if (
			await fetch(base + '/admin')
				.then((r) => r.ok)
				.catch(() => false)
		)
			break;
		await wait(250);
	}
	browser = await chromium.launch();
	const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
	const routeExternal = (route) => {
		const u = new URL(route.request().url());
		if (u.hostname === '127.0.0.1') return route.continue();
		if (u.hostname === 'mc.yandex.ru' && u.pathname.includes('tag.js'))
			return route.fulfill({
				contentType: 'application/javascript',
				body: "const queue=window.ym.a||[];window.ym=(counter,method,cb)=>{if(method==='reachGoal' && ['lead_qualified','qualified_lead'].includes(cb))throw Error('Цель CRM из браузера');if(method==='getClientID')cb('12345678901234567890')};queue.forEach(args=>window.ym(...args));"
			});
		return route.abort();
	};
	await context.route('**/*', routeExternal);
	page = await context.newPage();
	page.setDefaultTimeout(10000);
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('response', async (r) => {
		if (r.status() >= 400 || r.url().startsWith(base + '/forms/'))
			console.log(
				r.url().split('?')[0],
				r.status(),
				r.status() >= 400 ? (await r.text().catch(() => '')).slice(0, 200) : ''
			);
	});
	const go = async (path) => {
		await page.goto(base + path, { waitUntil: 'domcontentloaded' });
		await wait(900);
	};
	const shot = async (name) => {
		await page.screenshot({ path: join(dir, name + '.png') });
	};

	await go('/admin');
	await page.waitForLoadState('networkidle', { timeout: 30000 });
	await page.locator('input[type=email]').fill('lead@example.test');
	await page.locator('input[type=password]').fill(pass);
	await page.locator('form:has(input[type=password]) button[type=submit]').click();
	await page.locator('input[type=password]').waitFor({ state: 'detached', timeout: 12000 });
	await go('/admin/crm/settings');
	assert.ok(page.url().includes('/settings'));
	await page.getByLabel('Номер счётчика').fill('12345678');
	await page.getByLabel('Токен доступа').fill(fixture);
	await page.getByLabel('Режим').selectOption('live');
	await page.getByText('Сохранить настройки LeadID').click();
	await page.getByText('Изменения сохранены.').waitFor();

	const visit = async (path) => {
		await go(path);
		await page.mouse.move(175, 223);
		await page.mouse.wheel(0, 300);
		await page.locator('[data-lead-code] strong:visible').first().waitFor();
		await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
		await wait(250);
		await shot('header' + page.viewportSize().width);
		await page.locator('footer').last().scrollIntoViewIfNeeded();
		await wait(250);
		await shot('footer' + page.viewportSize().width);
		const codes = await page.locator('[data-lead-code] strong:visible').allTextContents();
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		assert.ok(codes.length >= 2);
		assert.equal(
			await page.locator('footer [data-lead-code] strong:visible').first().textContent(),
			codes[0]
		);
		if (page.viewportSize().width < 1024)
			assert.equal(
				await page.locator('header [data-lead-code] strong:visible').first().textContent(),
				codes[0]
			);
		assert.equal(new Set(codes).size, 1);
		assert.match(codes[0], /^\d{3} \d{3}$/);
		return codes[0];
	};
	const adminPage = page;
	const publicSession = await browser.newContext({ viewport: { width: 1366, height: 900 } });
	await publicSession.route('**/*', routeExternal);
	page = await publicSession.newPage();
	page.on('pageerror', (e) => errors.push(e.message));
	page.setDefaultTimeout(12000);
	const first = await visit('/contact?yclid=12345678901234567891&utm_source=test');
	await page.locator('#name').fill('Лид с сайта');
	await page.locator('#phone').fill('+79990000001');
	await page.locator('#message').fill('Тест формы');
	await page.locator('form:has(#phone) button[type=submit]').click();
	await page.getByText('Спасибо! Мы свяжемся с вами в ближайшее время.').waitFor();
	const rows = (q) => JSON.parse(sql(q) || '[]');
	const events = () => rows('select id from lead_events').length;
	assert.equal(events(), 0);
	assert.equal(rows('select * from lead_cards where visit_id is not null').length, 1);
	await page.setViewportSize({ width: 390, height: 844 });
	const second = await visit('/contacts?yclid=12345678901234567892');
	assert.notEqual(first, second);
	for (const width of [320, 390, 768]) {
		await page.setViewportSize({ width, height: 844 });
		const menu = page.getByRole('button', { name: 'Меню', exact: true });
		await menu.waitFor();
		const rect = await menu.boundingBox();
		assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= width, 'Меню за краем ' + width);
		await menu.click();
		await page.getByRole('button', { name: 'Закрыть меню', exact: true }).first().click();
	}

	await publicSession.close();
	page = adminPage;
	const inbox = '/admin/crm/incoming';
	await go(inbox);
	await page.getByRole('link', { name: 'Лид с сайта' }).first().click();
	const panel = page.locator('.lead.crm-panel');
	const add = async (name) => {
		await go(inbox);
		await page.getByText('Добавить офлайн-заявку', { exact: true }).click();
		await page.locator('input[name=name]').fill(name);
		await page.locator('input[name=phone]').fill('+79990000004');
		await page.getByText('Сохранить заявку', { exact: true }).click();
		await page.getByRole('link', { name }).first().click();
		await panel.getByText('Квалификация и цели').waitFor();
	};
	const status = panel.getByRole('combobox', { name: /Квалификация/ });
	const save = async () => {
		await panel.getByText('Сохранить квалификацию').click();
		await panel.getByText('Изменения сохранены.').waitFor();
	};
	const bind = async (code) => {
		await panel.getByLabel('Код с сайта').fill(code);
		await panel.getByText('Найти', { exact: true }).click();
		await panel.getByLabel(/Подтверждаю связь/).check();
	};
	const qualify = async () => {
		await status.selectOption('qualified');
		await save();
		await panel.getByText(/В очереди/).waitFor();
	};
	await panel.getByText(/Визит найден/).waitFor();
	await shot('crm');
	await qualify();
	assert.equal(events(), 1);
	await add('Звонок с сайта');
	await bind(second);
	assert.equal(events(), 1);
	await qualify();
	assert.equal(events(), 2);
	await worker(1);
	await worker(12);
	await worker(25);
	console.log(
		'Загрузки',
		uploads.length,
		'Проверки',
		polls,
		sql('select milestone,status from growth_metrika_deliveries')
	);
	assert.equal(uploads.length, 2);
	assert.equal(polls.length, 2);
	await panel.getByText('Обновить', { exact: true }).click();
	await panel.getByText(/Обработано. Привязка не подтверждена/).waitFor();
	await go('/admin/crm/insights');
	await page.getByText('Очередь передачи').waitFor();
	await page.getByText('Очередь передачи').scrollIntoViewIfNeeded();
	await shot('queue');
	const delivered = rows(
		'select s.channel,v.yclid,e.occurred_at,d.goal,d.id,d.status,d.attempts from service_requests s join lead_cards c on c.id=s.id join lead_visits v on v.id=c.visit_id join lead_events e on e.request_id=s.id join growth_metrika_deliveries d on d.lead_event_id=e.id'
	);
	assert.equal(delivered.length, 2);
	for (const d of delivered) {
		assert.equal(d.status, 'delivered');
		assert.equal(d.attempts, 2);
		const upload = uploads.find((u) => u.url.endsWith('LEGET' + d.id));
		assert.ok(upload.url.startsWith('/management/v1/counter/12345678/offline_conversions/upload?'));
		assert.ok(upload.auth === 'OAuth ' + fixture);
		assert.ok(upload.body.includes('name="file"'));
		const expected = d.channel === 'online' ? '12345678901234567891' : '12345678901234567892';
		assert.equal(d.yclid, expected);
		assert.ok(
			upload.body.includes(
				'Yclid,Target,DateTime\n' +
					expected +
					',qualified_lead,' +
					Date.parse(d.occurred_at.replace(' ', 'T') + '+03:00') / 1000 +
					'\n'
			)
		);
		assert.ok(!/7999000000|Лид с сайта|Тест формы|Звонок с сайта|Price|Currency/.test(upload.body));
	}
	assert.equal(await page.getByText(/Обработана. Привязка не подтверждена/).count(), 2);
	const links = page.getByRole('link', { name: 'Открыть обращение' });
	assert.equal(await links.count(), 2);
	await links.first().click();
	await panel.getByText('Квалификация и цели').waitFor();
	await panel.getByText(/Обработано. Привязка не подтверждена/).waitFor();
	console.log('PASS: две подтверждённые цели без дублей и контактных данных');
	await go(inbox);
	await page.getByText('Не проверены', { exact: true }).click();
	await page.getByText('Найдено обращений · 0').waitFor();
	await page.getByText(/Сводка по каналам/).click();
	await shot('summary');
	await page.getByText('Ошибка передачи', { exact: true }).click();
	await page.getByText('Найдено обращений · 0').waitFor();
	await page.getByRole('link', { name: 'Звонок с сайта' }).first().click();
	await panel.getByText('Квалификация и цели').waitFor();
	await panel.getByText(/Обработано. Привязка не подтверждена/).waitFor();
	await panel.getByText('Сохранить квалификацию').click();
	await panel.getByText('Изменения сохранены.').waitFor();
	await worker(30);
	assert.equal(uploads.length, 2);
	// A fresh visitor with no ad identifier. Don't use the CRM session on the site.
	const crm = page;
	const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
	await guest.route('**/*', routeExternal);
	page = await guest.newPage();
	page.setDefaultTimeout(12000);
	const natural = await visit('/contacts?utm_source=organic');
	await page.getByRole('link', { name: 'Политика конфиденциальности' }).first().click();
	await page.waitForURL('**/privacy');
	await page.locator('[data-lead-code] strong:visible').first().waitFor();
	assert.equal(
		await page.locator('[data-lead-code] strong:visible').first().textContent(),
		natural
	);
	await guest.close();
	page = crm;
	await add('Поздний звонок');
	await status.selectOption('qualified');
	await save();
	assert.equal(events(), 3);
	await worker(1);
	assert.equal(uploads.length, 2);
	const original = rows('select occurred_at from lead_events order by occurred_at desc limit 1')[0]
		.occurred_at;
	await bind(natural.replace(' ', ''));
	await qualify();
	await worker(1);
	await worker(12);
	await worker(25);
	assert.equal(uploads.length, 3);
	assert.equal(polls.length, 3);
	assert.ok(
		uploads[2].body.includes(
			'ClientId,Target,DateTime\n12345678901234567890,qualified_lead,' +
				Date.parse(original.replace(' ', 'T') + '+03:00') / 1000 +
				'\n'
		)
	);
	console.log('PASS: поздняя привязка без yclid и исходное время');
	await add('Дубль обращения');
	await status.selectOption('rejected');
	await panel.getByRole('combobox', { name: /Причина отклонения/ }).selectOption('duplicate');
	await panel
		.getByLabel(/Номер основного обращения/)
		.fill(rows("select id from service_requests where channel='online'")[0].id);
	await save();
	await panel.getByText('Открыть основное обращение').waitFor();
	assert.equal(events(), 3);
	await add('Проверка отмены');
	await bind(first);
	await qualify();
	await status.selectOption('rejected');
	await panel.getByRole('combobox', { name: /Причина отклонения/ }).selectOption('spam');
	await panel.getByLabel('Причина исправления').fill('Контроль отмены');
	await save();
	await panel.getByText(/Отменено/).waitFor();
	await worker(2);
	assert.equal(uploads.length, 3);
	await go('/admin/crm/settings');
	await page.getByLabel('Режим').selectOption('dry_run');
	await page.getByText('Сохранить настройки LeadID').click();
	await page.getByText('Изменения сохранены.').waitFor();
	await add('Проверка режима');
	await bind(second);
	await status.selectOption('qualified');
	await save();
	await panel.getByText(/Проверка без отправки/).waitFor();
	await worker(3);
	assert.equal(uploads.length, 3);
	assert.equal(polls.length, 3);
	console.log('PASS: дубль, отклонение, отмена и проверка без отправки');
	await go('/admin/crm/settings');
	await page.getByLabel('Режим').selectOption('live');
	await page.getByText('Сохранить настройки LeadID').click();
	await page.getByText('Изменения сохранены.').waitFor();
	await worker(4);
	assert.equal(uploads.length, 3);
	await add('Проверка сверки');
	await bind(natural);
	await qualify();
	uncertain = true;
	await worker(1);
	await worker(12);
	await worker(25);
	assert.equal(uploads.length, 4);
	assert.equal(polls.length, 3);
	await panel.getByText('Обновить', { exact: true }).click();
	await panel.getByText(/Нужна сверка/).waitFor();
	await go('/admin/crm/insights');
	await page.getByLabel('Итог сверки').fill('Контрольный файл найден в имитаторе');
	await page.getByLabel('Номер найденной загрузки').fill('103');
	await page.getByText('Проверить найденную загрузку').click();
	await page.getByText('Результат сверки сохранён.').waitFor();
	await worker(2);
	await worker(15);
	assert.equal(uploads.length, 4);
	assert.equal(polls.length, 4);
	assert.equal(polls[3], 103);
	assert.equal(
		rows("select count(*) n from growth_metrika_deliveries where status='delivered'")[0].n,
		4
	);

	console.log('PASS: HTTP 503 → сверка в CRM → GET без повторной загрузки');
	// Simulate a blocked counter, then a late script on the original visit.
	uncertain = false;
	const delayed = await browser.newContext({ viewport: { width: 1366, height: 900 } });
	let blocked = true;
	await delayed.route('**/*', (route) =>
		blocked && new URL(route.request().url()).hostname === 'mc.yandex.ru'
			? route.abort()
			: routeExternal(route)
	);
	page = await delayed.newPage();
	page.on('pageerror', (e) => errors.push(e.message));
	page.setDefaultTimeout(12000);
	const waiting = await visit('/contact?utm_source=delayed');
	await page.locator('#name').fill('Отложенная Метрика');
	await page.locator('#phone').fill('+79990000005');
	await page.locator('form:has(#phone) button[type=submit]').click();
	await page.getByText('Спасибо! Мы свяжемся с вами в ближайшее время.').waitFor();
	const visitorPage = page;
	page = crm;
	await go(inbox);
	await page.getByRole('link', { name: 'Отложенная Метрика' }).first().click();
	await panel.getByText(/Нет привязки/).waitFor();
	await status.selectOption('qualified');
	await save();
	await worker(1);
	assert.equal(uploads.length, 4);
	blocked = false;
	page = visitorPage;
	assert.equal(await visit('/contact'), waiting);
	await delayed.close();
	page = crm;
	await worker(1);
	await worker(12);
	await worker(24);
	assert.equal(uploads.length, 5);
	assert.equal(polls.length, 5);
	assert.equal(new Set(uploads.map((item) => item.url)).size, 5);
	await panel.getByText('Обновить', { exact: true }).click();
	await panel.getByText(/Обработано. Привязка не подтверждена/).waitFor();
	console.log('PASS: форма при блокировке счётчика и запоздалый ClientID');
	assert.deepEqual(errors, []);
} catch (e) {
	console.error(e.stack);
	if (page)
		console.log(
			(
				await page
					.locator('body')
					.innerText()
					.catch(() => '')
			).slice(0, 1200)
		);
	process.exitCode = 1;
} finally {
	await browser?.close();
	for (const child of children) child.kill();
	receiver.close();
}
