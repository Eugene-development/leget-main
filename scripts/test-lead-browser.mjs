import { build } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const result = await build({
	configFile: false,
	resolve: { alias: { $lib: resolve('src/lib') } },
	plugins: [
		svelte({ configFile: false }),
		{
			name: 'lead-test',
			resolveId(id) {
				if (id.endsWith('lead-entry')) return resolve('lead-entry.js');
			},
			load(id) {
				if (id === resolve('lead-entry.js'))
					return "import {startLead,stopLead} from './src/lib/growth/lead-id.ts';window.startLead=startLead;window.stopLead=stopLead;import {mount} from 'svelte';import Panel from './src/lib/crm/LeadPanel.svelte';if(window.input)mount(Panel,{target:document.body,props:window.input});";
			}
		}
	],
	build: { write: false, lib: { entry: 'lead-entry', formats: ['es'] } }
});
const files = (result.output ? result : result[0]).output;
const script = files.find((f) => f.type === 'chunk').code;
const css = files
	.filter((f) => f.fileName.endsWith('.css'))
	.map((f) => f.source)
	.join('\n');
const browser = await chromium.launch();
const php = spawn(
	'vendor/bin/phpunit',
	['--filter', 'test_browser_bridge', 'tests/Browser/LeadBrowserTest.php'],
	{ cwd: '../leget-api', stdio: ['pipe', 'pipe', 'inherit'] }
);
const lines = createInterface({ input: php.stdout })[Symbol.asyncIterator]();
async function read() {
	for (;;) {
		const { done, value } = await lines.next();
		if (done) throw Error('PHP завершился');
		if (value.startsWith('BRIDGE ')) return JSON.parse(value.slice(7));
		console.log(value);
	}
}
function send(path, body) {
	php.stdin.write(JSON.stringify({ path, body }) + '\n');
	return read();
}
try {
	const { site, id } = await read();
	const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
	page.setDefaultTimeout(4500);
	page.on('pageerror', console.error);
	let input = null;
	let visits = 0;
	await page.route('**/*', async (route) => {
		const req = route.request(),
			url = new URL(req.url());
		if (url.pathname === '/')
			return route.fulfill({
				contentType: 'text/html',
				body:
					'<!doctype html><meta charset="utf-8"><style>' +
					css +
					'</style><body><script>window.input=' +
					JSON.stringify(input) +
					'</script><script type="module">' +
					script +
					'</script></body>'
			});
		if (url.pathname === '/forms/lead-visit') {
			visits++;
			return route.fulfill({
				json: { ticket: 'fixture-' + visits, code: visits === 1 ? '048729' : '002901' }
			});
		}
		if (!url.pathname.startsWith('/crm/api/')) return route.abort();
		const result = await send(
			url.pathname.replace('/crm/api/', '/crm/') + url.search,
			req.postDataJSON()
		);
		if (result.status >= 400) console.error(result.status, result.body?.message);
		return route.fulfill({ status: result.status, json: result.body });
	});
	await page.goto('http://localhost/');
	await page.evaluate(() => {
		document.body.innerHTML =
			'<header><a href="tel:123">Телефон</a></header><nav><a href="tel:123">Телефон</a></nav><section><a href="tel:456">Телефон партнёра</a></section><footer><a href="tel:123">Телефон</a></footer>';
		window.startLead('123', 'https://example.test/?yclid=1');
	});
	await page.locator('footer strong').waitFor();
	assert.deepEqual(
		await page.locator('[data-lead-code] strong').allTextContents(),
		Array(3).fill('048 729')
	);
	await page.evaluate(() => window.startLead('123', 'https://example.test/catalog'));
	assert.equal(visits, 1);
	await page.evaluate(() => window.startLead('123', 'https://example.test/?yclid=2'));
	await page
		.locator('footer strong')
		.getByText('002 901')
		.or(page.locator('footer strong').filter({ hasText: '002 901' }))
		.first()
		.waitFor();
	assert.equal(visits, 2);
	await page.evaluate(() => window.stopLead());
	assert.equal(await page.locator('[data-lead-code]').count(), 0);
	input = { site, base: '/crm', settings: true };
	await page.reload();
	await page.getByLabel('Номер счётчика').fill('123');
	await page.getByLabel('Токен доступа').fill('fixture');
	await page.getByLabel('Режим').selectOption('live');
	await page.getByText('Сохранить настройки LeadID').click();
	await page.getByText('Изменения сохранены.').waitFor();
	input = { site, base: '/crm', id };
	await page.reload();
	await page.getByLabel('Код с сайта').fill('048 729');
	await page.getByText('Найти', { exact: true }).click();
	await page.getByLabel(/Подтверждаю связь/).check();
	await page.getByRole('combobox', { name: /Квалификация/ }).selectOption('qualified');
	await page.getByText('Сохранить квалификацию').click();
	await page.getByText(/В очереди/).waitFor();
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
	for (const status of ['Файл принят', 'Обработано. Привязка не подтверждена']) {
		assert.equal((await send('worker')).sent, 1);
		await page.getByText('Обновить', { exact: true }).click();
		await page.getByText(new RegExp(status)).waitFor();
	}
	input = { site, base: '/crm' };
	await page.reload();
	await page.getByText('Нет привязки', { exact: true }).click();
	await page.getByText('Найдено обращений · 0').waitFor();
	php.stdin.end('{"path":"done"}\n');
	for await (const line of lines) console.log(line);
	assert.equal(php.exitCode ?? (await new Promise((r) => php.on('exit', r))), 0);
	console.log(
		'PASS: Настройки → звонок → код → квалификация → очередь → приём → обработка → фильтр'
	);
} finally {
	php.kill();
	await browser.close();
}
