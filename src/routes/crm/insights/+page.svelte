<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import InsightsShell from '$lib/growth/InsightsShell.svelte';
	import { crmRequest, money, dateTime } from '$lib/crm/api';
	let { data } = $props();
	const sectionRoute = $derived(
		data.base === '/admin/crm' ? '/admin/crm/[...section]' : '/crm/[...section]'
	);
	class DeliveryForm {
		readonly site: string;
		constructor(site: string) {
			this.site = site;
		}
		busy = $state(false);
		message = $state('');
		failure = $state('');
		token = $state('');
		notes = $state<Record<string, string>>({});
		uploads = $state<Record<string, string>>({});
		retryConfirmed = $state<Record<string, boolean>>({});
	}
	const activeSite = $derived(data.siteId);
	const current = $derived(new DeliveryForm(activeSite));
	async function reconcile(id: string) {
		const state = current;
		state.busy = true;
		state.failure = '';
		state.message = '';
		try {
			await crmRequest(data.base, 'growth/sites/' + state.site + '/lead/reconcile/' + id, {
				note: state.notes[id],
				upload_id: state.uploads[id] || null
			});
			await invalidateAll();
			state.message = 'Результат сверки сохранён.';
		} catch {
			state.failure = 'Не удалось сохранить сверку. Проверьте номер загрузки и обновите журнал.';
		} finally {
			state.busy = false;
		}
	}
	const sourceNames: Record<string, string> = {
		unknown: 'Источник не указан',
		manual: 'Сделки без заявки',
		call: 'Звонок',
		visit: 'Личное обращение',
		email: 'Email',
		referral: 'Рекомендация',
		other: 'Другой'
	};
	const deliveryNames: Record<string, string> = {
		queued: 'В очереди',
		reviewed: 'Сверено вручную',
		sending: 'Загружается',
		uploaded: 'Обрабатывается Метрикой',
		delivered: 'Обработана. Привязка не подтверждена',
		dry_run: 'Проверка без отправки',
		cancelled: 'Отменено',
		failed: 'Требует исправления',
		uncertain: 'Результат загрузки неизвестен'
	};
	function deliveryError(code: string) {
		if (code === 'crm_correction') return 'Событие исправлено. Сверьте результат со счётчиком.';
		if (code === 'stale_event') return 'Условия передачи изменились или срок привязки истёк.';
		if (code === 'metrika_http_400') return 'Проверьте параметры цели и формат данных.';
		if (code === 'attempt_limit') return 'Достигнут предел попыток. Проверьте загрузку.';
		if (code === 'metrika_http_401' || code === 'metrika_http_403')
			return 'Проверьте токен и право изменения счётчика.';
		if (code === 'metrika_http_429')
			return 'Метрика ограничила частоту запросов; повтор запланирован.';
		if (code === 'identifier_not_matched') return 'Метрика не сопоставила идентификатор с визитом.';
		if (code === 'upload_outcome_unknown' || code === 'invalid_provider_response')
			return 'Проверьте загрузки счётчика перед повтором.';
		if (code === 'delivery_configuration_error') return 'Проверьте настройки подключения Метрики.';
		return 'Передача временно недоступна. Проверьте счётчик и настройки.';
	}
	async function save(event: SubmitEvent) {
		event.preventDefault();
		const state = current;
		state.busy = true;
		state.failure = '';
		state.message = '';
		const form = new FormData(event.currentTarget as HTMLFormElement);
		try {
			await crmRequest(data.base, `growth/sites/${state.site}/metrika`, {
				counter_id: form.get('counter_id'),
				oauth_token: state.token || null,
				signed_goal: form.get('signed_goal') || null,
				paid_goal: form.get('paid_goal') || null,
				enabled: form.get('enabled') === 'on',
				version: data.metrika?.settings?.version
			});
			state.token = '';
			await invalidateAll();
			state.message = 'Настройки Метрики сохранены.';
		} catch (error) {
			state.failure = 'Не удалось сохранить настройки. Проверьте доступ и состояние очереди.';
		} finally {
			state.busy = false;
		}
	}
	async function retry(id: string) {
		const state = current;
		state.busy = true;
		state.failure = '';
		state.message = '';
		try {
			await crmRequest(data.base, `growth/sites/${state.site}/metrika/${id}/retry`, {
				confirm_possible_duplicate: !!state.retryConfirmed[id]
			});
			await invalidateAll();
			state.message = 'Проверка конверсии запланирована.';
		} catch (error) {
			state.failure = 'Не удалось повторить операцию. Проверьте счётчик и статус загрузки.';
		} finally {
			state.busy = false;
		}
	}
</script>

<svelte:head><title>Результаты сайта — CRM LEGET</title></svelte:head>
<InsightsShell site={data.siteId}>
	<header class="crm-header crm-report-header">
		<div class="crm-header-title">
			<h1>Что приносит сайт</h1>
			<p class="muted">
				Заявки за выбранный период и их текущий результат. Сделка учитывается по первой связанной
				заявке; платежи включают возвраты.
			</p>
		</div>
	</header>
	<form class="date-filter" method="GET">
		<input type="hidden" name="site" value={data.siteId} />
		<label>Заявки с <input type="date" name="from" value={data.report?.from} required /></label>
		<label>По <input type="date" name="to" value={data.report?.to} required /></label>
		<button class="primary" type="submit" data-goal-ignore="crm-report-filter"
			>Показать результат</button
		>
	</form>
	{#if data.report}
		<div class="table-wrap crm-report-table">
			<table>
				<caption>Путь обращения к заказу</caption><thead
					><tr
						><th>Заявки</th><th>Сделки</th><th>Подписанные договоры</th><th>Оплаченные заказы</th
						><th>Получено за вычетом возвратов</th></tr
					></thead
				><tbody
					><tr
						><td data-label="Заявки"><span class="cell">{data.report.totals.requests}</span></td><td
							data-label="Сделки"><span class="cell">{data.report.totals.deals}</span></td
						><td data-label="Договоры"><span class="cell">{data.report.totals.signed}</span></td><td
							data-label="Оплаченные заказы"
							><span class="cell">{data.report.totals.paid_orders}</span></td
						><td data-label="Чистые поступления"
							><span class="cell">{money(data.report.totals.net_paid)}</span></td
						></tr
					></tbody
				>
			</table>
		</div>
		<h2>Источники и кампании</h2>
		{#if data.report.sources.length}
			<div class="table-wrap crm-report-table">
				<table>
					<thead
						><tr
							><th>Источник</th><th>Кампания / канал</th><th>Заявки</th><th>Сделки</th><th
								>Договоры</th
							><th>Оплачено</th><th>Возвраты</th><th>Чистые поступления</th></tr
						></thead
					><tbody
						>{#each data.report.sources as source (JSON.stringify( [source.source, source.campaign, source.medium] ))}<tr
								><td data-label="Источник"
									><span class="cell">{sourceNames[source.source] || source.source}</span></td
								><td data-label="Кампания / канал"
									><span class="cell">{source.campaign || source.medium || '—'}</span></td
								><td data-label="Заявки"><span class="cell">{source.requests}</span></td><td
									data-label="Сделки"
									><span class="cell"
										>{source.deals}{#if source.conversion !== null}<small>
												· {source.conversion}%</small
											>{/if}</span
									></td
								><td data-label="Договоры"><span class="cell">{source.signed}</span></td><td
									data-label="Оплачено"><span class="cell">{money(source.payments)}</span></td
								><td data-label="Возвраты"><span class="cell">{money(source.refunds)}</span></td><td
									data-label="Чистые поступления"
									><span class="cell">{money(source.net_paid)}</span></td
								></tr
							>{/each}</tbody
					>
				</table>
			</div>
		{:else}<p>
				За этот период заявок и сделок нет. Выберите другой период или откройте <a
					href="{resolve(sectionRoute, { section: 'incoming' })}?site={data.siteId}">входящие</a
				>.
			</p>{/if}
		<p class="muted">
			Стоимость рекламы и окупаемость появятся после подключения данных о расходах. Заявка сама по
			себе ещё не подтверждает продажу. Обновлено {dateTime(data.report.generated_at)}.
		</p>
	{/if}
	{#if data.metrika}
		<section class="metrika crm-panel">
			<h2>Подтверждённые конверсии в Метрике</h2>
			<a href="{resolve(sectionRoute, { section: 'settings' })}?site={data.siteId}"
				>Настройки LeadID</a
			>
			{#if !data.metrika.settings?.lead_config}
				<p>
					Создайте в своём счётчике цели JavaScript с условием «совпадает». Передача начнётся для
					новых подтверждённых договоров и оплат после включения. Нужен ClientID или yclid исходной
					заявки.
				</p>
				<form onsubmit={save} class="settings">
					<label
						>Номер счётчика <input
							name="counter_id"
							inputmode="numeric"
							pattern={'[1-9][0-9]{0,19}'}
							value={data.metrika.settings?.counter_id || ''}
							required
						/></label
					>
					<label
						>OAuth-токен <input
							type="password"
							autocomplete="new-password"
							bind:value={current.token}
							placeholder={data.metrika.settings?.has_token
								? 'Сохранён; оставьте пустым для сохранения'
								: 'Введите токен с доступом к счётчику'}
						/></label
					>
					<label
						>Цель подписанного договора <input
							name="signed_goal"
							value={data.metrika.settings?.signed_goal || ''}
							placeholder="crm_signed"
						/></label
					>
					<label
						>Цель полной оплаты <input
							name="paid_goal"
							value={data.metrika.settings?.paid_goal || ''}
							placeholder="crm_paid"
						/></label
					>
					<label class="check"
						><input type="checkbox" name="enabled" checked={!!data.metrika.settings?.enabled} /> Включить
						передачу подтверждённых конверсий</label
					>
					<button class="primary" disabled={current.busy} data-goal-ignore="crm-metrika-settings"
						>{current.busy ? 'Сохранение…' : 'Сохранить настройки'}</button
					>
				</form>
			{/if}
			{#if current.message}<p role="status">{current.message}</p>{/if}{#if current.failure}<p
					role="alert"
				>
					{current.failure}
				</p>{/if}
			<h3>Очередь передачи</h3>
			{#if data.metrika.deliveries.length}<div class="table-wrap crm-report-table">
					<table>
						<thead
							><tr
								><th>Карточка</th><th>Событие</th><th>Состояние</th><th>Запросы к API</th><th
									>Действие</th
								></tr
							></thead
						><tbody
							>{#each data.metrika.deliveries as delivery (delivery.id)}<tr
									><td data-label="Карточка"
										><span class="cell"
											>{#if delivery.deal_id}<a
													href="{resolve(sectionRoute, {
														section: 'deals/' + delivery.deal_id
													})}?site={data.siteId}">Открыть сделку</a
												>{:else if delivery.request_id}<a
													href="{resolve(sectionRoute, {
														section: 'incoming/' + delivery.request_id
													})}?site={data.siteId}">Открыть обращение</a
												>{:else}Обращение{/if}<small>{dateTime(delivery.created_at)}</small></span
										></td
									><td data-label="Событие"
										><span class="cell"
											>{data.metrika.labels?.[delivery.milestone] || 'Цель CRM'}<small
												>{delivery.goal} · LEGET{delivery.id}</small
											></span
										></td
									><td data-label="Состояние"
										><span class="cell"
											>{deliveryNames[delivery.status] || delivery.status}{#if delivery.error}<small
													>{deliveryError(delivery.error)}</small
												>{/if}</span
										></td
									><td data-label="Запросы к API"><span class="cell">{delivery.attempts}</span></td
									><td data-label="Действие"
										><span class="cell"
											>{#if delivery.status === 'uncertain'}
												<label>Итог сверки<input bind:value={current.notes[delivery.id]} /></label>
												{#if delivery.error !== 'crm_correction'}<label
														>Номер найденной загрузки<input
															inputmode="numeric"
															bind:value={current.uploads[delivery.id]}
														/></label
													>{/if}
												<button
													disabled={current.busy || !current.notes[delivery.id]?.trim()}
													onclick={() => reconcile(delivery.id)}
													data-goal-ignore="Сверка передачи CRM"
													>{current.uploads[delivery.id]
														? 'Проверить найденную загрузку'
														: 'Закрыть без отправки'}</button
												>
											{/if}{#if delivery.error === 'crm_correction'}Сверьте исправление в Метрике{:else}{#if delivery.status === 'uncertain'}<label
														class="check"
														><input
															type="checkbox"
															bind:checked={current.retryConfirmed[delivery.id]}
														/> Проверил загрузки Метрики и принимаю риск повтора</label
													>{/if}{#if ['failed', 'uncertain'].includes(delivery.status)}<button
														disabled={current.busy ||
															(delivery.status === 'uncertain' &&
																!current.retryConfirmed[delivery.id])}
														onclick={() => retry(delivery.id)}
														data-goal-ignore="crm-metrika-retry"
														>{delivery.upload_id
															? 'Проверить обработку'
															: 'Повторить передачу'}</button
													>{:else}—{/if}{/if}</span
										></td
									></tr
								>{/each}</tbody
						>
					</table>
				</div>{:else}<p>
					Конверсий в очереди пока нет. Для передачи нужны подтверждённое событие, включённая цель и
					привязка к посещению.
				</p>{/if}
		</section>
	{/if}
</InsightsShell>

<style>
	.date-filter {
		display: flex;
		align-items: end;
		gap: 16px;
		flex-wrap: wrap;
		margin: 0 0 20px;
		background: var(--crm-paper);
		border: 1px solid var(--crm-line);
		border-radius: var(--crm-radius);
		padding: 14px;
	}
	label {
		display: grid;
		gap: 6px;
	}
	.table-wrap {
		overflow-x: auto;
		margin: 24px 0 32px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		text-align: left;
	}
	caption {
		text-align: left;
		font-weight: 600;
		padding-bottom: 12px;
	}
	th,
	td {
		padding: 14px 12px;
		border-bottom: 1px solid var(--crm-line);
		vertical-align: top;
	}
	th {
		font-weight: 500;
		color: var(--crm-muted);
	}
	td {
		font-variant-numeric: tabular-nums;
	}
	td small {
		display: block;
		margin-top: 5px;
	}
	.metrika {
		margin-top: 28px;
	}
	.settings {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 20px;
		max-width: 900px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.check input {
		min-height: 20px;
		accent-color: var(--crm-accent);
	}
	@media (max-width: 720px) {
		.settings {
			grid-template-columns: 1fr;
		}
		.table-wrap {
			overflow: visible;
		}
		table,
		tbody,
		tr,
		td,
		caption {
			display: block;
		}
		thead {
			position: absolute;
			width: 1px;
			height: 1px;
			padding: 0;
			overflow: hidden;
			clip-path: inset(50%);
		}
		tbody {
			display: grid;
			gap: 24px;
		}
		tr {
			border-top: 1px solid var(--crm-line);
		}
		td {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			gap: 16px;
			padding: 12px 0;
		}
		td::before {
			content: attr(data-label);
			color: var(--crm-muted);
		}
		td .cell {
			min-width: 0;
			overflow-wrap: anywhere;
		}
		td[data-label='Действие'] {
			grid-template-columns: 1fr;
		}
	}
</style>
