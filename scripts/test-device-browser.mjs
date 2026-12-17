import { build } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// Exercise the real field, toolbar, visibility and component binding without a live license.
const entry = resolve('device-entry.js');
const field = resolve('DeviceExample.svelte');
const result = await build({
	configFile: false,
	logLevel: 'error',
	resolve: { alias: { $lib: resolve('src/lib') } },
	plugins: [
		{
			name: 'device-fixture',
			enforce: 'pre',
			resolveId(id) {
				if (id === '$app/environment') return '\0environment';
				if (id === entry || id === field) return id;
				if (id.endsWith('SingleVersionSettings.svelte') || id.endsWith('PromoMotion.svelte'))
					return '\0unused';
				if (id.endsWith('/page-edit') || id.endsWith('/page-edit.ts')) return '\0save';
			},
			load(id) {
				if (id === '\0environment') return 'export const browser=true;';
				if (id === '\0unused') return 'export default function() {}';
				if (id === '\0save')
					return `
					export function saveComponentData({device}, type, data) {
						return device.content(type).save(device.target,device.text(),data,async payload => window.saved=payload);
					}`;
				if (id === entry)
					return `
					import './src/routes/layout.css';
					import {mount} from 'svelte';
					import Component from '$lib/components/EditableComponent.svelte';
					import {DeviceContent} from '$lib/utils/device-content';
					import {editStore} from '$lib/stores/edit.svelte';
					import Example from '${field}';
					window.editor=editStore;
					const content=new DeviceContent({title:'Desktop',_tabletContent:{title:'Tablet'}});
					mount(Component,{target:document.querySelector('section'),props:{
						component:Example,componentType:'Example',data:content.read('desktop'),isEditable:true,
						editContext:{device:{target:'desktop',content:()=>content,text:()=>editStore.isSaving}}
					}});`;
				if (id === field)
					return `
					<script>
						import EditableField from '$lib/components/EditableField.svelte';
						import {saveComponentData} from '$lib/utils/page-edit';
						let {data=$bindable(),editContext}=$props();
						async function save(title){
							const next={...data,title};
							await saveComponentData(editContext,'Example',next);
							data=next;
						}
					</script>
					<EditableField fieldKey="Example.title" label="Заголовок" value={data.title} isEditable onSave={save}>
						{#snippet children(value)}<h1>{value}</h1>{/snippet}
					</EditableField>`;
			}
		},
		svelte({ configFile: false }),
		tailwindcss()
	],
	build: { write: false, lib: { entry, formats: ['es'] } }
});
const files = (result.output ? result : result[0]).output;
const browser = await chromium.launch();
try {
	for (const width of [1280, 820, 360, 320]) {
		const page = await browser.newPage({ viewport: { width, height: 720 } });
		page.setDefaultTimeout(3000);
		page.on('pageerror', (error) => console.error(error));
		await page.setContent('<section style="margin-top:100px;height:300px"></section>');
		await page.addStyleTag({
			content: files
				.filter((f) => f.fileName.endsWith('.css'))
				.map((f) => f.source)
				.join('\n')
		});
		await page.addScriptTag({
			type: 'module',
			content: files.find((f) => f.type === 'chunk').code
		});
		for (const [label, expected, change] of [
			['Телефон', 'Tablet', 'Phone'],
			['Планшет', 'Tablet', 'Tablet2'],
			['Компьютер', 'Desktop', 'Desktop2'],
			['Телефон', 'Phone', '']
		]) {
			await page.locator('h1').click();
			const pencil = page.getByRole('button', { name: 'Редактировать: Заголовок' });
			if (width > 600) await pencil.hover();
			else await pencil.click();
			const menu = page.getByRole('group', { name: 'Редактировать текст для устройства' });
			assert.deepEqual(await menu.locator('button').allTextContents(), [
				'Компьютер',
				'Планшет',
				'Телефон'
			]);
			const box = await menu.boundingBox();
			assert.ok(box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
			await menu.getByRole('button', { name: label }).click();
			assert.equal(await page.evaluate(() => window.editor.activeField.value), expected);
			await page.evaluate(async (value) => {
				window.editor.setDraft(value);
				await window.editor.save();
			}, change);
		}
		assert.equal(await page.locator('h1').textContent(), 'Tablet2');
		await page.locator('h1').click();
		await page.locator('select').selectOption('tablet');
		await page.getByRole('switch').click();
		assert.deepEqual(await page.evaluate(() => window.saved._tabletContent.hiddenFields), [
			'title'
		]);
		await page.locator('select').selectOption('phone');
		await page.waitForSelector('[role=switch][aria-checked=true]');
		await page.close();
		console.log('Device menu and visibility OK', width);
	}
} finally {
	await browser.close();
}
