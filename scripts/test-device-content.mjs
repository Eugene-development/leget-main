import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/utils/device-content.ts', import.meta.url), 'utf8');
const { DeviceContent } = await import(
	'data:text/javascript;base64,' +
		Buffer.from(
			ts.transpileModule(source, {
				compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
			}).outputText
		).toString('base64')
);

let stored;
async function save(content, target, changes, text = false) {
	const next = { ...content.read(target), ...changes };
	await content.save(target, text, next, async (payload) => {
		payload._componentId = 'id';
		stored = JSON.parse(JSON.stringify(payload));
	});
	assert.equal(next._componentId, 'id');
	return new DeviceContent(stored);
}

let block = new DeviceContent({
	title: 'Desktop',
	heroVersion: 'v2',
	hiddenFields: ['old'],
	cards: [{ title: 'A', image: '1' }, { title: 'B' }]
});
assert.equal(block.read('phone').title, 'Desktop');
block = await save(
	block,
	'phone',
	{ title: 'Mobile', cards: [{ title: 'Phone A', image: '1' }, { title: 'B' }] },
	true
);
assert.equal(stored.title, 'Desktop');
assert.equal(stored.cards[0].title, 'A');
block = await save(
	block,
	'desktop',
	{ title: 'New', cards: [{ title: 'A', image: '2' }, { title: 'C' }] },
	true
);
assert.equal(block.read('phone').title, 'Mobile');
assert.deepEqual(block.read('phone').cards, [{ title: 'Phone A', image: '2' }, { title: 'C' }]);
block = await save(block, 'desktop', { hiddenFields: [], heroVersion: 'disabled' });
assert.deepEqual(block.read('phone').hiddenFields, ['old']);
assert.equal(block.read('phone').heroVersion, 'v2');
block = await save(block, 'phone', { hiddenFields: ['title'], heroVersion: 'disabled' });
block = await save(block, 'desktop', { heroVersion: 'v1' });
assert.equal(block.read('phone').heroVersion, 'disabled');
assert.deepEqual(block.read('desktop').hiddenFields, []);
block = await save(block, 'phone', { heroVersion: 'v2', hiddenFields: [] });
assert.equal(block.read('desktop').heroVersion, 'v1');
assert.deepEqual(block.read('phone').hiddenFields, []);
await assert.rejects(
	block.save('phone', true, { title: 'fail' }, async () => {
		throw Error('rejected');
	})
);
assert.equal(block.read('phone').title, 'Mobile');
assert.equal(new DeviceContent({ title: 'A', mobileTitle: 'B' }, true).read('phone').title, 'B');
const header = await save(new DeviceContent({}), 'phone', {
	disabledServices: ['/a'],
	phone: '123',
	logoUrl: 'logo'
});
assert.deepEqual(header.read('desktop'), { logoUrl: 'logo', _componentId: 'id' });
assert.equal(header.read('phone').phone, '123');
console.log('Device content, visibility, layout, legacy hero and rollback OK');

let cascade = new DeviceContent({ title: 'Компьютер', cards: [{ label: 'A', subtitle: 'B' }] });
cascade = await save(
	cascade,
	'tablet',
	{ title: 'Планшет', cards: [{ label: 'T', subtitle: 'B' }] },
	true
);
assert.equal(cascade.read('phone').title, 'Планшет');
assert.equal(cascade.read('desktop').title, 'Компьютер');
cascade = await save(
	cascade,
	'phone',
	{ title: 'Телефон', cards: [{ label: 'T', subtitle: 'P' }] },
	true
);
cascade = await save(
	cascade,
	'tablet',
	{ title: 'Планшет 2', cards: [{ label: 'T2', subtitle: 'B' }] },
	true
);
assert.deepEqual(cascade.read('phone').cards, [{ label: 'T2', subtitle: 'P' }]);
assert.equal(cascade.read('phone').title, 'Телефон');
cascade = await save(
	cascade,
	'phone',
	{ title: ' ', cards: [{ label: 'T2', subtitle: '' }] },
	true
);
assert.equal(cascade.read('phone').title, 'Планшет 2');
assert.deepEqual(cascade.read('phone').cards, [{ label: 'T2', subtitle: 'B' }]);
cascade = await save(cascade, 'tablet', { title: '<!--leget-rich-text:v1--><p><br></p>' }, true);
assert.equal(cascade.read('phone').title, 'Компьютер');
assert.equal(cascade.read('tablet').title, 'Компьютер');
cascade = await save(cascade, 'tablet', { hiddenFields: ['title'], heroVersion: 'disabled' });
assert.equal(cascade.read('phone').heroVersion, undefined);
assert.equal(cascade.read('phone').hiddenFields, undefined);
assert.equal(cascade.read('desktop').hiddenFields, undefined);
cascade = await save(cascade, 'desktop', { hiddenFields: ['cards'], heroVersion: 'disabled' });
assert.deepEqual(cascade.read('tablet').hiddenFields, ['title']);
assert.notEqual(cascade.read('phone').heroVersion, 'disabled');
assert.equal(cascade.read('tablet').heroVersion, 'disabled');
console.log('Tablet fallback, clearing nested overrides and independent visibility OK');
