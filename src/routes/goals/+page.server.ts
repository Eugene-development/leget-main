import { credentialsFor } from '$lib/server/metrika-credentials';
import { MetrikaError } from '$lib/server/metrika-api';
import { redirect } from '@sveltejs/kit';
import { GOALS_COOKIE, requireGoalsSite, siteTemplate } from '$lib/server/goals-access';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, url, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	if (!cookies.get('leget_client_jwt') && !cookies.get(GOALS_COOKIE)) redirect(303, '/');
	const { site, counterId } = await requireGoalsSite(cookies, url.hostname);
	let clientId = '';
	let storageError = '';
	try {
		clientId = (await credentialsFor(site).read())?.clientId ?? '';
	} catch (error) {
		if (!(error instanceof MetrikaError)) throw error;
		storageError = error.message;
	}
	return {
		clientId,
		storageError,
		goalsSite: { domain: site.domain, template: siteTemplate(site), counterId }
	};
};
