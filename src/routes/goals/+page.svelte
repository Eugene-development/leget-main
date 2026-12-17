<script lang="ts">
	import { notifyError } from '$lib/utils/notify-error';
	import { onMount, untrack } from 'svelte';
	import type { SiteGoalState, goalCapacity } from '$lib/server/metrika-api';
	let {
		data
	}: {
		data: {
			clientId: string;
			storageError: string;
			goalsSite: { domain: string; template: string; counterId: string };
		};
	} = $props();
	let selectedTemplate = $state(untrack(() => data.goalsSite.template));
	const goalDefinitions = $derived(goalsForTemplate(selectedTemplate, data.goalsSite.domain));
	let counterId = $state(untrack(() => data.goalsSite.counterId));
	let selectedCounter = $state(untrack(() => data.goalsSite.counterId));
	let counters = $state<{ id: string; name: string }[]>([]);
	let remoteStates = $state<Record<string, SiteGoalState>>({});
	let capacity = $state<ReturnType<typeof goalCapacity> | null>(null);
	let selected = $state<string[]>([]);
	const statesLoaded = $derived(!!capacity);
	const free = $derived(capacity?.free ?? 0);
	let busy = $state('');
	let integrationMessage = $state('');
	let integrationError = $state(untrack(() => data.storageError));
	let clientId = $state(untrack(() => data.clientId));
	let token = $state('');
	let editing = $state(false);
	const validClient = $derived(/^[a-z0-9]{32}$/i.test(clientId.trim()));
	async function changeAccess(operation: 'save' | 'disconnect') {
		if (busy) return;
		if (
			operation === 'disconnect' &&
			!window.confirm(
				'Удалить сохранённый доступ к Метрике этого сайта? Счётчик и цели останутся в Яндексе.'
			)
		)
			return;
		busy = operation;
		integrationError = '';
		integrationMessage = '';
		creationFeedback = false;
		try {
			if (operation === 'save')
				await metrikaRequest(operation, { clientId: clientId.trim(), token: token.trim() });
			else await metrikaRequest(operation);
			window.location.reload();
		} catch (error) {
			integrationError = notifyError(error, 'Не удалось изменить подключение.');
			busy = '';
		} finally {
			token = '';
		}
	}
	let creationFeedback = $state(false);
	let cancelled = $state(false);
	const ownTemplate = $derived(selectedTemplate === data.goalsSite.template);
	const missingGoals = $derived(
		goalDefinitions.filter((goal) => remoteStateFor(goal)?.state === 'missing')
	);
	const canCreate = $derived(data.clientId && !!counterId && ownTemplate && statesLoaded && !busy);

	async function metrikaRequest(operation: string, extra: Record<string, string | boolean> = {}) {
		const response = await fetch('/goals/metrika', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ operation, ...extra }),
			signal: AbortSignal.timeout(operation === 'report' ? 100000 : 45000)
		});
		const result = await response.json().catch(() => ({}));
		if (!response.ok)
			throw new Error(result.message || 'Не удалось выполнить запрос. Обновите статусы.');
		return result;
	}
	import GoalBreakdownPanel from './GoalBreakdown.svelte';
	import type { GoalReport, GoalBreakdown } from '$lib/server/metrika-report';
	const periods = [
		['1', 'Сегодня'],
		['yesterday', 'Вчера'],
		['7', '7 дней'],
		['30', '30 дней'],
		['90', '90 дней'],
		['custom', 'Свой период']
	];
	let period = $state('30');
	let start = $state('');
	let end = $state('');
	let report = $state.raw<GoalReport | null>(null);
	let expanded = $state<Record<string, boolean>>({});
	let refreshDetails = $state(0);
	// Queue expanded cards so a manual refresh does not flood the counter.
	let detailQueue: Promise<void> = Promise.resolve();
	function loadDetails(
		eventName: string,
		id: number,
		range: GoalReport['range'],
		force: boolean,
		signal: AbortSignal
	): Promise<GoalBreakdown> {
		const args = {
			counterId,
			template: selectedTemplate,
			eventName,
			goalId: String(id),
			period: 'custom',
			start: range.start,
			end: range.end,
			force
		};
		const job = detailQueue.then(() => {
			signal.throwIfAborted();
			return metrikaRequest('details', args);
		});
		detailQueue = job.then(
			() => {},
			() => {}
		);
		return job;
	}
	let reportError = $state('');
	let reportLoading = $state(false);
	let sequence = 0;
	const reportIds = $derived(
		ownTemplate && capacity && busy !== 'create'
			? Object.values(remoteStates)
					.flatMap((remote) =>
						remote.state === 'created' || remote.state === 'paused' ? [remote.id] : []
					)
					.sort((a, b) => a - b)
					.join(',') || (goalDefinitions.some((goal) => goal.formId) ? 'forms' : '')
			: ''
	);
	const invalidDates = $derived(period === 'custom' && (!start || !end || start > end));
	const queryKey = $derived(
		reportIds && !invalidDates
			? JSON.stringify([counterId, reportIds, period, period === 'custom' ? [start, end] : null])
			: ''
	);
	async function loadReport(force = false) {
		const current = ++sequence;
		reportLoading = true;
		reportError = '';
		try {
			const result = await metrikaRequest('report', {
				template: selectedTemplate,
				counterId,
				period,
				start,
				end,
				force
			});
			if (current !== sequence) return;
			if (!result.rows || !result.range) throw new Error('Не удалось получить статистику.');
			report = result;
			if (force) refreshDetails++;
		} catch (error) {
			if (current === sequence)
				reportError = error instanceof Error ? error.message : 'Не удалось получить статистику.';
		} finally {
			if (current === sequence) reportLoading = false;
		}
	}
	$effect(() => {
		const key = queryKey;
		report = null;
		reportLoading = !!key;
		reportError = '';
		if (!key) return;
		const timer = setTimeout(() => void loadReport(), 250);
		return () => {
			clearTimeout(timer);
			sequence++;
		};
	});
	const count = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
	const percent = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
	const changeFormat = new Intl.NumberFormat('ru-RU', {
		maximumFractionDigits: 1,
		signDisplay: 'exceptZero'
	});
	const timestamp = new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'Europe/Moscow'
	});
	const shortDate = (iso: string) => iso.split('-').reverse().join('.');
	const interval = (from: string, to: string) =>
		from === to ? shortDate(from) : shortDate(from) + ' – ' + shortDate(to);
	type DeleteTarget = { id: number; name: string; eventName: string };
	let legacyGoals = $state<DeleteTarget[]>([]);
	let remoteNames = $state<Record<string, string>>({});
	let deletion = $state<(DeleteTarget & { counterId: string; template: string }) | null>(null);
	let deleteDialog: HTMLDialogElement;
	function askDelete(target: DeleteTarget) {
		if (!canCreate) return;
		deletion = { ...target, counterId, template: selectedTemplate };
		deleteDialog.showModal();
	}
	function applySnapshot(result: {
		states: Record<string, SiteGoalState>;
		names: Record<string, string>;
		legacyGoals: DeleteTarget[];
		capacity: ReturnType<typeof goalCapacity> | null;
	}) {
		remoteStates = result.states;
		remoteNames = result.names;
		legacyGoals = result.legacyGoals;
		capacity = result.capacity;
		selected = selected.filter((name) => remoteStates[name]?.state === 'missing');
	}
	async function confirmDelete() {
		const target = deletion;
		deleteDialog.close();
		if (
			!target ||
			!canCreate ||
			target.counterId !== counterId ||
			target.template !== selectedTemplate
		)
			return;
		busy = 'delete';
		creationFeedback = true;
		integrationMessage = 'Проверяем и удаляем цель в Метрике…';
		integrationError = '';
		try {
			const result = await metrikaRequest('delete', {
				confirmed: true,
				counterId,
				template: selectedTemplate,
				goalId: String(target.id),
				name: target.name,
				eventName: target.eventName
			});
			applySnapshot(result);
			integrationMessage = `Цель «${target.name}» удалена из Метрики. Свободно мест: ${result.capacity.free}.`;
		} catch (error) {
			capacity = null;
			remoteStates = {};
			integrationMessage = '';
			integrationError = notifyError(error, 'Не удалось подтвердить удаление. Обновите статусы.');
		} finally {
			busy = '';
		}
	}
	async function readRemoteState() {
		const result = await metrikaRequest('status');
		counters = result.counters;
		if (counterId !== result.counterId) selected = [];
		counterId = result.counterId;
		selectedCounter = counterId || counters[0]?.id || '';
		applySnapshot(result);
		integrationError = result.counterError || '';
	}
	async function refreshMetrika() {
		if (busy) return;
		busy = 'refresh';
		remoteStates = {};
		creationFeedback = false;
		integrationError = '';
		integrationMessage = '';
		capacity = null;
		try {
			await readRemoteState();
		} catch (error) {
			integrationError = notifyError(error, 'Не удалось проверить подключение.');
		} finally {
			busy = '';
		}
	}
	async function connectCounter() {
		if (busy || !selectedCounter) return;
		busy = 'connect';
		creationFeedback = false;
		integrationError = '';
		integrationMessage = '';
		capacity = null;
		remoteStates = {};
		try {
			const result = await metrikaRequest('connect', { counterId: selectedCounter });
			selected = [];
			counterId = result.counterId;
			integrationMessage = 'Счётчик сохранён в настройках сайта.';
			await readRemoteState();
		} catch (error) {
			integrationError = notifyError(error, 'Не удалось подключить счётчик.');
		} finally {
			busy = '';
		}
	}
	async function toggleGoal(goal: GoalDefinition) {
		const remote = remoteStateFor(goal);
		if (!canCreate || (remote?.state !== 'created' && remote?.state !== 'paused')) return;
		const pause = remote.state === 'created';
		busy = goal.eventName;
		creationFeedback = true;
		integrationError = '';
		integrationMessage = '';
		try {
			const result = await metrikaRequest(pause ? 'pause' : 'resume', {
				template: selectedTemplate,
				counterId,
				eventName: goal.eventName,
				goalId: String(remote.id)
			});
			remoteStates[goal.eventName] = { state: result.state, id: result.id };
			capacity = result.capacity;
			integrationMessage = `«${goal.name}» — ${pause ? 'отключена' : 'подключена'}.`;
		} catch (error) {
			capacity = null;
			remoteStates = {};
			integrationError = notifyError(error, 'Не удалось изменить настройку. Обновите статусы.');
		} finally {
			busy = '';
		}
	}
	async function createGoals(goals: GoalDefinition[]) {
		if (!canCreate || !goals.length || goals.length > free) return;
		busy = 'create';
		creationFeedback = true;
		integrationError = '';
		integrationMessage = '';
		cancelled = false;
		let completed = 0;
		const template = selectedTemplate;
		const targetCounter = counterId;
		try {
			for (const goal of creationQueue(goals)) {
				// Leave room for status requests under the 120 requests/minute limit.
				if (completed && !cancelled) await new Promise((resolve) => setTimeout(resolve, 550));
				if (cancelled) break;
				integrationMessage = `Обработка ${completed + 1} из ${goals.length}: ${goal.name}`;
				const result = await metrikaRequest('create', {
					template,
					counterId: targetCounter,
					eventName: goal.eventName,
					remaining: String(goals.length - completed)
				});
				remoteStates = { ...remoteStates, [goal.eventName]: { state: 'created', id: result.id } };
				capacity = result.capacity;
				selected = selected.filter((name) => name !== goal.eventName);
				completed++;
			}
			integrationMessage = `${cancelled ? 'Остановлено.' : 'Готово.'} Подтверждено целей: ${completed} из ${goals.length}.`;
		} catch (error) {
			capacity = null;
			remoteStates = {};
			integrationMessage = `Подтверждено целей: ${completed} из ${goals.length}.`;
			integrationError = notifyError(
				error,
				'Не удалось создать цель. Обновите статусы перед повтором.'
			);
		} finally {
			busy = '';
		}
	}
	onMount(() => {
		if (data.clientId) void refreshMetrika();
		return () => {
			cancelled = true;
			copyAttempt++;
			clearTimeout(copyTimeout);
		};
	});

	import {
		creationQueue,
		goalsForTemplate,
		goalTemplates,
		type GoalDefinition,
		type GoalPage,
		type GoalPriority,
		type GoalType
	} from '$lib/yandex-direct/goals';

	import { formAcceptedEvent } from '$lib/utils/form-submission';

	type TypeFilter = 'all' | GoalType;
	type MetrikaStatus = SiteGoalState['state'] | 'unchecked';
	const copyFields = {
		eventName: {
			label: 'ID',
			action: 'Скопировать идентификатор события',
			success: 'Идентификатор события скопирован.',
			failure: 'Не удалось скопировать идентификатор. Его можно выделить в деталях цели.'
		},
		name: {
			label: 'Название',
			action: 'Скопировать название цели',
			success: 'Название цели скопировано.',
			failure: 'Не удалось скопировать название. Его можно выделить в заголовке цели.'
		}
	};
	type CopyField = keyof typeof copyFields;

	const typeOptions = [
		{ value: 'all', label: 'Все типы' },
		{ value: 'compound', label: 'Составные цели' },
		{ value: formAcceptedEvent, label: 'Форма отправлена' }
	] as const satisfies readonly { value: TypeFilter; label: string }[];

	const metrikaStatusLabels = {
		created: 'Подключена',
		paused: 'Отключена на сайте',
		missing: 'Не создана в Метрике',
		conflict: 'Конфликт в Метрике',
		unchecked: 'Статус в Метрике не проверен'
	} satisfies Record<MetrikaStatus, string>;

	let scenarioGoal = $state.raw<GoalDefinition | null>(null);
	function showScenario(dialog: HTMLDialogElement) {
		dialog.showModal();
	}

	let query = $state('');
	let typeFilter = $state<TypeFilter>('all');
	const comparisons = $derived(
		Object.entries(report?.comparisons ?? {}).filter(
			([event, item]) => item.difference !== undefined && item.goalId === remoteStates[event]?.id
		)
	);
	const mismatchEvents = $derived(
		new Set(
			comparisons
				.filter(([, item]) => item.difference !== 0 || !!item.mismatchDays)
				.map(([event]) => event)
		)
	);
	const incompleteDays = $derived(
		comparisons.filter(([, item]) => item.mismatchDays === undefined).length
	);
	let metrikaFilter = $state<'all' | 'mismatch' | MetrikaStatus>('all');
	let routeFilter = $state('all');
	let copyFeedback = $state<{
		goalId: string;
		field: CopyField;
		message: string;
		failed: boolean;
	} | null>(null);
	let copyAttempt = 0;
	let copyTimeout: ReturnType<typeof setTimeout> | undefined;

	function pageKey(page: GoalPage): string {
		return page.scope === 'sitewide' ? 'sitewide' : `route:${page.path}`;
	}

	function remoteStateFor(goal: GoalDefinition): SiteGoalState | undefined {
		return ownTemplate && data.clientId && counterId && goal.status === 'implemented'
			? remoteStates[goal.eventName]
			: undefined;
	}

	const routeOptions = $derived.by(() => {
		const unique = new Map<string, GoalPage>();
		for (const goal of goalDefinitions) {
			for (const page of goal.pages) unique.set(pageKey(page), page);
		}
		return [...unique.values()].sort((a, b) => {
			const aValue = a.scope === 'sitewide' ? '' : a.path;
			const bValue = b.scope === 'sitewide' ? '' : b.path;
			return aValue.localeCompare(bValue, 'ru');
		});
	});

	const filteredGoals = $derived.by(() => {
		const needle = query.trim().toLocaleLowerCase('ru');
		return goalDefinitions.filter((goal) => {
			const matchesType = typeFilter === 'all' || goal.type === typeFilter;
			const matchesRoute =
				routeFilter === 'all' || goal.pages.some((page) => pageKey(page) === routeFilter);
			const matchesMetrika =
				metrikaFilter === 'all' ||
				(metrikaFilter === 'mismatch' && mismatchEvents.has(goal.eventName)) ||
				(goal.status === 'implemented' &&
					(remoteStateFor(goal)?.state ?? 'unchecked') === metrikaFilter);
			if (!matchesType || !matchesRoute || !matchesMetrika) return false;
			if (!needle) return true;

			const searchable = [
				goal.name,
				goal.description ?? '',
				goal.eventName,
				...(goal.dependsOn ?? []),
				...goal.pages.flatMap((page) => [
					page.label,
					page.scope === 'sitewide' ? 'весь сайт все страницы' : page.path,
					...(page.articles ?? [])
				])
			]
				.join(' ')
				.toLocaleLowerCase('ru');
			return searchable.includes(needle);
		});
	});

	const visibleMissing = $derived(
		filteredGoals.filter((goal) => remoteStateFor(goal)?.state === 'missing')
	);
	const chosen = $derived(missingGoals.filter((goal) => selected.includes(goal.eventName)));
	const visibleCount = $derived(
		visibleMissing.filter((goal) => selected.includes(goal.eventName)).length
	);
	function selectVisible(checked: boolean) {
		const visible = visibleMissing.map((goal) => goal.eventName);
		selected = checked
			? [...new Set([...selected, ...visible])]
			: selected.filter((name) => !visible.includes(name));
	}

	const acceptedFormGoals = $derived(
		filteredGoals.filter((goal) => goal.type === formAcceptedEvent)
	);
	const compoundGoals = $derived(filteredGoals.filter((goal) => goal.type === 'compound'));
	const activeFilterCount = $derived(
		(typeFilter === 'all' ? 0 : 1) +
			(metrikaFilter === 'all' ? 0 : 1) +
			(routeFilter === 'all' ? 0 : 1) +
			(query.trim() ? 1 : 0)
	);
	const selectedRouteLabel = $derived(
		routeFilter === 'all'
			? 'Любая страница'
			: routeFilter === 'sitewide'
				? 'Весь сайт'
				: (routeOptions.find((page) => pageKey(page) === routeFilter)?.label ?? 'Любая страница')
	);

	function resetFilters() {
		query = '';
		typeFilter = 'all';
		metrikaFilter = 'all';
		routeFilter = 'all';
	}

	async function copyGoalField(goal: GoalDefinition, field: CopyField) {
		const attempt = ++copyAttempt;
		clearTimeout(copyTimeout);
		copyFeedback = null;
		let failed = false;
		try {
			await navigator.clipboard.writeText(goal[field]);
		} catch {
			failed = true;
		}
		if (attempt !== copyAttempt) return;
		copyFeedback = {
			goalId: goal.id,
			field,
			failed,
			message: failed ? copyFields[field].failure : copyFields[field].success
		};
		if (!failed) copyTimeout = setTimeout(() => (copyFeedback = null), 2400);
	}

	function priorityLabel(priority: GoalPriority): string {
		return priority === 'high' ? 'Высокий' : priority === 'medium' ? 'Средний' : 'Низкий';
	}
</script>

<svelte:head>
	<title>Карта целей — Яндекс Метрика</title>
	<meta name="description" content="Карта триггерных и составных целей сайта" />
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="goals min-h-screen bg-slate-50 text-slate-900">
	{#if scenarioGoal}
		{@const goal = scenarioGoal}
		<dialog
			use:showScenario
			aria-labelledby="scenario-title"
			onclose={() => (scenarioGoal = null)}
			class="panel m-auto max-h-[85dvh] w-[min(92vw,38rem)] overflow-y-auto overscroll-contain bg-surface-card p-0 text-text-primary backdrop:bg-scrim/60"
		>
			<header
				class="sticky top-0 flex items-center justify-between gap-3 border-b border-border-light bg-surface-card px-4 py-3 sm:px-6"
			>
				<h2 id="scenario-title" class="text-base font-semibold">Сценарий срабатывания</h2>
				<button
					type="button"
					class="action shrink-0"
					onclick={(event) => event.currentTarget.closest('dialog')?.close()}
					data-goal-ignore="Закрытие описания сценария цели">Закрыть</button
				>
			</header>
			<div class="space-y-5 p-4 text-sm leading-relaxed wrap-anywhere sm:p-6">
				<h3 class="text-lg font-semibold">{goal.name}</h3>
				{#if goal.description}
					<p>{goal.description}</p>
				{/if}
				{#if goal.status === 'draft'}
					<p>Черновик. Событие не отправляется.</p>
					<p>{goal.condition}</p>
				{:else if goal.type === formAcceptedEvent}
					<ol class="list-decimal space-y-2 pl-5">
						<li>Посетитель заполняет форму и отправляет её.</li>
						<li>Сервер сохраняет заявку и возвращает её идентификатор.</li>
						<li>Сервер подтверждает прохождение антибот-проверки.</li>
					</ol>
					<p>Открытие формы, ошибка отправки или повтор той же заявки не засчитываются.</p>
				{:else if goal.dependsOn?.length}
					<ol class="list-decimal space-y-3 pl-5 marker:font-semibold">
						{#each goal.dependsOn as step}
							<li class="pl-1">{step}</li>
						{/each}
					</ol>
				{:else}
					<p>{goal.condition}</p>
				{/if}
				{#if goal.type === 'compound' && goal.status === 'implemented'}
					<div class="rounded-lg bg-ink-50 p-3 text-text-secondary">
						{#if selectedTemplate === 'Promo-2'}
							<p>
								При скрытии вкладки текущая последовательность сбрасывается. Цель учитывается один
								раз за визит. После 30 минут бездействия начинается новый визит.
							</p>
						{:else}
							<p>Событие отправляется в Метрику только после выполнения всех шагов.</p>
						{/if}
					</div>
				{/if}
				<details class="group/locations rounded-lg border border-border-light bg-surface-card">
					<summary
						class="location-summary flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2 text-sm"
					>
						<span class="font-semibold">Где срабатывает</span>
						<span class="ml-auto text-xs text-text-secondary tabular-nums">{goal.pages.length}</span
						>
						{@render chevron('size-4 shrink-0 text-text-secondary group-open/locations:rotate-180')}
					</summary>
					<ul class="divide-y divide-border-light border-t border-border-light">
						{#each goal.pages as page (pageKey(page))}
							<li class="px-3 py-3 wrap-anywhere">
								{#if page.scope === 'route' && page.path.includes('{')}
									<span class="text-sm">{page.label} <code class="text-xs">{page.path}</code></span>
								{:else if page.scope === 'route'}
									<a
										href={page.path}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex flex-wrap items-baseline gap-x-2 text-sm underline underline-offset-4"
									>
										{page.label} <code class="text-xs">{page.path}</code>
									</a>
								{:else}
									<span class="text-sm">{page.label}</span>
								{/if}
								{#if page.articles?.length}
									<p class="mt-1 text-xs text-text-secondary">
										{page.articles.length === 1 ? 'Артикул' : 'Артикулы'}
										{page.articles.join(', ')}
									</p>
								{:else if page.articles && goal.type === formAcceptedEvent}
									<p class="mt-1 text-xs text-text-secondary">
										Общая форма без отдельного артикула
									</p>
								{/if}
							</li>
						{/each}
					</ul>
				</details>
			</div>
		</dialog>
	{/if}
	<dialog
		bind:this={deleteDialog}
		onclose={() => (deletion = null)}
		aria-labelledby="delete-title"
		aria-describedby="delete-warning"
		class="panel m-auto w-[min(92vw,30rem)] bg-surface-card p-6 text-text-primary backdrop:bg-scrim/60"
	>
		<h2 id="delete-title" class="text-xl">Удалить цель из Яндекс Метрики?</h2>
		<div id="delete-warning" class="my-4 space-y-3 text-sm">
			<p class="font-semibold wrap-anywhere">«{deletion?.name}» · № {deletion?.id}</p>
			<p>{data.goalsSite.domain} · Счётчик № {deletion?.counterId}</p>
			<p>
				Статистика цели станет недоступна в отчётах. Удаление затронет все сайты, использующие этот
				счётчик. Отменить действие здесь нельзя.
			</p>
		</div>
		<div class="flex flex-wrap justify-end gap-3">
			<button
				class="action"
				type="button"
				onclick={() => deleteDialog.close()}
				data-goal-ignore="Отмена удаления цели">Отмена</button
			>
			<button
				class="action error"
				type="button"
				onclick={confirmDelete}
				data-goal-ignore="Подтверждение удаления цели из Метрики">Удалить из Метрики</button
			>
		</div>
	</dialog>
	<header class="bg-gradient-to-b from-teal-50 to-slate-50">
		<div class="frame pt-5 sm:pt-8">
			<a
				href="/"
				class="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-800 hover:underline"
			>
				<svg
					class="size-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path d="M19 12H5m6-6-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
				На сайт
			</a>
			<h1 class="mt-2 text-3xl text-balance sm:text-4xl">Карта целей Яндекс Метрики</h1>
			<p class="mt-3 max-w-[68ch] text-sm leading-relaxed text-text-secondary sm:text-base">
				Выберите форму или сценарий и создайте цель в подключённом счётчике.
			</p>
		</div>
	</header>

	<div class="frame space-y-8 py-6 sm:py-8">
		<section class="counter panel grid gap-5 p-5 sm:p-7" aria-labelledby="counter-title">
			<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
				<div class="min-w-0">
					<h2 id="counter-title" class="text-xl">Счётчик сайта</h2>
					<p class="mt-1 text-sm wrap-anywhere text-text-secondary">
						{data.goalsSite.domain} · {data.goalsSite.template}
					</p>
				</div>
				<span class="status bg-surface-card">
					{#if !data.clientId}
						Метрика не подключена
					{:else if counterId}
						Счётчик № {counterId}
					{:else}
						Счётчик не выбран
					{/if}
				</span>
			</div>

			{#if data.clientId}
				<div class="flex flex-wrap gap-2">
					<button
						class="action"
						type="button"
						disabled={!!busy}
						data-goal-ignore="Настройка доступа владельца"
						onclick={() => {
							editing = !editing;
							token = '';
							clientId = data.clientId;
							integrationError = '';
						}}>{editing ? 'Отменить изменение' : 'Изменить подключение'}</button
					>
					<button
						class="action"
						type="button"
						disabled={!!busy}
						data-goal-ignore="Удаление доступа владельца"
						onclick={() => changeAccess('disconnect')}>Отключить доступ</button
					>
				</div>
			{/if}
			{#if !data.clientId || editing}
				<div class="grid gap-4 text-sm leading-relaxed lg:grid-cols-2">
					<div class="panel space-y-3 bg-surface-card p-4">
						<h3 class="text-lg">1. Получите Client ID</h3>
						<p>
							Войдите в <a
								class="font-semibold underline"
								href="https://oauth.yandex.ru/"
								target="_blank"
								rel="noopener noreferrer">Яндекс OAuth</a
							>
							под аккаунтом с правом редактирования счётчика
							<strong>{data.goalsSite.domain}</strong>.
						</p>
						<p>
							Откройте своё приложение или нажмите «Создать приложение» и выберите «Для доступа к
							API или отладки». Укажите название и почту, добавьте права <code>metrika:read</code> и
							<code>metrika:write</code>. Сохраните приложение.
						</p>
						<p>
							Скопируйте Client ID из карточки приложения. Client Secret для подключения не нужен.
						</p>
						<label class="block"
							><span class="field-label">Client ID</span><input
								class="field"
								bind:value={clientId}
								autocomplete="off"
								spellcheck="false"
								disabled={!!busy}
								placeholder="Идентификатор приложения Яндекса"
							/></label
						>
						{#if clientId.trim() && !validClient}<p role="alert">
								Проверьте Client ID. В нём 32 латинские буквы и цифры.
							</p>{/if}
					</div>
					<div class="panel space-y-3 bg-surface-card p-4">
						<h3 class="text-lg">2. Получите OAuth-токен</h3>
						{#if validClient}
							<a
								class="font-semibold underline"
								href={`https://oauth.yandex.ru/authorize?response_type=token&client_id=${clientId.trim()}`}
								target="_blank"
								rel="noopener noreferrer">Получить токен в Яндексе ↗</a
							>
						{:else}
							<p>После ввода Client ID здесь появится ссылка на получение токена.</p>
						{/if}
						<p>
							Откройте ссылку, подтвердите доступ к Метрике и скопируйте выданный токен. Вернитесь
							на эту страницу и вставьте его ниже.
						</p>
						<label class="block"
							><span class="field-label">OAuth-токен</span><input
								class="field ym-disable-keys"
								type="password"
								autocomplete="off"
								disabled={!validClient || !!busy}
								bind:value={token}
								placeholder="Вставьте токен из Яндекса"
							/></label
						>
						<button
							class="action action-primary"
							type="button"
							disabled={!validClient || !token.trim() || !!busy}
							data-goal-ignore="Проверка доступа владельца к Метрике"
							onclick={() => changeAccess('save')}
							>{busy === 'save' ? 'Проверяем доступ…' : 'Проверить и сохранить'}</button
						>
						<p>
							Токен хранится в зашифрованном виде для этого сайта. После сохранения страница
							обновится.
						</p>
					</div>
				</div>
				<p class="text-sm">
					<strong>3. Проверьте цели.</strong> Если счётчик уже выбран, статусы загрузятся автоматически.
					Иначе выберите счётчик и нажмите «Подключить счётчик».
				</p>
			{:else}
				<div class="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
					<div class="min-w-0 sm:max-w-lg sm:flex-1 sm:basis-64">
						<label for="metrika-counter" class="field-label">Доступные счётчики домена</label>
						<select
							id="metrika-counter"
							bind:value={selectedCounter}
							disabled={!!busy || !counters.length}
							class="field"
						>
							{#if !counters.some((counter) => counter.id === selectedCounter)}
								<option value="">Выберите счётчик</option>
							{/if}
							{#each counters as counter (counter.id)}
								<option value={counter.id}>{counter.name} · № {counter.id}</option>
							{/each}
						</select>
					</div>
					<button
						type="button"
						onclick={connectCounter}
						data-goal-ignore="Настройка счётчика владельцем сайта"
						disabled={!!busy || !selectedCounter || selectedCounter === counterId}
						class="action action-primary"
					>
						{busy === 'connect' ? 'Подключение…' : 'Подключить счётчик'}
					</button>
					<button
						type="button"
						onclick={refreshMetrika}
						data-goal-ignore="Проверка статусов владельцем сайта"
						disabled={!!busy}
						class="action"
					>
						{busy === 'refresh' ? 'Проверка…' : 'Обновить статусы'}
					</button>
				</div>
				{#if !busy && !counters.length && !integrationError}
					<p class="text-sm text-text-secondary">
						Счётчики с полным доступом для этого домена не найдены. Проверьте основной адрес или
						зеркала счётчика в Метрике.
					</p>
				{/if}
			{/if}
			{#if !creationFeedback}
				{@render integrationFeedback()}
			{/if}
		</section>

		<div class="workspace grid items-start gap-6 xl:gap-8">
			<aside class="filters panel min-w-0 p-5 sm:p-6" aria-labelledby="filters-title">
				<h2 id="filters-title" class="text-xl">Фильтры</h2>
				<div class="mt-5 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-1">
					<div class="min-w-0">
						<label for="goal-template" class="field-label">Шаблон сайта</label>
						<select
							id="goal-template"
							bind:value={selectedTemplate}
							disabled={!!busy}
							onchange={resetFilters}
							class="field"
						>
							{#each goalTemplates as template (template)}
								<option value={template}>
									{template}{template === data.goalsSite.template ? ' · текущий сайт' : ''}
								</option>
							{/each}
						</select>
					</div>
					<div class="min-w-0">
						<label for="goal-search" class="field-label">Поиск по карте</label>
						<input
							id="goal-search"
							type="search"
							bind:value={query}
							placeholder="Название или идентификатор"
							class="field"
						/>
					</div>
					<div class="min-w-0">
						<label for="goal-metrika-status" class="field-label">Статус в Метрике</label>
						<select id="goal-metrika-status" bind:value={metrikaFilter} class="field">
							<option value="all">Все статусы</option>
							{#if ownTemplate && data.clientId}
								<option value="mismatch">Расхождения по заявкам</option>
							{/if}
							{#each Object.entries(metrikaStatusLabels) as [value, label] (value)}
								<option {value}>{label}</option>
							{/each}
						</select>
					</div>
				</div>

				<fieldset class="mt-6 min-w-0 border-t border-slate-100">
					<legend class="field-label">Тип цели</legend>
					<div class="flex flex-wrap gap-1 lg:flex-col">
						{#each typeOptions as option (option.value)}
							<button
								type="button"
								class="filter-option"
								onclick={() => (typeFilter = option.value)}
								data-goal-ignore="Фильтр административной карты целей"
								aria-pressed={typeFilter === option.value}
							>
								{option.label}
							</button>
						{/each}
					</div>
				</fieldset>

				<details class="group/filter mt-4 border-t border-border-light pt-2 lg:hidden">
					<summary
						class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm"
					>
						<span class="shrink-0 font-medium">Страница</span>
						<span
							class="flex min-w-0 items-center gap-2 text-right wrap-anywhere text-text-secondary"
						>
							{selectedRouteLabel}
							{@render chevron('size-4 shrink-0 group-open/filter:rotate-180')}
						</span>
					</summary>
					<div class="route-options">
						{@render routeFilterList()}
					</div>
				</details>

				<fieldset class="mt-4 hidden min-w-0 border-t border-border-light pt-4 lg:block">
					<legend class="sr-only">Страница срабатывания</legend>
					<p class="field-label">Страница срабатывания</p>
					<div class="route-options">
						{@render routeFilterList()}
					</div>
				</fieldset>

				{#if activeFilterCount > 0}
					<button
						type="button"
						class="mt-2 min-h-11 text-sm font-medium underline underline-offset-4"
						onclick={resetFilters}
						data-goal-ignore="Сброс фильтров административной карты целей"
					>
						Сбросить фильтры ({activeFilterCount})
					</button>
				{/if}
			</aside>

			<section class="min-w-0" aria-labelledby="registry-title">
				<div class="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
					<div>
						<h2 id="registry-title" class="text-2xl">Цели {selectedTemplate}</h2>
						<p class="mt-1 text-sm text-text-secondary tabular-nums" role="status">
							Показано {filteredGoals.length} из {goalDefinitions.length}
						</p>
					</div>
				</div>
				{#if data.clientId && ownTemplate && capacity}
					<section
						class="panel mb-6 space-y-5 p-5 text-sm leading-relaxed sm:p-6"
						aria-labelledby="stats-title"
					>
						<div class="flex flex-wrap items-center justify-between gap-2">
							<h3 id="stats-title" class="text-xl">Статистика целей</h3>
							<button
								type="button"
								class="action"
								disabled={reportLoading || !queryKey || !!busy}
								onclick={() => loadReport(true)}
								data-goal-ignore="Обновление статистики Метрики"
							>
								{reportLoading ? 'Загрузка…' : 'Обновить статистику'}
							</button>
						</div>
						<div
							class="flex w-fit flex-wrap gap-1 rounded-xl bg-slate-50 p-1"
							role="group"
							aria-label="Период отчёта"
						>
							{#each periods as [value, label]}
								<button
									type="button"
									class="filter-option"
									aria-pressed={period === value}
									onclick={() => (period = value)}
									data-goal-ignore="Выбор периода статистики">{label}</button
								>
							{/each}
						</div>
						{#if period === 'custom'}
							<div class="grid gap-3 sm:grid-cols-2">
								<label class="min-w-0"
									>С<input class="field" type="date" bind:value={start} /></label
								>
								<label class="min-w-0">По<input class="field" type="date" bind:value={end} /></label
								>
							</div>
						{/if}
						<div role="status" class="space-y-2 text-text-secondary tabular-nums">
							{#if !reportIds}
								<p>
									{busy === 'create'
										? 'Статистика обновится после подключения.'
										: 'Статистика появится после подключения целей.'}
								</p>
							{:else if invalidDates}
								<p>
									{start && end
										? 'Дата начала позже даты окончания.'
										: 'Укажите начало и конец периода.'}
								</p>
							{:else if report}
								{@const range = report.range}
								<p>
									{interval(range.start, range.end)} · Сравнение с {interval(
										range.previousStart,
										range.previousEnd
									)}
								</p>
								<p>
									Получено {timestamp.format(report.updatedAt)} МСК · Кеш на 15 минут{report.sampled
										? ' · Яндекс использовал выборку данных'
										: ''}
								</p>
								{#if range.end === new Date(report.updatedAt + 10800000).toISOString().slice(0, 10)}
									<p>Сегодняшний день ещё не завершён.</p>
								{/if}
								<details class="pt-1">
									<summary class="cursor-pointer font-medium text-teal-800"
										>Как считаются показатели</summary
									>
									<p class="mt-2">
										Конверсия — доля визитов с достижением цели. Динамика — изменение числа
										достижений за равные периоды. Посетители считаются один раз за период для каждой
										цели.
									</p>
								</details>
							{:else if !reportError}
								<p>Получаем данные из Яндекс Метрики…</p>
							{/if}
						</div>
						{#if report?.comparisons === null}
							<p role="alert" class="error rounded-lg p-3">
								Не удалось загрузить заявки. Статистика Метрики доступна. Обновите статистику, чтобы
								повторить сверку.
							</p>
						{:else if comparisons.length}
							<div class="space-y-2 border-t border-border-light pt-3">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<strong
										>Проверено форм — {comparisons.length} · С расхождениями — {mismatchEvents.size}</strong
									>
									{#if mismatchEvents.size || metrikaFilter === 'mismatch'}
										<button
											type="button"
											class="action"
											data-goal-ignore="Фильтр расхождений по заявкам"
											onclick={() => {
												const show = metrikaFilter !== 'mismatch';
												resetFilters();
												if (show) metrikaFilter = 'mismatch';
											}}
										>
											{metrikaFilter === 'mismatch' ? 'Показать все цели' : 'Показать расхождения'}
										</button>
									{/if}
								</div>
								<details class="text-text-secondary">
									<summary class="cursor-pointer font-medium text-teal-800"
										>Почему числа могут отличаться</summary
									>
									<p class="mt-2">
										Форма попадает в список расхождений, если отличается итог или хотя бы один день.
										Заявки считаются по дате приёма, достижения — по дате визита. Числа могут
										отличаться из-за антибота, блокировки счётчика, отключения цели или задержки
										отчёта.
									</p>
								</details>
							</div>
						{/if}
						{#if incompleteDays}
							<p role="status" class="text-sm">
								Для части форм доступна только сверка итогов ({incompleteDays}). Обновите
								статистику, чтобы повторить проверку по дням.
							</p>
						{/if}
						{#if reportError}<p class="error rounded-lg p-3" role="alert">
								{reportError}
								{report ? 'Показаны данные последней успешной загрузки.' : ''}
							</p>{/if}
					</section>
					<div class="panel mb-6 space-y-5 p-5 text-sm leading-relaxed sm:p-6">
						<h3 class="text-xl">Подключение целей</h3>
						<div
							class="flex flex-wrap justify-between gap-2 font-semibold tabular-nums"
							role="status"
						>
							<span>Занято в Метрике {capacity.used} из {capacity.limit}</span>
							<span>Свободно {free} · Выбрано {chosen.length}</span>
						</div>
						<progress
							class="block h-2 w-full appearance-none overflow-hidden rounded-full bg-slate-100"
							aria-label="Занято мест в счётчике"
							max={capacity.limit}
							value={capacity.used}
						></progress>
						<p class="text-text-secondary">
							Не создано целей без конфликтов — {missingGoals.length}. Сначала создаются цели
							успешной отправки форм, затем составные цели. Отключение останавливает отправку с
							сайта. Цель остаётся в Метрике и занимает место.
						</p>
						{#if !free}
							<p class="error rounded-lg p-3" role="status">
								Лимит исчерпан. Освободите места в Метрике и обновите статусы.
							</p>
						{:else if chosen.length > free}
							<p class="error rounded-lg p-3" role="alert">
								Снимите лишние отметки. Превышение лимита — {chosen.length - free}.
							</p>
						{:else if missingGoals.length > free}
							<p>
								Для всех целей не хватает мест — {missingGoals.length - free}. Выберите нужные цели.
							</p>
						{/if}
						{#if chosen.length > visibleCount}
							<p>Скрыто фильтрами, но будет создано — {chosen.length - visibleCount}.</p>
						{/if}
						<div class="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
							<label class="flex min-h-11 items-center gap-2">
								<input
									type="checkbox"
									class="size-5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
									disabled={!canCreate || !visibleMissing.length || !free}
									checked={!!visibleCount && visibleCount === visibleMissing.length}
									indeterminate={!!visibleCount && visibleCount < visibleMissing.length}
									onchange={(event) => selectVisible(event.currentTarget.checked)}
									data-goal-ignore="Выбор целей по фильтру"
								/>
								Выбрать показанные ({visibleMissing.length})
							</label>
							{#if missingGoals.length > free && free}
								<button
									type="button"
									class="action"
									disabled={!canCreate}
									onclick={() =>
										(selected = creationQueue(missingGoals)
											.slice(0, free)
											.map((goal) => goal.eventName))}
									data-goal-ignore="Подбор целей по приоритету"
									>Выбрать по приоритету из всех ({free})</button
								>
							{/if}
							<button
								type="button"
								class="action"
								disabled={!!busy || !chosen.length}
								onclick={() => (selected = [])}
								data-goal-ignore="Сброс выбора целей">Снять выбор</button
							>
							<button
								type="button"
								class="action action-primary"
								disabled={!canCreate ||
									!(chosen.length || missingGoals.length) ||
									(chosen.length || missingGoals.length) > free}
								onclick={() => createGoals(chosen.length ? chosen : missingGoals)}
								data-goal-ignore="Создание выбранных целей владельцем сайта"
							>
								{chosen.length
									? `Подключить выбранные (${chosen.length})`
									: `Подключить все новые цели сайта (${missingGoals.length})`}
							</button>
							{#if busy === 'create'}
								<button
									type="button"
									onclick={() => (cancelled = true)}
									data-goal-ignore="Остановка создания целей владельцем сайта"
									disabled={cancelled}
									class="action"
								>
									{cancelled ? 'Остановка…' : 'Остановить после текущей цели'}
								</button>
							{/if}
						</div>
					</div>
				{/if}
				{#if data.clientId && !ownTemplate}
					<p class="counter panel mb-4 px-4 py-3 text-sm text-text-secondary">
						Для счётчика этого сайта доступны цели шаблона {data.goalsSite.template}.
					</p>
				{/if}
				{#if creationFeedback}
					<div class="mb-4 space-y-2">
						{@render integrationFeedback()}
					</div>
				{/if}
				<p class="sr-only" role="status">{copyFeedback?.message ?? ''}</p>

				{#if ownTemplate && capacity && legacyGoals.length}
					<details class="panel mb-4 bg-surface-card p-4">
						<summary class="cursor-pointer font-semibold"
							>Старые цели кнопок в Метрике ({legacyGoals.length})</summary
						>
						<p class="my-3 text-sm">
							Сайт больше не отправляет эти события. Каждая цель занимает место в счётчике.
						</p>
						<ul class="divide-y divide-border-light">
							{#each legacyGoals as target (target.id)}
								<li class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
									<span class="wrap-anywhere">{target.name} · № {target.id}</span>
									{@render deleteButton(target)}
								</li>
							{/each}
						</ul>
					</details>
				{/if}
				{#if filteredGoals.length === 0}
					<div class="panel bg-surface-card px-4 py-12 text-center">
						<h3 class="text-xl">
							{metrikaFilter === 'mismatch' &&
							comparisons.length &&
							!mismatchEvents.size &&
							!incompleteDays
								? 'У проверенных форм совпадают итоги и данные по дням'
								: 'Цели не найдены'}
						</h3>
						<p class="mt-2 text-sm text-text-secondary">
							Измените запрос или сбросьте фильтры, чтобы увидеть всю карту.
						</p>
						<button
							type="button"
							class="action mt-4"
							onclick={resetFilters}
							data-goal-ignore="Сброс фильтров административной карты целей"
						>
							Показать все цели
						</button>
					</div>
				{:else}
					<div class="space-y-6">
						{#if acceptedFormGoals.length > 0}
							{@render goalGroup(formAcceptedEvent, 'Отправка форм', acceptedFormGoals)}
						{/if}
						{#if compoundGoals.length > 0}
							{@render goalGroup('compound', 'Составные цели', compoundGoals)}
						{/if}
					</div>
				{/if}
			</section>
		</div>
	</div>
</main>

{#snippet integrationFeedback()}
	<p class={integrationMessage ? 'counter panel px-4 py-3 text-sm' : 'sr-only'} role="status">
		{integrationMessage}
	</p>
	{#if integrationError}
		<p class="error panel px-4 py-3 text-sm" role="alert">
			{integrationError}
		</p>
	{/if}
{/snippet}

{#snippet chevron(className: string)}
	<svg class={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
		<path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
	</svg>
{/snippet}

{#snippet goalGroup(type: GoalType, title: string, goals: GoalDefinition[])}
	<details class="goal-group group/goals" data-type={type} open={metrikaFilter === 'mismatch'}>
		<summary
			class="group-header flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-teal-100/60 px-5 py-4 text-teal-950 transition-colors hover:bg-teal-100 sm:px-6"
		>
			<h3 class="min-w-0 flex-1 text-xl">{title}</h3>
			<span class="status bg-surface-card tabular-nums">{goals.length}</span>
			{@render chevron('size-5 shrink-0 text-text-secondary group-open/goals:rotate-180')}
		</summary>
		<ul class="mt-4 grid gap-5 sm:gap-6">
			{#each goals as goal (goal.id)}
				<li class="panel relative min-w-0 transition-colors">
					{#if capacity && remoteStateFor(goal)?.state === 'missing'}
						<input
							type="checkbox"
							class="goal-select absolute top-5 left-4 size-5 cursor-pointer rounded border-slate-300 text-teal-700 focus:ring-teal-600 sm:top-7 sm:left-6"
							aria-label={`Выбрать цель «${goal.name}»`}
							disabled={!!busy || !free}
							checked={selected.includes(goal.eventName)}
							onchange={(event) => {
								selected = event.currentTarget.checked
									? [...selected, goal.eventName]
									: selected.filter((name) => name !== goal.eventName);
							}}
							data-goal-ignore="Выбор цели для создания"
						/>
					{/if}
					{@render goalRow(goal)}
				</li>
			{/each}
		</ul>
	</details>
{/snippet}

{#snippet deleteButton(target: DeleteTarget)}
	<button
		type="button"
		class="action error"
		disabled={!canCreate}
		aria-label={`Удалить из Метрики цель «${target.name}» № ${target.id}`}
		onclick={() => askDelete(target)}
		data-goal-ignore="Запрос подтверждения удаления цели">Удалить из Метрики</button
	>
{/snippet}

{#snippet goalRow(goal: GoalDefinition)}
	{@const remote = remoteStateFor(goal)}
	{@const metrikaStatus = remote?.state ?? 'unchecked'}
	<details class="group/row min-w-0" bind:open={expanded[goal.id]}>
		<summary
			class="goal-summary grid cursor-pointer list-none grid-cols-[1fr_auto] items-start gap-3 rounded-2xl p-4 hover:text-teal-800 sm:p-6"
		>
			<span class="min-w-0 wrap-anywhere">
				<strong class="block text-base leading-7 font-semibold sm:text-lg">{goal.name}</strong>
				<span class="mt-2 flex flex-wrap items-center gap-3">
					{#if goal.status === 'implemented'}
						<span class="goal-status status gap-2" data-state={metrikaStatus}>
							<span class="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true"></span>
							{metrikaStatusLabels[metrikaStatus]}
						</span>
					{:else}
						<span class="status">Черновик</span>
					{/if}
					{#if remote?.id}
						<span class="text-sm text-text-secondary tabular-nums">Цель № {remote.id}</span>
					{/if}
				</span>
			</span>
			{@render chevron(
				'mt-1 size-5 text-text-secondary transition-transform group-open/row:rotate-180'
			)}
			{#if copyFeedback?.goalId === goal.id && copyFeedback.failed}
				<span class="error col-span-full rounded-md px-3 py-2 text-sm">{copyFeedback.message}</span>
			{/if}
		</summary>

		<div
			class="goal-detail mx-4 mb-5 grid min-w-0 gap-x-6 gap-y-5 rounded-xl bg-slate-50 p-4 sm:mx-6 sm:p-5 xl:grid-cols-2"
		>
			<div class="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-3">
				<div class="min-w-0">
					<p class="field-label">Идентификатор события</p>
					<code class="block text-sm wrap-anywhere select-all">{goal.eventName}</code>
					<p class="mt-1 text-sm text-text-secondary">Приоритет · {priorityLabel(goal.priority)}</p>
				</div>
				<button
					type="button"
					class="action inline-flex items-center gap-2"
					aria-haspopup="dialog"
					aria-label={`Сценарий срабатывания цели «${goal.name}»`}
					onclick={() => (scenarioGoal = goal)}
					data-goal-ignore="Просмотр сценария цели владельцем сайта"
				>
					<svg
						width="18"
						height="18"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1" />
					</svg>
					Сценарий срабатывания
				</button>
			</div>
			{#if expanded[goal.id] && report && (remote?.state === 'created' || remote?.state === 'paused') && report.rows[remote.id]}
				{@const id = remote.id}
				{@const range = report.range}
				{#key counterId + ':' + id + ':' + range.start + ':' + range.end}
					<GoalBreakdownPanel
						start={range.start}
						end={range.end}
						total={report.rows[id].reaches}
						loadRequests={goal.type === formAcceptedEvent
							? (day, page, delivery, reason) =>
									metrikaRequest('requests', {
										template: selectedTemplate,
										counterId,
										eventName: goal.eventName,
										day,
										delivery,
										...(reason ? { reason } : {}),
										page: String(page)
									})
							: undefined}
						reachesByDate={report.rows[id].reachesByDate}
						requestsByDate={goal.type === formAcceptedEvent
							? (report.comparisons?.[goal.eventName]?.requestsByDate ?? null)
							: undefined}
						refresh={refreshDetails}
						load={(force, signal) => loadDetails(goal.eventName, id, range, force, signal)}
					/>
				{/key}
			{/if}
		</div>
	</details>
	{#if report && (remote?.state === 'created' || remote?.state === 'paused')}
		{@const stats = report.rows[remote.id]}
		{#if stats}
			<dl
				class="mx-4 mb-5 grid grid-cols-2 gap-5 rounded-xl bg-slate-50 p-4 text-sm tabular-nums sm:mx-6 sm:p-5 md:grid-cols-4"
			>
				<div>
					<dt class="text-text-secondary">Достижения</dt>
					<dd class="mt-1 text-xl font-semibold">{count.format(stats.reaches)}</dd>
				</div>
				<div>
					<dt class="text-text-secondary">Посетители</dt>
					<dd class="mt-1 text-xl font-semibold">{count.format(stats.users)}</dd>
				</div>
				<div>
					<dt class="text-text-secondary">Конверсия</dt>
					<dd class="mt-1 text-xl font-semibold">{percent.format(stats.conversion)} %</dd>
				</div>
				<div>
					<dt class="text-text-secondary">Динамика</dt>
					<dd class="mt-1 text-xl font-semibold">
						{stats.change === null ? 'Рост с нуля' : changeFormat.format(stats.change) + ' %'}
					</dd>
					<dd class="text-xs text-text-secondary">Было {count.format(stats.previous)}</dd>
				</div>
			</dl>
		{:else}
			<p class="px-4 pb-3 text-sm">Цель отсутствует в отчёте. Обновите статусы.</p>
		{/if}
	{/if}
	{#if goal.type === formAcceptedEvent && report?.comparisons?.[goal.eventName]}
		{@const comparison = report.comparisons[goal.eventName]}
		{@const difference = comparison.goalId === remote?.id ? comparison.difference : undefined}
		<div
			class="mx-4 mb-5 flex flex-wrap items-center justify-between gap-2 text-sm tabular-nums sm:mx-6"
		>
			<span>Заявки на сайте <strong>{count.format(comparison.requests)}</strong></span>
			{#if difference === undefined}
				<span class="text-text-secondary">Нет данных Метрики для сравнения</span>
			{:else if difference === 0 && comparison.mismatchDays}
				<strong class="error rounded-md px-2 py-1"
					>Итог совпадает · Дней с расхождениями — {comparison.mismatchDays}</strong
				>
			{:else if difference === 0}
				<span class="text-teal-800"
					>{comparison.mismatchDays === undefined
						? 'Итог совпадает · Нет сверки по дням'
						: 'Итог и данные по дням совпадают'}</span
				>
			{:else}
				<strong class="error rounded-md px-2 py-1"
					>В Метрике на {count.format(Math.abs(difference))}
					{difference > 0 ? 'больше' : 'меньше'}</strong
				>
			{/if}
		</div>
	{/if}
	<footer
		class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 px-4 py-3 text-sm sm:px-6"
	>
		<div class="flex flex-wrap items-center gap-1">
			{@render copyButton(goal, 'name')}
			{@render copyButton(goal, 'eventName')}
		</div>
		{#if remote && capacity}
			{#if remote.state === 'conflict'}
				<span>Конфликт условий. Проверьте цель в Метрике.</span>
			{:else}
				{#if !remote.id && !free}<span class="text-text-secondary">Нет свободных мест</span>{/if}
				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						class="action"
						aria-label={`${remote.state === 'created' ? 'Отключить' : 'Подключить'} цель «${goal.name}»`}
						disabled={!canCreate || (remote.state === 'missing' && !free)}
						onclick={() => (remote.state === 'missing' ? createGoals([goal]) : toggleGoal(goal))}
						data-goal-ignore="Управление одной целью владельцем сайта"
					>
						{busy === goal.eventName
							? 'Сохранение…'
							: remote.state === 'created'
								? 'Отключить'
								: 'Подключить'}
					</button>
					{#if remote.state !== 'missing'}
						{@render deleteButton({
							id: remote.id,
							name: remoteNames[goal.eventName] ?? goal.name,
							eventName: goal.eventName
						})}
					{/if}
				</div>
			{/if}
		{/if}
	</footer>
{/snippet}

{#snippet copyButton(goal: GoalDefinition, field: CopyField)}
	{@const copy = copyFields[field]}
	{@const copied =
		copyFeedback?.goalId === goal.id && copyFeedback.field === field && !copyFeedback.failed}
	<button
		type="button"
		class="copy-action action inline-flex items-center gap-2"
		data-copied={copied}
		title={copied ? copy.success : copy.action}
		aria-label={`${copy.action} · ${goal.name}`}
		onclick={() => copyGoalField(goal, field)}
		data-goal-ignore="Копирование данных в административной карте целей"
	>
		{#if copied}
			<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
				<path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		{:else}
			<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
				<rect x="8" y="8" width="13" height="13" rx="3" />
				<path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
			</svg>
		{/if}
		{copy.label}
	</button>
{/snippet}

{#snippet routeFilterList()}
	<button
		type="button"
		class="filter-option w-full"
		onclick={() => (routeFilter = 'all')}
		data-goal-ignore="Фильтр административной карты целей"
		aria-pressed={routeFilter === 'all'}
	>
		Любая страница
	</button>
	{#each routeOptions as route (pageKey(route))}
		{@const key = pageKey(route)}
		<button
			type="button"
			class="filter-option w-full wrap-anywhere"
			onclick={() => (routeFilter = key)}
			data-goal-ignore="Фильтр административной карты целей"
			aria-pressed={routeFilter === key}
		>
			{route.scope === 'sitewide' ? 'Весь сайт' : route.label}
			{#if route.scope === 'route'}
				<code class="block text-xs text-text-secondary">{route.path}</code>
			{/if}
		</button>
	{/each}
{/snippet}

<style>
	.goals {
		--color-text-primary: var(--color-slate-900);
		--color-text-secondary: var(--color-slate-600);
		--color-border-light: var(--color-slate-200);
		--color-surface-card: var(--color-white);
		font-family: Inter, system-ui, sans-serif;
	}

	.goals :global(:is(h1, h2, h3, h4)) {
		font-family: inherit;
		font-weight: 650;
		line-height: 1.3;
		letter-spacing: -0.02em;
	}

	.frame {
		width: min(100%, 90rem);
		margin-inline: auto;
		padding-inline: 1rem;
	}

	.panel {
		border: 1px solid var(--color-slate-200);
		border-radius: 1.125rem;
		background-color: var(--color-white);
		box-shadow: 0 3px 12px rgb(15 23 42 / 4%);
	}

	.panel:has(> .goal-select:checked) {
		border-color: var(--color-teal-500);
		box-shadow: 0 0 0 2px var(--color-teal-100);
	}

	progress::-webkit-progress-bar {
		background: transparent;
	}
	progress::-webkit-progress-value {
		background: var(--color-teal-600);
	}
	progress::-moz-progress-bar {
		background: var(--color-teal-600);
	}

	.counter {
		border-color: var(--color-teal-100);
	}

	.field-label {
		display: block;
		margin-bottom: 0.375rem;
		font-size: 0.875rem;
		font-weight: 600;
	}

	.field,
	.action {
		min-height: 2.75rem;
		border: 1px solid var(--color-slate-200);
		border-radius: 0.75rem;
		background-color: var(--color-surface-card);
		color: var(--color-text-primary);
		font-size: 0.875rem;
	}

	.field {
		width: 100%;
		padding: 0.5rem 0.75rem;
	}

	select.field {
		padding-right: 2rem;
	}

	.field::placeholder {
		color: var(--color-text-secondary);
	}

	.action {
		padding: 0.5rem 0.875rem;
		font-weight: 600;
	}

	.action-primary {
		border-color: var(--color-teal-700);
		background: var(--color-teal-700);
		color: var(--color-white);
	}

	.action:not(:disabled):hover {
		background: var(--color-teal-50);
	}

	.action-primary:not(:disabled):hover {
		background: var(--color-teal-800);
	}

	.field:disabled,
	.action:disabled {
		cursor: not-allowed;
		opacity: 0.55;
	}

	.filters summary::-webkit-details-marker,
	.group-header::-webkit-details-marker,
	.goal-summary::-webkit-details-marker,
	.location-summary::-webkit-details-marker {
		display: none;
	}

	.filter-option {
		min-height: 2.75rem;
		padding: 0.375rem 0.625rem;
		border: 1px solid transparent;
		border-radius: 0.75rem;
		text-align: left;
		font-size: 0.875rem;
	}

	.filter-option:hover {
		background: var(--color-slate-100);
	}

	.filter-option[aria-pressed='true'] {
		border-color: var(--color-teal-200);
		color: var(--color-teal-900);
		background: var(--color-teal-50);
		font-weight: 600;
	}

	.route-options {
		display: grid;
		max-height: 13rem;
		gap: 0.125rem;
		overflow-y: auto;
		padding: 0.1875rem;
	}

	.goals :is(a, button, input, select, summary):focus-visible {
		outline: 2px solid var(--color-text-primary);
		outline-offset: 2px;
	}

	.goal-group[data-type='compound'] > .group-header {
		background: var(--color-indigo-50);
		color: var(--color-indigo-950);
	}

	.goal-select + details > .goal-summary {
		padding-left: 3rem;
	}

	.status {
		display: inline-flex;
		align-items: center;
		border-radius: 1rem;
		padding: 0.3rem 0.75rem;
		background: var(--color-slate-100);
		color: var(--color-slate-700);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.group-header .status {
		background: var(--color-white);
	}

	.goal-status[data-state='missing'] {
		background: var(--color-amber-50);
		color: var(--color-amber-900);
	}

	.goal-status[data-state='created'],
	.copy-action[data-copied='true'] {
		background: var(--color-teal-50);
		color: var(--color-teal-800);
	}

	.copy-action {
		border-color: transparent;
		color: var(--color-slate-600);
		padding-inline: 0.5rem;
	}

	.error,
	.goal-status[data-state='conflict'] {
		border-color: transparent;
		background: var(--color-rose-50);
		color: var(--color-rose-800);
	}

	.action.error:not(:disabled):hover {
		background: var(--color-rose-100);
	}

	.goals svg {
		stroke-width: var(--ds-icon-stroke-bold);
	}

	@media (min-width: 40rem) {
		.frame {
			padding-inline: 2rem;
		}

		.goal-select + details > .goal-summary {
			padding-left: 3.5rem;
		}
	}

	@media (min-width: 64rem) {
		.workspace {
			grid-template-columns: minmax(15rem, 18rem) minmax(0, 1fr);
		}
	}

	@media (min-width: 64rem) and (min-height: 48rem) {
		.filters {
			position: sticky;
			top: 1rem;
			max-height: calc(100dvh - 2rem);
			overflow-y: auto;
		}
	}
</style>
