import { dev } from '$app/environment';
import type { Cookies } from '@sveltejs/kit';
import { authApi, readApiJson } from '$lib/server/admin-api';
import { sessionPersistence } from '$lib/server/session-persistence';

/**
 * Сессия клиента (роль «Клиент») в leget-main.
 *
 * JWT лежит в httpOnly-cookie и браузеру не отдаётся. Это не только защита от
 * XSS: режим редактирования сайта включается по токену в localStorage
 * (`$lib/stores/auth`), поэтому клиентский токен туда попасть НЕ должен —
 * иначе любой зарегистрировавшийся посетитель получил бы интерфейс владельца.
 *
 * Область cookie — весь сайт (`/`), а не `/cabinet`: кнопки входа и ссылка на
 * кабинет живут в баннере на каждой странице, и без cookie на `/` шапка не
 * знала бы, вошёл ли пользователь. Админская сессия остаётся отдельной cookie
 * с областью `/admin` — пересечься они не могут.
 */
export const CLIENT_COOKIE = 'leget_client_jwt';
/** Separate editor-to-CRM session, scoped to /crm. */
export const CRM_COOKIE = 'leget_crm_jwt';
const B2B_ADMIN_COOKIE = 'leget_b2b_admin_jwt';
// Суперадмин входит через /admin. Его JWT нужен только этим маршрутам каталога.
const B2B_PATHS = ['/b2b', '/api/b2b-companies', '/api/site-search'];

export function b2bSessionToken(cookies: Cookies): string | undefined {
	return cookies.get(B2B_ADMIN_COOKIE) ?? cookies.get(CLIENT_COOKIE);
}

export function setB2bAdminSession(
	cookies: Cookies,
	token: string,
	expiresIn: unknown,
	remember: unknown
): void {
	for (const path of B2B_PATHS) {
		cookies.set(B2B_ADMIN_COOKIE, token, {
			path,
			httpOnly: true,
			secure: !dev,
			sameSite: 'lax',
			...sessionPersistence(expiresIn, remember)
		});
	}
}

export function clearB2bAdminSession(cookies: Cookies): void {
	for (const path of B2B_PATHS) cookies.delete(B2B_ADMIN_COOKIE, { path });
}

/** Заявка, вынутая из JWT без проверки подписи — только для отрисовки шапки. */
export interface ClientDisplay {
	roles: string[];
	name: string;
	email: string;
	/**
	 * Роль из claim'а токена. Снимок на момент выдачи: после смены роли врёт до
	 * истечения TTL, поэтому годится для надписи в шапке и не годится для
	 * решения о доступе. Доступ решает ответ leget-auth.
	 */
	role: string;
}

export interface ClientProfile {
	roles?: string[];
	id: number;
	name: string;
	email: string;
	phone: string | null;
	region: string | null;
	email_verified: boolean;
	role: string;
	created_at: string | null;
}

export function setClientSession(
	cookies: Cookies,
	token: string,
	expiresIn: unknown,
	remember: unknown = false
): void {
	// A new cabinet login must not inherit another account's editor CRM session.
	cookies.delete(CRM_COOKIE, { path: '/crm' });
	cookies.set(CLIENT_COOKIE, token, {
		path: '/',
		httpOnly: true,
		secure: !dev,
		// lax, а не strict: на кабинет приходят по обычной ссылке из письма или
		// закладки, и strict оставил бы такой переход без cookie — гость.
		sameSite: 'lax',
		...sessionPersistence(expiresIn, remember)
	});
}

export function clearClientSession(cookies: Cookies): void {
	cookies.delete(CLIENT_COOKIE, { path: '/' });
}

/**
 * Имя и email из payload токена — без сетевого запроса и без проверки подписи.
 *
 * Этого достаточно, чтобы шапка отрисовала «Личный кабинет» вместо «Войти» уже
 * в SSR. Подделанная cookie даст только неверную надпись в шапке: страница
 * кабинета всё равно спрашивает leget-auth (`readClientProfile`), а он проверяет
 * подпись и роль.
 */
export function decodeClientDisplay(token: string | undefined): ClientDisplay | null {
	if (!token) return null;

	const payload = token.split('.')[1];
	if (!payload) return null;

	try {
		const json = JSON.parse(
			Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
		) as Record<string, unknown>;

		if (typeof json.exp === 'number' && json.exp * 1000 <= Date.now()) return null;

		const email = typeof json.email === 'string' ? json.email : '';
		if (!email) return null;

		return {
			name: typeof json.name === 'string' && json.name ? json.name : email,
			email,
			// Токены, выданные до появления claim'а, роли не несут — до истечения
			// их TTL считаем такого пользователя клиентом, как и колонка по умолчанию.
			role: typeof json.role === 'string' && json.role ? json.role : 'client',
			roles: Array.isArray(json.roles)
				? json.roles.filter((r): r is string => typeof r === 'string')
				: [typeof json.role === 'string' ? json.role : 'client']
		};
	} catch {
		return null;
	}
}

/**
 * Профиль вошедшего пользователя из leget-auth — «кто я» для любой роли.
 *
 * `null` — токена нет или он недействителен. Роль в ответе приходит из БД,
 * а не из claim'а, поэтому именно по ней страница решает, свой ли это кабинет.
 */
export async function readSessionProfile(token: string, signal?: AbortSignal): Promise<ClientProfile | null> {
	const response = await authApi('/session/me', {
		headers: { Authorization: `Bearer ${token}` },
		signal
	});

	if (response.status === 401 || response.status === 403) return null;
	if (!response.ok) throw new Error('Сервис профилей временно недоступен.');

	const result = await readApiJson(response);
	const user = result.user;

	return user && typeof user === 'object' ? (user as ClientProfile) : null;
}
