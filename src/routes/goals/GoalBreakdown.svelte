<script lang="ts">
	import DayRequests, { type RequestLoader } from './DayRequests.svelte';
	import { untrack } from 'svelte';
	import type { GoalBreakdown } from '$lib/server/metrika-report';

	let {
		start,
		end,
		total,
		reachesByDate,
		requestsByDate,
		loadRequests,
		refresh,
		load
	}: {
		start: string;
		end: string;
		total: number;
		reachesByDate?: Record<string, number>;
		loadRequests?: RequestLoader;
		requestsByDate?: Record<string, number> | null;
		refresh: number;
		load: (force: boolean, signal: AbortSignal) => Promise<GoalBreakdown>;
	} = $props();

	let result = $state.raw<GoalBreakdown | null>(null);
	let loading = $state(true);
	let error = $state('');
	let retry = $state(0);
	let selected = $state(0);
	let requestDay = $state<number | null>(null);
	let lastRefresh = untrack(() => refresh);
	$effect(() => {
		const force = refresh !== lastRefresh || retry > 0;
		lastRefresh = refresh;
		const controller = new AbortController();
		loading = true;
		error = '';
		untrack(() => load(force, controller.signal))
			.then((data) => {
				if (controller.signal.aborted) return;
				if (!data.daily?.length) throw new Error('В отчёте нет данных по дням.');
				result = data;
				selected = mismatches[0] ?? values.indexOf(Math.max(...values));
			})
			.catch((reason) => {
				if (!controller.signal.aborted)
					error = reason instanceof Error ? reason.message : 'Не удалось загрузить данные.';
			})
			.finally(() => {
				if (!controller.signal.aborted) loading = false;
			});
		return () => controller.abort();
	});
	const counts = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
	const shares = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
	const dateLabel = new Intl.DateTimeFormat('ru-RU', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	});
	const dateAt = (i: number) => dateLabel.format(Date.parse(start) + i * 86400000);
	// Use the same snapshot as the filter; the sources report may arrive later.
	function align(days: Record<string, number>) {
		return (result?.daily ?? []).map(
			(_, i) => days[new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10)] ?? 0
		);
	}
	const values = $derived(reachesByDate ? align(reachesByDate) : (result?.daily ?? []));
	const requests = $derived(requestsByDate ? align(requestsByDate) : null);
	const requestTotal = $derived(requests?.reduce((sum, n) => sum + n, 0) ?? 0);
	const mismatches = $derived(
		requests ? values.flatMap((value, i) => (value !== requests[i] ? [i] : [])) : []
	);
	const peak = $derived(Math.max(1, ...values, ...(requests ?? [])));
	const difference = $derived(values[selected] - (requests?.[selected] ?? 0));
	const deltaText = $derived(
		difference
			? 'В Метрике на ' +
					counts.format(Math.abs(difference)) +
					(difference > 0 ? ' больше' : ' меньше')
			: 'Совпадают'
	);
	function nextMismatch() {
		selected = mismatches.find((i) => i > selected) ?? mismatches[0];
	}
	const x = (i: number) => ((i + 0.5) * 1000) / values.length;
	const y = (value: number) => 140 - (value * 136) / peak;
	const line = $derived(
		values.length > (requests ? 45 : 90) ? values.map((v, i) => x(i) + ',' + y(v)).join(' ') : ''
	);
	function openDay() {
		if (loadRequests) requestDay = selected;
	}
	function inspect(event: MouseEvent) {
		const bounds = (event.currentTarget as HTMLInputElement).getBoundingClientRect();
		selected = Math.max(
			0,
			Math.min(
				values.length - 1,
				Math.floor(((event.clientX - bounds.left) / bounds.width) * values.length)
			)
		);
	}
</script>

<section
	class="min-w-0 space-y-3 xl:col-span-2"
	aria-label="Достижения и источники трафика"
	aria-busy={loading}
>
	{#if loading}<p role="status" class="text-sm text-text-secondary">
			Загружаем достижения по дням и источникам…
		</p>{/if}
	{#if error}
		<div class="flex flex-wrap items-center gap-3 text-sm" role="alert">
			{error}
			<button
				class="min-h-11 underline"
				type="button"
				onclick={() => retry++}
				data-goal-ignore="Повтор загрузки разбивки цели">Повторить</button
			>
		</div>
	{/if}
	{#if result}
		<div
			class="grid min-w-0 gap-5 rounded-xl border border-border-light bg-surface-card p-4 text-sm tabular-nums xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
		>
			<div class="min-w-0">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h4 class="font-semibold">
						{requests ? 'Метрика и заявки по дням' : 'Достижения по дням'}
					</h4>
					{#if !requests}<span class="text-text-secondary"
							>Всего {counts.format(reachesByDate ? total : result.total)}</span
						>{/if}
				</div>
				{#if requestsByDate === null}
					<p class="mt-1 text-xs text-text-secondary">Данные о заявках по дням недоступны.</p>
				{/if}
				{#if requests}
					<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
						<span
							><i class="inline-block size-2.5 rounded-sm bg-link-500"></i> Метрика
							<strong>{counts.format(reachesByDate ? total : result.total)}</strong></span
						>
						<span
							><i class="inline-block size-2.5 rounded-sm bg-cat-2-500"></i> Заявки
							<strong>{counts.format(requestTotal)}</strong></span
						>
					</div>
				{/if}
				{#if result.total || requestTotal}
					<div class="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
						{#if requests}
							<strong>{dateAt(selected)}</strong>
							<span
								>Метрика {counts.format(values[selected])} · Заявки {counts.format(
									requests[selected]
								)}</span
							>
							<span class="font-semibold">{deltaText}</span>
						{:else}
							<strong class="text-xl">{counts.format(values[selected])}</strong>
							<span class="text-text-secondary">{dateAt(selected)}</span>
						{/if}
					</div>
					<div class="mt-2 grid grid-cols-[auto_1fr] gap-x-2 text-xs text-text-secondary">
						<div class="flex flex-col justify-between">
							<span>{counts.format(peak)}</span><span>0</span>
						</div>
						<div class="plot relative h-36 min-w-0 text-link-500">
							<svg
								class="h-full w-full"
								viewBox="0 0 1000 142"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path
									d="M0 4H1000 M0 72H1000 M0 140H1000"
									stroke="var(--color-border-light)"
									vector-effect="non-scaling-stroke"
									fill="none"
								/>
								{#each mismatches as index}
									<rect
										x={(index * 1000) / values.length}
										width={1000 / values.length}
										height="140"
										fill="var(--color-cat-6-500)"
										opacity=".13"
									/>
								{/each}
								{#if line}
									<polygon
										points={'0,140 ' + line + ' 1000,140'}
										fill="currentColor"
										opacity=".12"
									/>
									<polyline
										points={line}
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										vector-effect="non-scaling-stroke"
									/>
									{#if requests}
										<polyline
											points={requests.map((v, i) => x(i) + ',' + y(v)).join(' ')}
											fill="none"
											stroke="var(--color-cat-2-500)"
											stroke-width="2.5"
											stroke-dasharray="5 3"
											vector-effect="non-scaling-stroke"
										/>
									{/if}
								{:else}
									{@const width = Math.min(100, 760 / values.length)}
									{@const bar = requests ? width * 0.46 : width}
									{#each values as value, i}
										<rect
											x={x(i) - width / 2}
											y={y(value)}
											width={bar}
											height={140 - y(value)}
											rx={Math.min(3, width / 4)}
											fill="currentColor"
											opacity={i === selected ? 1 : 0.72}
										/>
										{#if requests}
											<rect
												x={x(i) + width / 2 - bar}
												y={y(requests[i])}
												width={bar}
												height={140 - y(requests[i])}
												rx={Math.min(3, bar / 4)}
												fill="var(--color-cat-2-500)"
												opacity={i === selected ? 1 : 0.85}
											/>
										{/if}
									{/each}
								{/if}
								<path
									d={`M${x(selected)} 0V140`}
									stroke="currentColor"
									stroke-dasharray="3 4"
									vector-effect="non-scaling-stroke"
								/>
							</svg>
							{#if requests && line}
								<span
									class="absolute size-2 -translate-x-1/2 -translate-y-1/2 bg-cat-2-500"
									style:left={x(selected) / 10 + '%'}
									style:top={(y(requests[selected]) / 142) * 100 + '%'}
								></span>
							{/if}
							{#if !requests || line}
								<span
									class="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
									style:left={x(selected) / 10 + '%'}
									style:top={(y(values[selected]) / 142) * 100 + '%'}
								></span>
							{/if}
							{#if values.length === 1 && loadRequests}
								<button
									type="button"
									class="absolute inset-0 w-full cursor-pointer"
									aria-label="Показать заявки за день"
									onclick={openDay}
									data-goal-ignore="Открытие заявок за единственный день графика"
								></button>
							{:else if values.length > 1}
								<input
									class="absolute inset-0 h-full w-full cursor-crosshair opacity-0"
									type="range"
									min="0"
									max={values.length - 1}
									bind:value={selected}
									onpointermove={inspect}
									onclick={(event) => {
										if (event.detail) inspect(event);
										openDay();
									}}
									onkeydown={(event) => {
										if (loadRequests && event.key === 'Enter') {
											event.preventDefault();
											openDay();
										}
									}}
									data-goal-ignore="Выбор дня на графике и просмотр заявок"
									aria-label="Выберите день на графике"
									aria-valuetext={dateAt(selected) +
										', достижений ' +
										counts.format(values[selected]) +
										(requests
											? ', заявок ' + counts.format(requests[selected]) + ', ' + deltaText
											: '')}
								/>
							{/if}
						</div>
						<div class="col-start-2 mt-1 flex justify-between">
							<span>{dateAt(0)}</span>{#if start !== end}<span>{dateAt(values.length - 1)}</span
								>{/if}
						</div>
					</div>
					{#if loadRequests}
						<button
							class="min-h-10 text-link-600 underline underline-offset-4"
							type="button"
							onclick={openDay}
							data-goal-ignore="Открытие заявок за выбранную дату"
						>
							Показать заявки за {dateAt(selected)}
						</button>
					{/if}
					{#if requests}
						<div class="mt-2 flex flex-wrap items-center justify-between gap-x-2 text-xs">
							{#if mismatches.length}
								<span
									><i class="inline-block size-2.5 rounded-sm bg-cat-6-500/30"></i> Дни с
									расхождениями — {mismatches.length} из {values.length}</span
								>
								{#if mismatches.length > 1 || !difference}
									<button
										type="button"
										class="min-h-10 font-semibold underline underline-offset-4"
										onclick={nextMismatch}
										data-goal-ignore="Выбор дня с расхождением на графике"
										>{mismatches.length === 1 ? 'К расхождению' : 'Следующее расхождение'}</button
									>
								{/if}
							{:else}
								<span>Значения совпадают во все дни.</span>
							{/if}
						</div>
					{/if}
				{:else}
					<p class="mt-3 text-text-secondary">
						{requests
							? 'За выбранный период нет ни достижений, ни заявок.'
							: 'За выбранный период достижений нет.'}
					</p>
				{/if}
			</div>
			<div class="min-w-0">
				<h4 class="font-semibold">Источники трафика</h4>
				<p class="mt-1 text-xs text-text-secondary">Последний переход · достижения и доля</p>
				<ul class="mt-3 space-y-3">
					{#each result.sources as source}
						<li>
							<div class="flex items-baseline justify-between gap-2">
								<span class="min-w-0 wrap-anywhere">{source.name}</span>
								<span class="shrink-0 font-semibold"
									>{counts.format(source.reaches)}
									<span class="font-normal text-text-secondary"
										>· {shares.format(source.reaches / result.total)}</span
									></span
								>
							</div>
							<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
								<div
									class="h-full rounded-full bg-link-500"
									style:width={(source.reaches / result.total) * 100 + '%'}
								></div>
							</div>
						</li>
					{:else}
						<li class="text-text-secondary">Нет достижений для разбивки.</li>
					{/each}
				</ul>
			</div>
		</div>
		{#if loadRequests && requestDay !== null}
			{@const day = new Date(Date.parse(start) + requestDay * 86400000).toISOString().slice(0, 10)}
			{#key day + ':' + refresh}
				<DayRequests
					{day}
					label={dateAt(requestDay)}
					expected={requests?.[requestDay]}
					load={loadRequests}
					close={() => (requestDay = null)}
				/>
			{/key}
		{/if}
		{#if result.sampled || result.total !== total}
			<p class="text-xs text-text-secondary">
				{result.sampled ? 'Яндекс использовал выборку данных. ' : ''}{result.total !== total
					? 'Итог отличается от сводки. Отчёты получены отдельно.'
					: ''}
			</p>
		{/if}
	{/if}
</section>

<style>
	.plot:focus-within {
		outline: 2px solid currentColor;
		outline-offset: 3px;
	}
</style>
