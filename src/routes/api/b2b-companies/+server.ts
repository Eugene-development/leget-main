import { json } from '@sveltejs/kit';
import { ClientError } from 'graphql-request';
import { b2bSessionToken } from '$lib/server/client-session';
import { loadCompanyDirectory } from '$lib/server/company-directory';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, request, cookies }) => {
	const headers = { 'cache-control': 'no-store' };
	const token = b2bSessionToken(cookies);
	if (!token) {
		return json({ message: 'Войдите, чтобы открыть каталог B2B.' }, { status: 401, headers });
	}
	try {
		return json(await loadCompanyDirectory(url, request, token), { headers });
	} catch (error) {
		const code = error instanceof ClientError ? error.response.errors?.[0]?.extensions?.code : null;
		if (code === 'B2B_ACCESS_DENIED') {
			return json({ message: 'У вашей роли нет доступа к каталогу B2B.' }, { status: 403, headers });
		}
		return json(
			{ message: 'Не удалось загрузить компании.' },
			{ status: code === 'PAGE_NOT_FOUND' ? 404 : 503, headers }
		);
	}
};
