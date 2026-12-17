import { goalReasons } from '$lib/yandex-direct/goal-reasons';
import { error } from '@sveltejs/kit';
import type { Cookies } from '@sveltejs/kit';
import { adminAuthApi } from '$lib/server/admin-api';
import { createGraphQLClient } from '$lib/utils/graphql-client';
import { normalizeYandexCounterId } from '$lib/site-settings/analytics';

export const GOALS_COOKIE = 'leget_goals_jwt';
export interface GoalsSite {
	id: string;
	userId: number;
	isActive: boolean;
	domain: string;
	templateId: number | null;
	headerData: Record<string, unknown> | null;
}
export function siteTemplate(site: GoalsSite): string {
	return site.templateId && [1, 2, 3].includes(site.templateId)
		? `Promo-${site.templateId}`
		: 'Test';
}
export async function requireGoalsSite(cookies: Cookies, hostname: string) {
	const editorToken = cookies.get(GOALS_COOKIE);
	const token = editorToken || cookies.get('leget_client_jwt');
	if (!token) error(401, 'Войдите в управление целями.');
	let response: Response;
	try {
		response = await adminAuthApi('/auth/me', {
			headers: { Authorization: `Bearer ${token}` },
			signal: AbortSignal.timeout(10000)
		});
	} catch {
		error(502, 'Не удалось проверить сессию.');
	}
	if (!response.ok) {
		if (response.status === 401 || response.status === 403) {
			cookies.delete(GOALS_COOKIE, { path: '/goals' });
			error(401, 'Сессия завершена. Войдите повторно.');
		}
		error(502, 'Не удалось проверить сессию.');
	}
	const client = createGraphQLClient({ Authorization: `Bearer ${token}` });
	let result: { myLicenses: GoalsSite[] };
	try {
		result = await client.request(
			`query GoalsOwnedSites { myLicenses { id userId isActive domain templateId headerData } }`
		);
	} catch {
		error(502, 'Не удалось проверить владельца сайта.');
	}
	const normalized = hostname.toLowerCase().replace(/\.$/, '');
	const site = result.myLicenses.find(
		(site) => site.domain.trim().toLowerCase().replace(/\.$/, '') === normalized
	);
	if (!site || !site.isActive || !Number.isSafeInteger(site.userId))
		error(403, 'У вас нет доступа к целям этого сайта.');
	const siteId = site.id;
	async function dayRequests(
		form: string,
		day: string,
		page: number,
		delivery = 'all',
		reason?: string
	) {
		const response = await adminAuthApi(`/goals/${encodeURIComponent(siteId)}/requests`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: JSON.stringify({ form, day, page, delivery, reason }),
			signal: AbortSignal.timeout(10000)
		});
		if (!response.ok)
			error(
				[401, 403, 429].includes(response.status) ? response.status : 502,
				'Не удалось получить заявки за день.'
			);
		const { items, total, pages, counts, reasons } = await response.json();
		const byReason = Object.entries<number>(reasons ?? {});
		if (
			!counts ||
			!['all', 'sent', 'skipped', 'unknown'].every(
				(key) => Number.isSafeInteger(counts[key]) && counts[key] >= 0
			) ||
			counts.sent + counts.skipped + counts.unknown !== counts.all ||
			!byReason.every(
				([key, n]) => Object.hasOwn(goalReasons, key) && Number.isSafeInteger(n) && n >= 0
			) ||
			byReason.reduce((sum, [, n]) => sum + n, 0) !== counts.skipped ||
			(reason ? (reasons?.[reason] ?? 0) : counts[delivery]) !== total ||
			!Array.isArray(items) ||
			!Number.isSafeInteger(total) ||
			total < 0 ||
			!Number.isSafeInteger(pages) ||
			pages < 1
		)
			error(502, 'Сервис заявок вернул неполные данные.');
		const siteParam = encodeURIComponent(siteId);
		return {
			total,
			reasons: Object.fromEntries(byReason),
			counts: {
				all: counts.all,
				sent: counts.sent,
				skipped: counts.skipped,
				unknown: counts.unknown
			},
			pages,
			items: items.map(({ id, created_at, status, goal_status, goal_counter }) => {
				if (
					typeof id !== 'string' ||
					!/^[A-Z0-9]{26}$/i.test(id) ||
					typeof created_at !== 'string' ||
					!created_at.startsWith(day + ' ') ||
					typeof status !== 'string'
				)
					error(502, 'Сервис заявок вернул некорректную запись.');
				const href = editorToken
					? `/crm-access?site=${siteParam}&incoming=${id}`
					: `/crm/incoming/${id}?site=${siteParam}`;
				return {
					id,
					time: created_at.slice(11, 19),
					status,
					href,
					goalStatus: typeof goal_status === 'string' ? goal_status : 'unknown',
					goalCounter:
						typeof goal_counter === 'string' && /^\d{1,20}$/.test(goal_counter)
							? goal_counter
							: null
				};
			})
		};
	}
	async function countRequests(start: string, end: string, forms: string[]) {
		const response = await adminAuthApi(`/goals/${encodeURIComponent(siteId)}/request-counts`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: JSON.stringify({ start, end, forms }),
			signal: AbortSignal.timeout(10000)
		});
		if (!response.ok) throw new Error('Не удалось получить количество заявок.');
		const { counts, daily } = await response.json();
		if (!counts || !forms.every((form) => Number.isSafeInteger(counts[form]) && counts[form] >= 0))
			throw new Error('Сервис заявок вернул неполные данные.');
		const days: Record<string, Record<string, number>> = {};
		for (const form of forms) {
			const entries = daily?.[form];
			if (!entries || typeof entries !== 'object' || Array.isArray(entries)) continue;
			let sum = 0;
			const valid = Object.entries(entries).every(([date, value]) => {
				if (
					!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
					date < start ||
					date > end ||
					!Number.isFinite(Date.parse(date)) ||
					new Date(date).toISOString().slice(0, 10) !== date ||
					typeof value !== 'number' ||
					!Number.isSafeInteger(value) ||
					value < 0
				)
					return false;
				sum += value;
				return true;
			});
			if (valid && sum === counts[form]) days[form] = entries;
		}
		return { counts: counts as Record<string, number>, daily: days };
	}
	return {
		site,
		client,
		countRequests,
		dayRequests,
		counterId: normalizeYandexCounterId(site.headerData?.yandexMetrica)
	};
}
