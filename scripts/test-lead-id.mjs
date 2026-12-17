import test from 'node:test';
import assert from 'node:assert/strict';
import { landingFields, formatCode } from '../src/lib/growth/lead-id.ts';
test('только допустимые поля и строковые идентификаторы', () => {
	const fields = landingFields(
		new URL(
			'https://example.test/shop?phone=123&email=test&yclid=1234567890123456789012&utm_source=poisk&utm_content=a%40b.com'
		)
	);
	assert.deepEqual(fields, {
		entry: '/shop',
		yclid: '1234567890123456789012',
		'campaign[utm_source]': 'poisk'
	});
	assert.equal(formatCode('048729'), '048 729');
	assert.deepEqual(landingFields(new URL('https://example.test/?utm_campaign=123')), {
		entry: '/',
		'campaign[utm_campaign]': '123'
	});
});
