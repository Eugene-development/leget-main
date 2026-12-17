import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { isContactPhone } from '../src/lib/utils/phone-validation.js';

const phoneUrl = JSON.stringify(
	new URL('../src/lib/utils/phone-validation.js', import.meta.url).href
);
const phoneSource = readFileSync(
	new URL('../src/lib/utils/phone.ts', import.meta.url),
	'utf8'
).replace("'./phone-validation.js'", phoneUrl);
const phoneJs = ts.transpileModule(phoneSource, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
}).outputText;
const { cleanPhone, formatPhone, isValidPhone } = await import(
	`data:text/javascript;base64,${Buffer.from(phoneJs).toString('base64')}`
);
for (const bad of ['+7 (999) 000-00-00я', '+79990a000000', 'A89990000000', '7999000000012345']) {
	assert.equal(isContactPhone(bad), false);
	assert.equal(isContactPhone(cleanPhone(bad)), false);
	assert.equal(isValidPhone(formatPhone(bad)), false);
}
assert.equal(isContactPhone('+1 (555) 123-4567'), true);
assert.equal(cleanPhone('+7 (999) 000-00-00'), '+79990000000');
assert.equal(isValidPhone(formatPhone('89990000000')), true);

const source = readFileSync(
	new URL('../src/lib/utils/form-submission.ts', import.meta.url),
	'utf8'
).replace(
	"import { getAuthApiUrl } from '$lib/utils/config';",
	"const getAuthApiUrl = () => 'https://auth.example/api';"
);
const resolvableSource = source
	.replace("'./phone-validation.js'", phoneUrl)
	.replace(
		"'./user-error.js'",
		JSON.stringify(new URL('../src/lib/utils/user-error.js', import.meta.url).href)
	);
const { outputText } = ts.transpileModule(resolvableSource, {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
});
const { createFormSender, onFormAccepted, recordFormVerification } = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const accepted = [];
const unsubscribe = onFormAccepted((formId) => accepted.push(formId));
globalThis.window = {
	location: { href: 'https://tenant.example/contact', pathname: '/contact' }
};
globalThis.document = { cookie: '' };
const send = createFormSender('test-form');
const calls = [];
let fail = true;
globalThis.fetch = async (url, options) => {
	calls.push({
		url,
		key: options.body.get('submission_key'),
		form: options.body.get('form_id'),
		type: options.body.get('service_type')
	});
	if (fail) throw new Error('network lost');
	return new Response(
		JSON.stringify({ success: true, id: 'test-id', status: 'new', mail_status: 'pending' }),
		{ status: 202 }
	);
};
const payload = { service_type: 'consultation', name: 'TEST', phone: '+79990000000' };
for (const phone of ['+79990000000a', '+7 (999) 00Я-00-00', '1234567#', '1234567+89']) {
	await assert.rejects(send({ ...payload, phone }), /номер телефона/);
	const data = new FormData();
	data.set('phone', phone);
	await assert.rejects(send(data), /номер телефона/);
}
assert.equal(calls.length, 0, 'Invalid phones must never reach fetch');
await assert.rejects(send(payload));
assert.equal(accepted.length, 0, 'request failure is not acceptance');
fail = false;
const results = await Promise.all([send(payload), send(payload)]);
assert.equal(calls.length, 2, 'double click must share a request');
assert.equal(accepted.length, 1, 'a successful receipt emits one event');
assert.equal(accepted[0], 'test-form', 'only the stable form ID is passed to the subscriber');
assert.equal(calls[0].key, calls[1].key, 'retry must retain idempotency key');
assert.equal(results[0].mail_status, 'pending');
assert.equal(calls[1].form, 'test-form');
assert.equal(calls[1].url, '/forms/service-request');
await send(payload);
assert.notEqual(calls[2].key, calls[1].key, 'new accepted submission gets a fresh key');
fail = true;
await assert.rejects(send(payload));
await assert.rejects(send({ ...payload, phone: '+79990000001' }));
assert.notEqual(calls[3].key, calls[4].key);
globalThis.fetch = async () => new Response(JSON.stringify({ success: true }), { status: 200 });
await assert.rejects(send(payload), 'success without database id is not acceptance');
assert.equal(accepted.length, 2, 'a response without a receipt emits no event');
unsubscribe();
console.log(
	'PASS: single request, double click, network retry, changed data, accepted-pending response, required database receipt.'
);

const leadReceipts = [];
const stopLead = onFormAccepted((formId, receipt) => leadReceipts.push({ formId, ...receipt }));
const sendLead = createFormSender('promo2-lead-catcher');
let leadKey;
globalThis.fetch = async (_url, { body }) => {
	leadKey = body.get('submission_key');
	throw new Error('receipt lost');
};
const submitEvent = { isTrusted: true };
recordFormVerification(submitEvent, {
	formId: 'promo2-lead-catcher',
	ticket: Promise.resolve('old'),
	signals: '{}',
	caught: false
});
await assert.rejects(sendLead(payload, 'service-request', submitEvent));
const retryEvent = { isTrusted: true };
recordFormVerification(retryEvent, {
	formId: 'promo2-lead-catcher',
	ticket: Promise.resolve('fresh'),
	signals: '{"changed":true}',
	caught: true
});
globalThis.fetch = async (_url, { body }) => {
	assert.equal(body.get('submission_key'), leadKey);
	assert.equal(body.get('form_ticket'), 'fresh');
	assert.equal(body.get('human_signals'), '{"changed":true}');
	assert.equal(body.get('company_fax'), '1');
	return new Response(JSON.stringify({ success: true, id: 'lead-id', goal_eligible: true }), {
		status: 202
	});
};
await sendLead(payload, 'service-request', retryEvent);
assert.deepEqual(leadReceipts, [
	{
		formId: 'promo2-lead-catcher',
		goalEligible: true,
		event: retryEvent
	}
]);
stopLead();
console.log(
	'PASS: protected lead retry keeps the key and carries the trusted submit and server decision.'
);

// A tenant's edited heading must be captured at submit time, not frozen on component mount.
const { formHeading } = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
class HeadingElement {
	constructor(text = '', parent = null) {
		this.text = text;
		this.parentElement = parent;
	}
	querySelector() {
		return this.text ? { textContent: this.text } : null;
	}
}
globalThis.HTMLElement = HeadingElement;
document.body = new HeadingElement();
const section = new HeadingElement('  Закажите\n кухню мечты  ', document.body);
const form = new HeadingElement('', section);
assert.equal(formHeading({ currentTarget: form }), 'Закажите кухню мечты');
section.text = 'Обновлённый заголовок';
assert.equal(formHeading({ currentTarget: form }), 'Обновлённый заголовок');
assert.equal(formHeading(), undefined);
let capturedTitle;
globalThis.fetch = async (_url, options) => {
	capturedTitle = options.body.get('form_title');
	return new Response(
		JSON.stringify({ success: true, id: 'title-test', status: 'new', mail_status: 'sent' })
	);
};
await createFormSender('heading-test')({ service_type: 'contact' }, 'service-request', {
	currentTarget: form
});
assert.equal(capturedTitle, 'Обновлённый заголовок');
console.log('PASS: current visible form heading is included in the submission.');

// Only bounded advertising fields are captured. The snapshot must stay stable
// when a tracking cookie appears between a lost response and its HTTP retry.
const { formAttribution } = await import(
	`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
globalThis.window = {
	location: {
		href: 'https://tenant.example/calculator?utm_source=last&yclid=123',
		pathname: '/calculator'
	}
};
document.cookie = `leget_attr=${encodeURIComponent(JSON.stringify({ first: { utm_source: 'first', utm_medium: 'cpc', utm_campaign: 'x'.repeat(150), yclid: '123', phone: 'private' } }))}; _ym_uid=456`;
assert.deepEqual(formAttribution(), {
	utm_source: 'first',
	utm_medium: 'cpc',
	utm_campaign: 'x'.repeat(120),
	yclid: '123',
	metrika_client_id: '456'
});
const attributionCalls = [];
let attributionLost = true;
globalThis.fetch = async (_url, options) => {
	attributionCalls.push({
		key: options.body.get('submission_key'),
		attribution: options.body.get('attribution')
	});
	if (attributionLost) throw new Error('response lost');
	return new Response(
		JSON.stringify({ success: true, id: 'attribution-test', status: 'new', mail_status: 'sent' })
	);
};
const sendAttributed = createFormSender('attribution-test');
await assert.rejects(sendAttributed(payload));
document.cookie = '_ym_uid=789';
attributionLost = false;
await sendAttributed(payload);
assert.equal(attributionCalls[0].key, attributionCalls[1].key);
assert.equal(attributionCalls[0].attribution, attributionCalls[1].attribution);
window.location = {
	href: 'https://tenant.example/reset-password?token=secret&email=private',
	pathname: '/reset-password'
};
assert.deepEqual(formAttribution(), {});
console.log(
	'PASS: bounded attribution, no private fields, stable retry snapshot, recovery exclusion.'
);

const estimateCalls = [];
const staleSender = createFormSender('kitchen-estimate');
globalThis.fetch = async (_url, options) => {
	estimateCalls.push(options.body.get('submission_key'));
	return new Response(
		JSON.stringify({ success: false, errors: { estimate_version: ['Server-only diagnostic'] } }),
		{ status: 422 }
	);
};
await assert.rejects(
	staleSender({ service_type: 'kitchen-estimate', estimate_version: 'old' }),
	(error) => {
		assert.equal(error.code, 'estimate_stale');
		assert.equal(error.message, 'Правила расчёта изменились. Рассчитайте стоимость ещё раз.');
		assert.equal('errors' in error, false);
		return true;
	}
);
globalThis.fetch = async (_url, options) => {
	estimateCalls.push(options.body.get('submission_key'));
	return new Response(
		JSON.stringify({ success: true, id: 'fresh-estimate', status: 'new', mail_status: 'pending' }),
		{ status: 202 }
	);
};
await staleSender({ service_type: 'kitchen-estimate', estimate_version: 'fresh' });
assert.notEqual(estimateCalls[0], estimateCalls[1], 'recalculated version gets a fresh key');
console.log('PASS: safe stale-estimate code, recalculated retry uses new version/key.');

const deliveryCalls = [];
globalThis.fetch = async (url, options) => {
	if (url === '/forms/goal-result') {
		deliveryCalls.push(Object.fromEntries(options.body));
		assert.equal(options.keepalive, true);
		throw new Error('tracking offline');
	}
	return Response.json({success:true,id:'new-id',goal_eligible:true,goal_receipt:'private-ticket'});
};
const stopDelivery = onFormAccepted((_form, receipt) => receipt.claimDelivery()('sent','123'));
const confirmed = await createFormSender('promo1-contact')({name:'Private',message:'Secret'});
assert.equal(confirmed.id,'new-id');
assert.equal(confirmed.goal_receipt,undefined);
assert.deepEqual(deliveryCalls,[{outcome:'sent',counter:'123',receipt:'private-ticket'}]);
stopDelivery();
await createFormSender('promo1-contact')({name:'Private'});
assert.equal(deliveryCalls[1].outcome,'no_listener');
console.log('PASS: receipt-only delivery diagnostics and failure isolation.');
