<script lang="ts" module>
	const filters = [
		['all', 'Все'],
		['sent', 'Отправлена'],
		['skipped', 'Не отправлена'],
		['unknown', 'Нет подтверждения']
	] as const;
	type Delivery = (typeof filters)[number][0];
	export interface RequestPage {
		counts: Record<Delivery, number>;
		reasons: Record<string, number>;
		total: number;
		pages: number;
		items: {
			id: string;
			time: string;
			status: string;
			goalStatus: string;
			goalCounter: string | null;
			href: string;
		}[];
	}
	export type RequestLoader = (
		day: string,
		page: number,
		delivery: Delivery,
		reason?: string
	) => Promise<RequestPage>;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { goalReasons } from '$lib/yandex-direct/goal-reasons';
	let {
		day,
		label,
		expected,
		load,
		close
	}: {
		day: string;
		label: string;
		expected?: number;
		load: RequestLoader;
		close: () => void;
	} = $props();
	const statuses: Record<string, string> = {
		new: 'Новая',
		processed: 'В работе',
		completed: 'Обработана',
		cancelled: 'Нецелевая'
	};
	const unknown: Record<string, string> = {
		unconfirmed:
			'Сайт вызвал reachGoal, но не получил подтверждение до тайм-аута или ухода со страницы.',
		error: 'При обработке события произошла ошибка.',
		eligible_unknown: 'Сервер разрешил отправку. Результат от браузера не получен.',
		unknown: 'Для заявки нет сохранённых данных об отправке.'
	};
	let reason = $state('');
	let reasons = $state.raw<Record<string, number>>({});
	const choices = $derived(
		Object.keys(goalReasons)
			.filter((key) => reasons[key] > 0 || reason === key)
			.sort((a, b) => (reasons[b] ?? 0) - (reasons[a] ?? 0))
	);
	let delivery = $state<Delivery>('all');
	let counts = $state.raw<RequestPage['counts'] | null>(null);
	let page = $state(1);
	let retry = $state(0);
	let result = $state.raw<RequestPage | null>(null);
	let failed = $state(false);
	$effect(() => {
		const current = page;
		const filter = delivery;
		const selectedReason = reason;
		retry;
		let active = true;
		result = null;
		failed = false;
		untrack(() => load(day, current, filter, selectedReason || undefined))
			.then((data) => {
				if (!active) return;
				if (!Array.isArray(data.items)) throw new Error();
				counts = data.counts;
				reasons = data.reasons;
				if (current > data.pages) {
					page = data.pages;
					return;
				}
				result = data;
			})
			.catch(() => {
				if (active) failed = true;
			});
		return () => {
			active = false;
		};
	});
</script>

<section
	class="min-w-0 rounded-xl border border-border-light bg-surface-card px-4 py-3 text-sm tabular-nums"
	aria-label="Заявки за выбранный день"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h4 class="font-semibold" aria-live="polite">
			Заявки за {label}{counts ? ' · ' + counts.all : ''}
		</h4>
		<div class="flex flex-wrap gap-3">
			{#if result}
				<button
					class="min-h-10 underline underline-offset-4"
					type="button"
					onclick={() => retry++}
					data-goal-ignore="Обновление статусов заявок за день">Обновить список</button
				>
			{/if}
			<button
				class="min-h-10 underline underline-offset-4"
				type="button"
				onclick={close}
				data-goal-ignore="Скрытие списка заявок за день">Скрыть список</button
			>
		</div>
	</div>
	{#if counts}
		<div role="group" aria-label="Статус отправки цели в Метрику" class="my-3 flex flex-wrap gap-2">
			{#each filters as [value, title]}
				<button
					type="button"
					class="delivery-filter flex min-h-10 items-center gap-2 rounded-lg border border-border-light px-3"
					aria-pressed={delivery === value}
					onclick={() => {
						delivery = value;
						reason = '';
						page = 1;
					}}
					data-goal-ignore="Фильтр заявок по статусу отправки цели"
				>
					{title}
					<strong
						class="rounded-md px-1.5"
						class:sent={value === 'sent'}
						class:skipped={value === 'skipped'}
						class:unknown={value === 'unknown'}>{counts[value]}</strong
					>
				</button>
			{/each}
		</div>
		{#if delivery === 'skipped' && choices.length}
			<fieldset class="mb-3 min-w-0 border-t border-border-light pt-2">
				<legend class="pr-2 text-sm font-semibold">Причина пропуска</legend>
				<div class="flex flex-wrap gap-2">
					{#each ['', ...choices] as key (key)}
						<button
							type="button"
							class="delivery-filter flex min-h-10 items-center gap-2 rounded-lg border border-border-light px-3 text-left text-sm"
							aria-pressed={reason === key}
							title={goalReasons[key]?.description}
							onclick={() => {
								reason = key;
								page = 1;
							}}
							data-goal-ignore="Фильтр по причине пропуска цели"
						>
							{key ? goalReasons[key].label : 'Все причины'}
							<strong>{key ? (reasons[key] ?? 0) : counts.skipped}</strong>
						</button>
					{/each}
				</div>
			</fieldset>
		{/if}
	{/if}
	{#if failed}
		<p role="alert">
			Не удалось загрузить заявки.
			<button
				class="min-h-10 underline"
				type="button"
				onclick={() => retry++}
				data-goal-ignore="Повтор загрузки заявок за день">Повторить</button
			>
		</p>
	{:else if !result}
		<p role="status">Загружаем заявки…</p>
	{:else}
		{#if expected !== undefined && expected !== result.counts.all}
			<p class="text-text-secondary">
				Список загружен заново. На графике сохранено другое количество заявок. Обновите статистику
				для сверки.
			</p>
		{/if}
		{#if !result.total}
			<p role="status">
				{reason
					? 'За этот день нет заявок с выбранной причиной.'
					: result.counts.all
						? 'За этот день нет заявок с выбранным статусом.'
						: 'За этот день заявок по форме нет.'}
			</p>
		{:else}
			<p class="mb-2 text-xs text-text-secondary">
				Время приёма по Москве. Статус цели основан на данных браузера. Подтверждение отправки не
				гарантирует, что Метрика зачла достижение в отчёте.
			</p>
			<ul class="divide-y divide-border-light">
				{#each result.items as item (item.id)}
					{@const sent = item.goalStatus === 'sent'}
					{@const reason = Object.hasOwn(goalReasons, item.goalStatus)
						? goalReasons[item.goalStatus].description
						: null}
					<li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
						<time datetime={day + 'T' + item.time + '+03:00'}>{item.time}</time>
						<span class="font-mono text-xs wrap-anywhere" title={item.id}
							>№ …{item.id.slice(-8)}</span
						>
						<span class="text-text-secondary">{statuses[item.status] ?? item.status}</span>
						<div class="min-w-0 flex-1 basis-60">
							<strong
								class="inline-block rounded-md px-2 py-1 text-xs"
								class:sent
								class:skipped={!!reason}
								class:unknown={!sent && !reason}
							>
								{sent ? 'Отправлена' : reason ? 'Не отправлена' : 'Нет подтверждения'}
							</strong>
							{#if item.goalCounter}<span class="ml-1 text-xs text-text-secondary"
									>Счётчик № {item.goalCounter}</span
								>{/if}
							{#if !sent}
								<p class="mt-1 text-xs text-text-secondary">
									{reason ??
										(Object.hasOwn(unknown, item.goalStatus)
											? unknown[item.goalStatus]
											: unknown.unknown)}
								</p>
							{/if}
						</div>
						<a
							class="ml-auto inline-flex min-h-10 items-center text-link-600 underline underline-offset-4"
							href={item.href}
							data-sveltekit-preload-data="off"
							aria-label={'Открыть заявку ' + item.id + ' в CRM'}>Открыть в CRM →</a
						>
					</li>
				{/each}
			</ul>
			{#if result.pages > 1}
				<div class="flex flex-wrap items-center justify-between gap-3 border-t border-border-light">
					<button
						class="min-h-11 disabled:opacity-50"
						type="button"
						disabled={page === 1}
						onclick={() => page--}
						data-goal-ignore="Предыдущая страница заявок">Назад</button
					>
					<span role="status">{page} из {result.pages}</span>
					<button
						class="min-h-11 disabled:opacity-50"
						type="button"
						disabled={page >= result.pages}
						onclick={() => page++}
						data-goal-ignore="Следующая страница заявок">Далее</button
					>
				</div>
			{/if}
		{/if}
	{/if}
</section>

<style>
	.delivery-filter[aria-pressed='true'] {
		border-color: var(--color-text-primary);
		background: var(--color-ink-50);
		font-weight: 600;
	}
	.delivery-filter:hover {
		border-color: var(--color-text-secondary);
	}

	.sent {
		background: color-mix(in srgb, var(--color-cat-2-500) 18%, var(--color-surface-card));
	}
	.skipped {
		background: color-mix(in srgb, var(--color-cat-6-500) 15%, var(--color-surface-card));
	}
	.unknown {
		background: var(--color-ink-100);
	}
</style>
