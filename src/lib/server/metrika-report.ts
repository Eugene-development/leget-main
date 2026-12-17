import { MetrikaError, type MetrikaApi } from './metrika-api';

const day = 86400000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function reportRange(input: Record<string, unknown>, now = Date.now()) {
	// Calendar boundaries must match the explicit +03:00 sent to the Reports API.
	const today = Date.parse(iso(now + 3 * 3600000));
	let end = today;
	let start = today;
	if (input.period === 'custom') {
		const parse = (value: unknown) => {
			if (
				typeof value !== 'string' ||
				!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
				!Number.isFinite(Date.parse(value)) ||
				iso(Date.parse(value)) !== value
			)
				throw new MetrikaError(400, 'Проверьте даты отчёта.');
			return Date.parse(value);
		};
		start = parse(input.start);
		end = parse(input.end);
		if (start > end || end > today || start < Date.UTC(2008, 0, 1))
			throw new MetrikaError(
				400,
				'Начало периода должно быть не позже конца, а конец — не позже сегодняшнего дня.'
			);
	} else if (input.period === 'yesterday') {
		end = start = today - day;
	} else if (typeof input.period === 'string' && ['1', '7', '30', '90'].includes(input.period)) {
		start = today - (Number(input.period) - 1) * day;
	} else throw new MetrikaError(400, 'Выберите период статистики.');
	return {
		start: iso(start),
		end: iso(end),
		previousStart: iso(start - (end - start + day)),
		previousEnd: iso(start - day)
	};
}

export interface GoalMetrics {
	reachesByDate?: Record<string, number>;
	reaches: number;
	users: number;
	conversion: number;
	previous: number;
	change: number | null;
}
export interface FormComparison {
	mismatchDays?: number;
	requestsByDate?: Record<string, number>;
	requests: number;
	goalId?: number;
	difference?: number;
}
export interface GoalReport {
	comparisons?: Record<string, FormComparison> | null;
	range: ReturnType<typeof reportRange>;
	rows: Record<string, GoalMetrics>;
	updatedAt: number;
	sampled: boolean;
}

function cachedReports<T extends { updatedAt: number }>(limit: number) {
	const cache = new Map<string, T>();
	const pending = new Map<string, Promise<T>>();
	return async (key: string, force: boolean, load: () => Promise<T>) => {
		const now = Date.now();
		for (const [k, value] of cache) if (now - value.updatedAt >= 15 * 60 * 1000) cache.delete(k);
		const existing = cache.get(key);
		if (!force && existing) return existing;
		const running = pending.get(key);
		if (running) return running;
		const task = load();
		pending.set(key, task);
		try {
			const result = await task;
			if (cache.size >= limit) cache.delete(cache.keys().next().value!);
			cache.set(key, result);
			return result;
		} finally {
			pending.delete(key);
		}
	};
}
const cachedSummary = cachedReports<GoalReport>(256);

// Only zero-fill omitted dates when the entire series reconciles with the period total.
function dailyReaches(
	days: { dimensions?: { name?: string }[]; metrics?: number[] }[] | undefined,
	column: number,
	total: number,
	range: GoalReport['range']
) {
	if (!days) return undefined;
	const values: Record<string, number> = {};
	let sum = 0;
	for (const item of days) {
		const date = item?.dimensions?.[0]?.name;
		const n = item?.metrics?.[column];
		if (
			typeof date !== 'string' ||
			date < range.start ||
			date > range.end ||
			!Number.isFinite(Date.parse(date)) ||
			iso(Date.parse(date)) !== date ||
			Object.hasOwn(values, date) ||
			typeof n !== 'number' ||
			!Number.isFinite(n) ||
			n < 0
		)
			return undefined;
		values[date] = n;
		sum += n;
	}
	return sum === total ? values : undefined;
}

async function collect(
	api: MetrikaApi,
	counter: string,
	ids: number[],
	formIds: Set<number>,
	range: GoalReport['range']
) {
	const rows: GoalReport['rows'] = {};
	let sampled = false;
	// Up to 20 metrics per request. Unique visitors are distinct over the entire interval.
	const batches: { ids: number[]; previous: boolean }[] = [];
	for (const previous of [false, true]) {
		const size = previous ? 20 : 6;
		for (let i = 0; i < ids.length; i += size)
			batches.push({ ids: ids.slice(i, i + size), previous });
	}
	async function read(batch: (typeof batches)[number]) {
		const suffixes = batch.previous ? ['reaches'] : ['reaches', 'users', 'conversionRate'];
		const metrics = batch.ids.flatMap((id) => suffixes.map((suffix) => 'ym:s:goal' + id + suffix));
		const result = await api.reportTotals(
			counter,
			metrics,
			batch.previous ? range.previousStart : range.start,
			batch.previous ? range.previousEnd : range.end,
			!batch.previous && batch.ids.some((id) => formIds.has(id))
		);
		if (result.sampled) sampled = true;
		return result;
	}
	// Keep two requests in flight, leaving room for counter management.
	for (let i = 0; i < batches.length; i += 2) {
		const pair = batches.slice(i, i + 2);
		const values = await Promise.all(pair.map(read));
		pair.forEach((batch, index) => {
			const { totals, days } = values[index];
			batch.ids.forEach((id, j) => {
				if (!batch.previous) {
					rows[id] = {
						reachesByDate: formIds.has(id)
							? dailyReaches(days, j * 3, totals[j * 3], range)
							: undefined,
						reaches: totals[j * 3],
						users: totals[j * 3 + 1],
						conversion: totals[j * 3 + 2],
						previous: 0,
						change: null
					};
				} else {
					const row = rows[id];
					row.previous = totals[j];
					row.change = row.previous
						? ((row.reaches - row.previous) * 100) / row.previous
						: row.reaches
							? null
							: 0;
				}
			});
		});
	}
	return { rows, range, updatedAt: Date.now(), sampled };
}

export async function goalReport(
	api: MetrikaApi,
	siteId: string,
	counter: string,
	goalIds: number[],
	range: GoalReport['range'],
	force: boolean,
	formIds = new Set<number>()
) {
	const ids = [...new Set(goalIds)].sort((a, b) => a - b);
	if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0))
		throw new MetrikaError(502, 'Метрика вернула неверный номер цели.');
	const key = JSON.stringify([siteId, counter, ids, range, ids.filter((id) => formIds.has(id))]);
	return cachedSummary(key, force, () => collect(api, counter, ids, formIds, range));
}

interface RequestCounts {
	counts: Record<string, number>;
	daily: Record<string, Record<string, number>>;
}
const cachedRequests = cachedReports<RequestCounts & { updatedAt: number }>(256);

export async function compareForms(
	report: GoalReport,
	siteId: string,
	counter: string,
	forms: { formId: string; eventName: string; goalId?: number }[],
	countRequests: (start: string, end: string, forms: string[]) => Promise<RequestCounts>,
	force: boolean
): Promise<Record<string, FormComparison> | null> {
	if (!forms.length) return {};
	const { start, end } = report.range;
	const ids = forms.map((form) => form.formId);
	// Pair the counts with this exact summary so a cached report never uses newer requests.
	const key = JSON.stringify([siteId, counter, ids, start, end, report.updatedAt]);
	try {
		const { counts, daily } = await cachedRequests(key, force, async () => ({
			...(await countRequests(start, end, ids)),
			updatedAt: report.updatedAt
		}));
		return Object.fromEntries(
			forms.map(({ formId, eventName, goalId }) => {
				const requests = counts[formId];
				const row = goalId ? report.rows[goalId] : undefined;
				const reaches = row?.reachesByDate;
				const received = daily[formId];
				const mismatchDays =
					reaches && received
						? [...new Set([...Object.keys(reaches), ...Object.keys(received)])].filter(
								(date) => (reaches[date] ?? 0) !== (received[date] ?? 0)
							).length
						: undefined;
				return [
					eventName,
					row
						? {
								requests,
								goalId,
								requestsByDate: received,
								mismatchDays,
								difference: row.reaches - requests
							}
						: { requests }
				];
			})
		);
	} catch {
		// The separate request service must not hide a successful Metrika report.
		return null;
	}
}

export interface GoalBreakdown {
	daily: number[];
	sources: { name: string; reaches: number }[];
	total: number;
	updatedAt: number;
	sampled: boolean;
}
const cachedBreakdown = cachedReports<GoalBreakdown>(512);

export function goalDetails(
	api: MetrikaApi,
	siteId: string,
	counter: string,
	id: number,
	range: GoalReport['range'],
	force: boolean
) {
	const { start, end } = range;
	const key = JSON.stringify([siteId, counter, id, start, end]);
	return cachedBreakdown(key, force, async () => {
		const result = await api.goalBreakdown(counter, id, start, end);
		const invalid = new MetrikaError(502, 'Метрика вернула неполную разбивку достижений.');
		if (!Array.isArray(result.data) || Number(result.total_rows) > result.data.length)
			throw invalid;
		const first = Date.parse(start);
		const daily = Array<number>((Date.parse(end) - first) / day + 1).fill(0);
		const sources = new Map<string, number>();
		let total = 0;
		for (const row of result.data) {
			const source = row?.dimensions?.[0]?.name;
			const date = row?.dimensions?.[1]?.name;
			const value = row?.metrics?.[0];
			if (typeof date !== 'string' || !Number.isFinite(value) || value < 0) throw invalid;
			const index = (Date.parse(date) - first) / day;
			if (
				!Number.isInteger(index) ||
				index < 0 ||
				index >= daily.length ||
				iso(first + index * day) !== date
			)
				throw invalid;
			if (!value) continue;
			const label =
				typeof source === 'string' && source.trim() ? source.trim() : 'Источник не определён';
			daily[index] += value;
			total += value;
			sources.set(label, (sources.get(label) ?? 0) + value);
		}
		if (!result.sampled && Array.isArray(result.totals) && result.totals[0] !== total)
			throw invalid;
		return {
			daily,
			total,
			sampled: result.sampled === true,
			updatedAt: Date.now(),
			sources: Array.from(sources, ([name, reaches]) => ({ name, reaches })).sort(
				(a, b) => b.reaches - a.reaches
			)
		};
	});
}
