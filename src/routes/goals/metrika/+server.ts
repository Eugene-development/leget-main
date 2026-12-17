import { goalReasons } from '$lib/yandex-direct/goal-reasons';
import { compareForms, goalDetails, goalReport, reportRange } from '$lib/server/metrika-report';
import { goalPauseKey } from '$lib/site-settings/analytics';
import { credentialsFor } from '$lib/server/metrika-credentials';
import { isHttpError, json } from '@sveltejs/kit';
import { requireGoalsSite, siteTemplate } from '$lib/server/goals-access';
import {
	type SiteGoalState,
	type MetrikaGoal,
	MetrikaApi,
	MetrikaError,
	goalCapacity,
	remoteGoalState,
	validCounterId
} from '$lib/server/metrika-api';
import { goalsForTemplate, legacyButtonEvents } from '$lib/yandex-direct/goals';
import type { RequestHandler } from './$types';

// A deployment runs one Node process; overlapping clicks share this counter lock.
const activeCounters = new Set<string>();
const rates = new Map<string, { start: number; count: number }>();
function limit(key: string) {
	const now = Date.now();
	for (const [id, entry] of rates) if (now - entry.start > 60000) rates.delete(id);
	const entry = rates.get(key) ?? { start: now, count: 0 };
	if (++entry.count > 120)
		throw new MetrikaError(429, 'Слишком много запросов. Повторите через минуту.');
	rates.set(key, entry);
}

export const POST: RequestHandler = async ({ request, url, cookies, getClientAddress }) => {
	const headers = { 'Cache-Control': 'private, no-store' };
	try {
		if (
			request.headers.get('origin') !== url.origin ||
			!request.headers.get('content-type')?.startsWith('application/json')
		)
			throw new MetrikaError(403, 'Запрос разрешён только со страницы целей этого сайта.');
		limit(`ip:${getClientAddress()}`);
		const { site, client, countRequests, dayRequests, counterId } = await requireGoalsSite(
			cookies,
			url.hostname
		);
		limit(`site:${site.id}`);
		const store = credentialsFor(site);
		const raw = await request.text();
		if (raw.length > 2048) throw new MetrikaError(400, 'Слишком большой запрос.');
		let input: Record<string, unknown>;
		try {
			input = JSON.parse(raw);
		} catch {
			throw new MetrikaError(400, 'Некорректный запрос.');
		}
		if (
			!input ||
			typeof input.operation !== 'string' ||
			![
				'status',
				'report',
				'details',
				'requests',
				'connect',
				'create',
				'delete',
				'pause',
				'resume',
				'save',
				'disconnect'
			].includes(input.operation)
		)
			throw new MetrikaError(400, 'Неизвестная операция.');
		if (input.operation === 'disconnect') {
			await store.remove();
			return json({ disconnected: true }, { headers });
		}
		if (input.operation === 'save') {
			const { clientId, token } = input;
			if (typeof clientId !== 'string' || !/^[a-z0-9]{32}$/i.test(clientId))
				throw new MetrikaError(400, 'Скопируйте Client ID из карточки приложения Яндекса.');
			if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{16,1024}$/.test(token))
				throw new MetrikaError(400, 'Вставьте OAuth-токен целиком, без пробелов.');
			const candidate = new MetrikaApi(token);
			await candidate.verifyClient(clientId);
			const counters = await candidate.counters(site.domain);
			if (!counters.length)
				throw new MetrikaError(
					403,
					'Проверьте аккаунт, права редактирования и домен в настройках счётчика. Подходящих счётчиков нет.'
				);
			await store.save({ clientId, token });
			return json({ clientId }, { headers });
		}
		const definitions = goalsForTemplate(siteTemplate(site), site.domain).filter(
			(goal) => goal.status === 'implemented'
		);
		if (input.operation === 'requests') {
			if (input.template !== siteTemplate(site) || !counterId || input.counterId !== counterId)
				throw new MetrikaError(409, 'Настройки сайта изменились. Обновите статусы.');
			const form = definitions.find((goal) => goal.eventName === input.eventName)?.formId;
			if (!form || typeof input.page !== 'string' || !/^[1-9]\d{0,4}$/.test(input.page))
				throw new MetrikaError(400, 'Проверьте форму и номер страницы.');
			const { start } = reportRange({ period: 'custom', start: input.day, end: input.day });
			const delivery = input.delivery ?? 'all';
			if (typeof delivery !== 'string' || !['all', 'sent', 'skipped', 'unknown'].includes(delivery))
				throw new MetrikaError(400, 'Неизвестный статус отправки цели.');
			const reason = input.reason;
			if (
				reason !== undefined &&
				(delivery !== 'skipped' ||
					typeof reason !== 'string' ||
					!Object.hasOwn(goalReasons, reason))
			)
				throw new MetrikaError(400, 'Неизвестная причина пропуска цели.');
			return json(await dayRequests(form, start, Number(input.page), delivery, reason), {
				headers
			});
		}
		const credentials = await store.read();
		if (!credentials) throw new MetrikaError(409, 'Подключите Яндекс Метрику на странице целей.');
		const api = new MetrikaApi(credentials.token);
		const legacy = legacyButtonEvents(siteTemplate(site));
		function snapshot(goals: MetrikaGoal[]) {
			const states: Record<string, SiteGoalState> = {};
			const names: Record<string, string> = {};
			for (const goal of definitions) {
				const remote = remoteGoalState(goals, goal);
				const paused = site.headerData?.[goalPauseKey(counterId, goal.eventName)] === true;
				states[goal.eventName] =
					paused && remote.state === 'created' ? { ...remote, state: 'paused' } : remote;
				if (remote.state === 'created')
					names[goal.eventName] = goals.find((g) => g.id === remote.id)!.name;
			}
			const legacyGoals = goals.flatMap((goal) => {
				const eventName = goal.conditions?.[0]?.url;
				if (
					!eventName ||
					!legacy.has(eventName) ||
					remoteGoalState([goal], { eventName, name: goal.name }).state !== 'created'
				)
					return [];
				return [{ id: goal.id, name: goal.name, eventName }];
			});
			return { states, names, legacyGoals, capacity: goalCapacity(goals) };
		}
		if (input.operation === 'status') {
			const counters = await api.counters(site.domain);
			let counterError = '';
			if (counterId) {
				try {
					await api.verifyCounter(counterId, site.domain);
					return json(
						{ counters, counterId, ...snapshot(await api.goals(counterId)), counterError },
						{ headers }
					);
				} catch (error) {
					counterError =
						error instanceof MetrikaError ? error.message : 'Не удалось проверить цели счётчика.';
				}
			}
			return json(
				{
					counters,
					counterId,
					states: {},
					names: {},
					legacyGoals: [],
					capacity: null,
					counterError
				},
				{ headers }
			);
		}
		if (input.operation === 'connect') {
			if (!validCounterId(input.counterId)) throw new MetrikaError(400, 'Выберите счётчик.');
			await api.verifyCounter(input.counterId, site.domain);
			await client.request(
				`mutation GoalsConnectCounter($id:ID!,$headerData:JSON) { updateLicense(id:$id,headerData:$headerData) { id } }`,
				{ id: site.id, headerData: { ...site.headerData, yandexMetrica: input.counterId } }
			);
			return json({ counterId: input.counterId }, { headers });
		}
		if (input.template !== siteTemplate(site))
			throw new MetrikaError(400, 'Можно управлять только целями текущего сайта.');
		if (input.operation === 'report' || input.operation === 'details') {
			if (!counterId || counterId !== input.counterId)
				throw new MetrikaError(409, 'Счётчик изменился. Обновите статусы.');
			const range = reportRange(input);
			await api.verifyCounter(counterId, site.domain);
			const goals = await api.goals(counterId);
			if (input.operation === 'details') {
				const definition = definitions.find((goal) => goal.eventName === input.eventName);
				if (!definition) throw new MetrikaError(400, 'Цель отсутствует в рабочей карте шаблона.');
				const match = remoteGoalState(goals, definition);
				if (
					match.state !== 'created' ||
					!Number.isSafeInteger(match.id) ||
					match.id <= 0 ||
					String(match.id) !== input.goalId
				)
					throw new MetrikaError(409, 'Цель изменилась. Обновите статусы.');
				return json(
					await goalDetails(api, site.id, counterId, match.id, range, input.force === true),
					{ headers }
				);
			}
			const ids: number[] = [];
			const forms = [];
			for (const goal of definitions) {
				const match = remoteGoalState(goals, goal);
				const goalId = match.state === 'created' ? match.id : undefined;
				if (goalId) ids.push(goalId);
				if (goal.formId) forms.push({ formId: goal.formId, eventName: goal.eventName, goalId });
			}
			const force = input.force === true;
			const formIds = new Set(forms.flatMap((form) => (form.goalId ? [form.goalId] : [])));
			const report = await goalReport(api, site.id, counterId, ids, range, force, formIds);
			const comparisons = await compareForms(
				report,
				site.id,
				counterId,
				forms,
				countRequests,
				force
			);
			return json({ ...report, comparisons }, { headers });
		}
		const definition =
			definitions.find((goal) => goal.eventName === input.eventName) ??
			(input.operation === 'delete' &&
			typeof input.eventName === 'string' &&
			legacy.has(input.eventName)
				? { eventName: input.eventName, name: '' }
				: undefined);
		if (!definition) throw new MetrikaError(400, 'Цель отсутствует в рабочей карте шаблона.');
		if (!counterId || counterId !== input.counterId)
			throw new MetrikaError(409, 'Счётчик изменился. Обновите статусы.');
		if (activeCounters.has(counterId))
			throw new MetrikaError(
				409,
				'Для этого счётчика уже выполняется операция. Обновите статусы через несколько секунд.'
			);
		activeCounters.add(counterId);
		try {
			await api.verifyCounter(counterId, site.domain);
			if (input.operation === 'delete') {
				if (
					input.confirmed !== true ||
					typeof input.goalId !== 'string' ||
					typeof input.name !== 'string'
				)
					throw new MetrikaError(400, 'Подтвердите удаление конкретной цели.');
				const latest = await api.deleteGoal(
					counterId,
					{ eventName: definition.eventName, name: input.name },
					input.goalId
				);
				return json(snapshot(latest), { headers });
			}
			const key = goalPauseKey(counterId, definition.eventName);
			const savePause = async (paused: boolean) => {
				const result = await client.request<{
					updateLicense: { headerData: Record<string, unknown> };
				}>(
					`mutation GoalsPause($id:ID!,$patch:JSON!) { updateLicense(id:$id,headerDataPatch:$patch) { headerData } }`,
					{ id: site.id, patch: { [key]: paused } }
				);
				if (result.updateLicense?.headerData?.[key] !== paused)
					throw new MetrikaError(502, 'Не удалось подтвердить настройку цели. Обновите статусы.');
			};
			if (input.operation === 'pause' || input.operation === 'resume') {
				const goals = await api.goals(counterId);
				const remote = remoteGoalState(goals, definition);
				if (remote.state !== 'created' || String(remote.id) !== input.goalId)
					throw new MetrikaError(409, 'Цель в Метрике изменилась. Обновите статусы.');
				const paused = input.operation === 'pause';
				await savePause(paused);
				return json(
					{ state: paused ? 'paused' : 'created', id: remote.id, capacity: goalCapacity(goals) },
					{ headers }
				);
			}
			const remaining = input.remaining === undefined ? 1 : Number(input.remaining);
			const created = await api.create(counterId, definition, remaining);
			// A paused goal may have been deleted in Yandex and recreated here.
			if (site.headerData?.[key] === true) {
				if (created.outcome === 'existing')
					throw new MetrikaError(409, 'Цель отключена на сайте. Обновите статусы для включения.');
				await savePause(false);
			}
			return json(created, { headers });
		} finally {
			activeCounters.delete(counterId);
		}
	} catch (error) {
		if (isHttpError(error))
			return json({ message: error.body.message }, { status: error.status, headers });
		if (error instanceof MetrikaError)
			return json({ message: error.message }, { status: error.status, headers });
		return json(
			{ message: 'Операция не завершена. Обновите статусы перед повторной попыткой.' },
			{ status: 502, headers }
		);
	}
};
