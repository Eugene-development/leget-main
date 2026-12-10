import { env } from '$env/dynamic/private';
import { json, type RequestHandler } from '@sveltejs/kit';
import { signEngagement } from '$lib/server/engagement';
import { formGoals } from '$lib/yandex-direct/form-goals';

const formIds = new Set(formGoals.map(({ formId }) => formId));

export const POST: RequestHandler = ({ request, url, getClientAddress }) => {
	const headers = { 'Cache-Control': 'no-store' };
	if (request.headers.get('origin') !== url.origin) return json({}, { status: 403, headers });
	const secret = env.FORM_CONTEXT_SECRET;
	if (!secret || secret.length < 32) return json({}, { status: 503, headers });
	const form = url.searchParams.get('form');
	if (form !== null && !formIds.has(form)) return json({}, { status: 422, headers });
	const domain = (env.FORM_SITE_DOMAIN || url.hostname).toLowerCase().replace(/^www\./, '');
	const payload = Buffer.from(
		JSON.stringify({
			domain,
			ip: getClientAddress(),
			opened: Math.floor(Date.now() / 1000),
			...(form !== null ? { form } : {})
		})
	).toString('base64url');
	const purpose = form === null ? 'leget-promo2-lead-catcher:v1:' : 'leget-form-goal:v2:';
	const signature = signEngagement(payload, secret, purpose);
	return json({ ticket: `${payload}.${signature}` }, { headers });
};
