import { dev } from '$app/environment';
import { fail } from '@sveltejs/kit';
import { adminApi, adminAuthApi, readApiJson } from '$lib/server/admin-api';
import { clearB2bAdminSession, setB2bAdminSession } from '$lib/server/client-session';
import { sessionPersistence } from '$lib/server/session-persistence';
import type { Actions, PageServerLoad } from './$types';

const COOKIE_NAME = 'leget_admin_jwt';

/** Cookie клиентской сессии — см. src/lib/server/client-session.ts. */
const CLIENT_COOKIE = 'leget_client_jwt';

function bearer(token: string): HeadersInit {
	return { Authorization: `Bearer ${token}` };
}

function safePage(value: string | null): number {
	const page = Number.parseInt(value ?? '1', 10);
	return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export const load: PageServerLoad = async ({ cookies, url }) => {
	const token = cookies.get(COOKIE_NAME);
	if (!token) {
		// Клиентская сессия админом не является: показываем это прямо в форме,
		// иначе человек упирается в «неверные учётные данные» без объяснения.
		return {
			authenticated: false,
			conversions: null,
			summary: null,
			clientSession: Boolean(cookies.get(CLIENT_COOKIE))
		};
	}

	try {
		const response = await adminApi(
			`/admin/conversions?page=${safePage(url.searchParams.get('page'))}&per_page=50`,
			{
				headers: bearer(token)
			}
		);
		const result = await readApiJson(response);

		if (response.status === 401 || response.status === 403) {
			cookies.delete(COOKIE_NAME, { path: '/admin' });
			clearB2bAdminSession(cookies);
			return { authenticated: false, conversions: null, summary: null, sessionExpired: true };
		}

		if (!response.ok) {
			return {
				authenticated: true,
				conversions: null,
				summary: null,
				apiError:
					typeof result.message === 'string' ? result.message : 'Не удалось загрузить конверсии.'
			};
		}

		return {
			authenticated: true,
			conversions: result.conversions ?? null,
			summary: result.summary ?? null
		};
	} catch {
		return {
			authenticated: true,
			conversions: null,
			summary: null,
			apiError: 'Сервис конверсий временно недоступен.'
		};
	}
};

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(formData.get('password') ?? '');
		const remember = formData.get('remember') === '1';

		if (!email || !password) {
			return fail(422, { action: 'login', message: 'Введите email и пароль.', email });
		}

		// Роль здесь не проверяется: её знает только leget-auth, который читает
		// колонку `users.role`. Раньше тут стоял фильтр по LEGET_ADMIN_EMAILS —
		// он отсекал вход ДО обращения к сервису, и админ, заведённый в БД,
		// упирался в «недостаточно прав» ещё до проверки пароля.
		try {
			const response = await adminAuthApi('/admin/login', {
				method: 'POST',
				body: JSON.stringify({ email, password, remember })
			});
			const result = await readApiJson(response);

			if (!response.ok || typeof result.token !== 'string') {
				return fail(response.status >= 400 ? response.status : 401, {
					action: 'login',
					message:
						typeof result.message === 'string'
							? result.message
							: 'Неверные учётные данные или недостаточно прав.',
					email
				});
			}

			cookies.set(COOKIE_NAME, result.token, {
				path: '/admin',
				httpOnly: true,
				secure: !dev,
				sameSite: 'strict',
				...sessionPersistence(result.expires_in, result.remember)
			});
			setB2bAdminSession(cookies, result.token, result.expires_in, result.remember);

			return { action: 'login', success: true };
		} catch {
			return fail(503, {
				action: 'login',
				message: 'Сервис авторизации временно недоступен.',
				email
			});
		}
	},

	logout: async ({ cookies }) => {
		cookies.delete(COOKIE_NAME, { path: '/admin' });
		clearB2bAdminSession(cookies);
		return { action: 'logout', success: true };
	},

	createOffline: async ({ request, cookies }) => {
		const token = cookies.get(COOKIE_NAME);
		if (!token) {
			return fail(401, { action: 'createOffline', message: 'Сессия истекла. Войдите снова.' });
		}

		const formData = await request.formData();
		const values = {
			offline_type: String(formData.get('offline_type') ?? '').trim(),
			name: String(formData.get('name') ?? '').trim(),
			contact: String(formData.get('contact') ?? '').trim(),
			ad_id: String(formData.get('ad_id') ?? '').trim() || null,
			comment: String(formData.get('comment') ?? '').trim() || null
		};

		try {
			const response = await adminApi('/admin/conversions', {
				method: 'POST',
				headers: bearer(token),
				body: JSON.stringify(values)
			});
			const result = await readApiJson(response);

			if (response.status === 401 || response.status === 403) {
				cookies.delete(COOKIE_NAME, { path: '/admin' });
				clearB2bAdminSession(cookies);
				return fail(401, { action: 'createOffline', message: 'Сессия истекла. Войдите снова.' });
			}

			if (!response.ok) {
				return fail(response.status, {
					action: 'createOffline',
					message:
						typeof result.message === 'string' ? result.message : 'Не удалось добавить конверсию.',
					values
				});
			}

			return {
				action: 'createOffline',
				success: true,
				message: typeof result.message === 'string' ? result.message : 'Офлайн-конверсия добавлена.'
			};
		} catch {
			return fail(503, {
				action: 'createOffline',
				message: 'Сервис конверсий временно недоступен.',
				values
			});
		}
	}
};
