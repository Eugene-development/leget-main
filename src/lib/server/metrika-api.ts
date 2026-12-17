/** Management API. Never return upstream bodies: they can contain account information. */
export class MetrikaError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}
export interface MetrikaCounter {
	id: number;
	name: string;
	permission: string;
	status?: string;
	site?: string;
	site2?: { site?: string };
	mirrors?: string[];
	mirrors2?: { site?: string }[];
}
export interface MetrikaGoal {
	id: number;
	name: string;
	type: string;
	status?: string;
	conditions?: { type: string; url: string }[];
}
export interface PublishableGoal {
	eventName: string;
	name: string;
}
export type GoalRemoteState =
	| { state: 'created' | 'conflict'; id: number }
	| { state: 'missing'; id?: never };

export type SiteGoalState = GoalRemoteState | { state: 'paused'; id: number };

export function counterHost(value: string): string {
	try {
		return new URL(value.includes('://') ? value : `https://${value}`).hostname
			.toLowerCase()
			.replace(/\.$/, '');
	} catch {
		return '';
	}
}
export function counterBelongsTo(counter: MetrikaCounter, domain: string): boolean {
	const host = counterHost(domain);
	return (
		!!host &&
		counter.status !== 'Deleted' &&
		['own', 'edit'].includes(counter.permission) &&
		[
			counter.site,
			counter.site2?.site,
			...(counter.mirrors ?? []),
			...(counter.mirrors2 ?? []).map((item) => item.site)
		].some((site) => typeof site === 'string' && counterHost(site) === host)
	);
}
export const goalLimit = 200;

export function goalCapacity(goals: MetrikaGoal[]) {
	const used = goals.filter((goal) => goal.status?.toLowerCase() !== 'deleted').length;
	return { used, limit: goalLimit, free: Math.max(0, goalLimit - used) };
}

export function remoteGoalState(
	goals: MetrikaGoal[],
	definition: PublishableGoal
): GoalRemoteState {
	const active = goals.filter((goal) => goal.status?.toLowerCase() !== 'deleted');
	const exact = active.find(
		(goal) =>
			goal.type === 'action' &&
			goal.conditions?.length === 1 &&
			goal.conditions[0].type === 'exact' &&
			goal.conditions[0].url === definition.eventName
	);
	if (exact) return { state: 'created', id: exact.id };
	const conflict = active.find(
		(goal) =>
			goal.name === definition.name ||
			goal.conditions?.some((condition) => condition.url === definition.eventName)
	);
	return conflict ? { state: 'conflict', id: conflict.id } : { state: 'missing' };
}

export function validCounterId(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		/^[1-9]\d{0,15}$/.test(value) &&
		Number.isSafeInteger(Number(value))
	);
}

export class MetrikaApi {
	constructor(
		private token: string,
		private request: typeof fetch = fetch
	) {}
	async verifyClient(clientId: string) {
		const profile = await this.call('profile');
		if (profile.client_id !== clientId)
			throw new MetrikaError(
				400,
				'Токен выдан другому приложению. Получите новый по ссылке для этого Client ID.'
			);
	}
	private async call(
		path: string,
		body?: unknown,
		method = body ? 'POST' : 'GET',
		report = false
	): Promise<Record<string, unknown>> {
		if (!this.token.trim()) throw new MetrikaError(503, 'Укажите OAuth-токен Метрики.');
		let response: Response;
		try {
			response = await this.request(
				path === 'profile'
					? 'https://login.yandex.ru/info?format=json'
					: report
						? `https://api-metrika.yandex.net/stat/v1/data?${path}`
						: `https://api-metrika.yandex.net/management/v1/${path}`,
				{
					method,
					redirect: 'error',
					signal: AbortSignal.timeout(12000),
					headers: {
						Authorization: `OAuth ${this.token.trim()}`,
						Accept: 'application/json',
						...(body ? { 'Content-Type': 'application/json' } : {})
					},
					...(body ? { body: JSON.stringify(body) } : {})
				}
			);
		} catch {
			throw new MetrikaError(
				502,
				'Метрика не ответила. Обновите статусы перед повторной попыткой.'
			);
		}
		if (!response.ok) {
			const messages: Record<number, string> = {
				401: 'Токен Метрики недействителен или отозван.',
				403: report
					? 'Для чтения статистики нужен доступ metrika:read.'
					: 'Недостаточно прав: нужны metrika:write и полный доступ к счётчику.',
				404: 'Счётчик Метрики не найден.',
				429: 'Достигнут лимит запросов Метрики. Повторите позже.',
				400: report
					? 'Метрика отклонила запрос статистики. Проверьте период и обновите статусы.'
					: 'Метрика отклонила цель. Проверьте настройки и лимит целей счётчика.'
			};
			throw new MetrikaError(
				response.status === 429 ? 429 : 502,
				messages[response.status] ??
					'Не удалось выполнить запрос к Метрике. Обновите статусы перед повтором.'
			);
		}
		try {
			const result = await response.json();
			if (!result || typeof result !== 'object' || result.errors) throw new Error();
			return result;
		} catch {
			throw new MetrikaError(502, 'Метрика вернула некорректный ответ.');
		}
	}
	async goalBreakdown(id: string, goalId: number, start: string, end: string) {
		const query = new URLSearchParams({
			ids: id,
			metrics: `ym:s:goal${goalId}reaches`,
			dimensions: 'ym:s:lastTrafficSource,ym:s:date',
			date1: start,
			date2: end,
			timezone: '+03:00',
			accuracy: 'full',
			include_undefined: 'true',
			lang: 'ru',
			limit: '100000'
		});
		return this.call(query.toString(), undefined, 'GET', true);
	}
	async reportTotals(id: string, metrics: string[], date1: string, date2: string, byDate = false) {
		const query = new URLSearchParams({
			ids: id,
			metrics: metrics.join(','),
			date1,
			date2,
			timezone: '+03:00',
			accuracy: 'full'
		});
		if (byDate) {
			query.set('dimensions', 'ym:s:date');
			query.set('limit', '100000');
		}
		const result = await this.call(query.toString(), undefined, 'GET', true);
		const totals = result.totals;
		if (
			!Array.isArray(totals) ||
			totals.length !== metrics.length ||
			!totals.every((value) => Number.isFinite(value) && value >= 0)
		)
			throw new MetrikaError(
				502,
				'Метрика вернула неполную статистику. Попробуйте обновить её позже.'
			);
		return {
			totals: totals as number[],
			sampled: result.sampled === true,
			days:
				byDate && Array.isArray(result.data) && !(Number(result.total_rows) > result.data.length)
					? result.data
					: undefined
		};
	}
	async counters(domain: string): Promise<{ id: string; name: string }[]> {
		const result: { id: string; name: string }[] = [];
		for (let offset = 1; offset <= 100000; offset += 1000) {
			const data = await this.call(
				`counters?permission=own,edit&field=mirrors&per_page=1000&offset=${offset}&search_string=${encodeURIComponent(counterHost(domain))}`
			);
			if (!Array.isArray(data.counters))
				throw new MetrikaError(502, 'Метрика не вернула список счётчиков.');
			const counters = data.counters as MetrikaCounter[];
			result.push(
				...counters
					.filter((counter) => counterBelongsTo(counter, domain))
					.map((counter) => ({ id: String(counter.id), name: counter.name }))
			);
			if (counters.length < 1000) break;
		}
		return result;
	}
	async verifyCounter(id: string, domain: string): Promise<void> {
		if (!validCounterId(id)) throw new MetrikaError(400, 'Укажите корректный номер счётчика.');
		const data = await this.call(`counter/${id}?field=mirrors`);
		const counter = data.counter as MetrikaCounter | undefined;
		if (!counter || String(counter.id) !== id || !counterBelongsTo(counter, domain))
			throw new MetrikaError(
				403,
				'Счётчик должен иметь полный доступ и содержать домен этого сайта в основном адресе или зеркалах.'
			);
	}
	async goals(id: string): Promise<MetrikaGoal[]> {
		const data = await this.call(`counter/${id}/goals`);
		if (!Array.isArray(data.goals)) throw new MetrikaError(502, 'Метрика не вернула список целей.');
		return data.goals as MetrikaGoal[];
	}
	async deleteGoal(id: string, target: PublishableGoal, goalId: string) {
		const goals = await this.goals(id);
		const current = goals.find((goal) => String(goal.id) === goalId);
		if (
			!current ||
			!Number.isSafeInteger(current.id) ||
			current.id <= 0 ||
			current.name !== target.name ||
			remoteGoalState([current], target).state !== 'created'
		)
			throw new MetrikaError(409, 'Цель изменилась или уже удалена. Обновите статусы.');
		let failure: unknown;
		try {
			const result = await this.call(`counter/${id}/goal/${current.id}`, undefined, 'DELETE');
			if (result.success !== true)
				throw new MetrikaError(502, 'Метрика не подтвердила удаление. Обновите статусы.');
		} catch (error) {
			failure = error;
		}
		// A lost response must never trigger a second DELETE.
		const latest = await this.goals(id);
		if (latest.some((goal) => goal.id === current.id && goal.status?.toLowerCase() !== 'deleted'))
			throw failure ?? new MetrikaError(409, 'Цель ещё есть в Метрике. Обновите статусы.');
		return latest;
	}
	async create(id: string, definition: PublishableGoal, remaining = 1) {
		const goals = await this.goals(id);
		const capacity = goalCapacity(goals);
		const state = remoteGoalState(goals, definition);
		if (state.state === 'created') return { id: state.id, outcome: 'existing', capacity };
		if (state.state === 'conflict')
			throw new MetrikaError(
				409,
				'В Метрике найдена цель с другим условием. Проверьте её вручную; существующая цель не изменена.'
			);
		if (!Number.isSafeInteger(remaining) || remaining < 1)
			throw new MetrikaError(400, 'Некорректное количество целей.');
		if (remaining > capacity.free)
			throw new MetrikaError(
				409,
				`Недостаточно мест в Метрике. Свободно ${capacity.free} из ${capacity.limit}, требуется ${remaining}. Обновите статусы.`
			);
		try {
			const result = await this.call(`counter/${id}/goals`, {
				goal: {
					name: definition.name,
					type: 'action',
					conditions: [{ type: 'exact', url: definition.eventName }]
				}
			});
			const goal = result.goal as MetrikaGoal | undefined;
			if (
				!goal ||
				!Number.isSafeInteger(goal.id) ||
				remoteGoalState([goal], definition).state !== 'created'
			)
				throw new MetrikaError(502, 'Создание цели не подтверждено. Обновите статусы.');
			return { id: goal.id, outcome: 'created', capacity: goalCapacity([...goals, goal]) };
		} catch (error) {
			// A response may be lost after the write. Reconcile; never blindly retry POST.
			try {
				const latest = await this.goals(id);
				const state = remoteGoalState(latest, definition);
				if (state.state === 'created')
					return { id: state.id, outcome: 'existing', capacity: goalCapacity(latest) };
			} catch {
				/* Preserve the sanitized original error. */
			}
			throw error;
		}
	}
}
