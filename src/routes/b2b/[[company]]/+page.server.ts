import { error, redirect } from '@sveltejs/kit';
import { ClientError } from 'graphql-request';
import { companyDirectoryHref } from '$lib/partners/directory';
import { b2bSessionToken } from '$lib/server/client-session';
import { directorySelection, loadCompanyDirectory } from '$lib/server/company-directory';
import { loadPartnerRegistration } from '$lib/server/partner-registration';
import { loadRenderPage } from '$lib/server/render-page';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const company = event.params.company;
	const slug = company ? `/b2b/${company}` : '/b2b';
	const token = b2bSessionToken(event.cookies);
	if (!token) {
		event.setHeaders({ 'cache-control': 'private, no-store' });
		redirect(303, '/?auth=client-login');
	}
	const rendered = await loadRenderPage(event, slug, token);
	if (company) return { ...rendered, slug, directory: null };

	const { filter, page } = directorySelection(event.url);
	const [directory, registration] = await Promise.all([
		loadCompanyDirectory(event.url, event.request, token).catch((cause) => {
			if (
				cause instanceof ClientError &&
				cause.response.errors?.[0]?.extensions?.code === 'B2B_ACCESS_DENIED'
			) {
				error(403, 'У вашей роли нет доступа к каталогу B2B.');
			}
			return null;
		}),
		loadPartnerRegistration(token)
	]);
	if (directory && page > directory.lastPage) {
		redirect(302, companyDirectoryHref(filter, directory.lastPage));
	}

	return {
		...rendered,
		slug,
		directory: {
			directory,
			directoryError: !directory,
			filter,
			registration: {
				...registration,
				profile: registration.profile && { role: registration.profile.role }
			}
		}
	};
};
