<script lang="ts">
	import { onMount } from 'svelte';
	import { crmRequest, labels, type Row } from './api';
	let {
		base,
		site,
		id = '',
		settings = false
	}: { base: string; site: string; id?: string; settings?: boolean } = $props();
	const path = $derived('growth/sites/' + site + '/lead');
	const resource = $derived(path + (settings ? '/config' : id ? '/' + id : ''));
	const states: Row = {
		unchecked: 'Не проверен',
		qualified: 'Квалифицирован',
		rejected: 'Отклонён'
	};
	const reasons: Row = {
		spam: 'Спам или бот',
		duplicate: 'Дубль',
		irrelevant: 'Нецелевой запрос',
		invalid: 'Неверный контакт',
		other: 'Другое'
	};
	const statuses: Row = {
		queued: 'В очереди',
		reviewed: 'Сверено вручную',
		sending: 'Отправляется',
		uploaded: 'Файл принят',
		delivered: 'Обработано. Привязка не подтверждена',
		uncertain: 'Нужна сверка',
		failed: 'Ошибка передачи',
		cancelled: 'Отменено',
		dry_run: 'Проверка без отправки'
	};
	let data = $state<Row>(),
		busy = $state(false),
		error = $state(''),
		notice = $state(''),
		code = $state(''),
		found = $state<Row>(),
		confirmed = $state(false),
		correction = $state(''),
		duplicate = $state(''),
		stages = $state<string[]>([]),
		filter = $state('unchecked'),
		token = $state('');
	let initial = $state(''),
		initialStages = $state<string[]>([]);
	const corrected = $derived(
		(initial !== 'unchecked' && initial !== data?.card?.state) ||
			initialStages.some((k) => !stages.includes(k)) ||
			(data?.card?.state === 'rejected' && initialStages.length > 0)
	);
	function describe(err: unknown) {
		const status = (err as Row)?.status;
		return status === 409
			? 'Данные изменились или есть конфликт привязок. Обновите карточку.'
			: status === 403
				? 'Недостаточно прав.'
				: status === 404
					? 'Запись не найдена или код истёк.'
					: status === 429
						? 'Слишком много попыток. Повторите позже.'
						: status === 422
							? 'Проверьте заполненные поля, время посещения и настройки целей.'
							: 'Не удалось выполнить действие. Повторите позже.';
	}
	async function run(action: () => Promise<void>) {
		if (busy) return;
		busy = true;
		error = '';
		notice = '';
		try {
			await action();
		} catch (e) {
			error = describe(e);
		} finally {
			busy = false;
		}
	}
	async function load(page = 1) {
		const result = await crmRequest(
			base,
			resource + (!id && !settings ? '?filter=' + filter + '&page=' + page : '')
		);
		if (id) {
			initial = result.card.state;
			stages = result.events
				.filter(
					(e: Row) =>
						e.active &&
						!['lead_qualified', 'paid', 'signed'].includes(e.milestone) &&
						result.labels[e.milestone]
				)
				.map((e: Row) => e.milestone);
			initialStages = [...stages];
			code = '';
			found = undefined;
			confirmed = false;
			correction = '';
			duplicate = '';
		}
		if (settings) {
			for (const key of ['start', 'end']) if (result[key]) result[key] = result[key].slice(0, 16);
		}
		data = result;
	}
	onMount(() => {
		if (id || settings) void run(() => load());
	});
	function save() {
		void run(async () => {
			if (!data) return;
			const c = data.card;
			const payload = settings
				? { ...data, oauth_token: token || undefined }
				: {
						version: c.version,
						state: c.state,
						comment: c.comment,
						reason: c.state === 'rejected' ? c.reason : null,
						duplicate:
							c.state === 'rejected' && c.reason === 'duplicate' ? duplicate || null : null,
						correction,
						stages: c.state === 'rejected' ? [] : stages,
						...(confirmed && found ? { visit_id: found.id, code } : {})
					};
			await crmRequest(base, resource, payload);
			token = '';
			await load();
			notice = 'Изменения сохранены.';
		});
	}
	function link(key: string) {
		return base + '/incoming/' + key + '?site=' + site;
	}
	function date(time: string) {
		return new Intl.DateTimeFormat('ru-RU', {
			dateStyle: 'short',
			timeStyle: 'medium',
			timeZone: data?.timezone || 'Europe/Moscow'
		}).format(new Date(time.replace(' ', 'T') + (/Z|[+-]\d\d:\d\d$/.test(time) ? '' : 'Z')));
	}
</script>

<section class="crm-panel lead">
	{#if settings}<h2>LeadID · квалификация и цели</h2>
	{:else if id}<h2>Квалификация и цели</h2>
	{:else}
		<div class="line">
			<strong>Квалификация</strong>
			{#each Object.entries( { unchecked: 'Не проверены', missing: 'Нет привязки', errors: 'Ошибка передачи' } ) as [key, title]}
				<button
					type="button"
					disabled={busy}
					aria-pressed={!!data && filter === key}
					data-goal-ignore="Фильтр входящих CRM"
					onclick={() => {
						filter = key;
						void run(() => load());
					}}>{title}</button
				>
			{/each}
			{#if data}<button data-goal-ignore="Закрыть выборку CRM" onclick={() => (data = undefined)}
					>Свернуть</button
				>{/if}
		</div>
	{/if}
	{#if error}<p role="alert">{error}</p>{/if}
	{#if notice}<p role="status">{notice}</p>{/if}
	{#if busy}<p>Загрузка…</p>{/if}
	{#if data}
		{#if settings}
			<p>Сайт · {data.domain}. Домен определяется лицензией.</p>
			<form
				onsubmit={(e) => {
					e.preventDefault();
					save();
				}}
			>
				<fieldset disabled={busy}>
					<div class="grid">
						<label
							>Режим<select bind:value={data.mode}
								><option value="off">Выключено</option><option value="dry_run"
									>Проверка без отправки</option
								><option value="live">Рабочий режим</option></select
							></label
						>
						<label>Часовой пояс<input required bind:value={data.timezone} /></label>
						<label
							>Номер счётчика<input
								required
								inputmode="numeric"
								pattern="[1-9][0-9]*"
								maxlength="20"
								bind:value={data.counter_id}
							/></label
						>
						<label
							>Токен доступа Метрики<input
								type="password"
								autocomplete="new-password"
								bind:value={token}
								placeholder={data.has_token
									? 'Сохранён. Оставьте пустым для сохранения'
									: 'Введите для рабочего режима'}
							/></label
						>
					</div>
					<label
						>Критерии квалификации<textarea required bind:value={data.criteria}></textarea></label
					>
					<label class="line"
						><input type="checkbox" bind:checked={data.managers} /> Разрешить квалификацию менеджерам
						сайта</label
					>
					<label class="line"
						><input type="checkbox" bind:checked={data.show_code} /> Показывать код посетителя рядом с
						телефоном</label
					>
					<label
						>Оформление кода<select bind:value={data.code_style}
							><option value="plain">Обычный текст</option><option value="badge"
								>Выделить рамкой</option
							></select
						></label
					>
					<details>
						<summary>Специальное предложение</summary>
						<label>Условия акции<textarea bind:value={data.offer}></textarea></label>
						<div class="grid">
							<label
								>Начало<input
									type="datetime-local"
									required={!!data.offer}
									bind:value={data.start}
								/></label
							><label
								>Окончание<input
									type="datetime-local"
									required={!!data.offer}
									bind:value={data.end}
								/></label
							>
						</div>
					</details>
					<h3>Этапы и цели</h3>
					<p>
						Договор и оплата подтверждаются в сделке. Для передачи укажите точный идентификатор цели
						в Метрике.
					</p>
					{#each Object.entries(data.labels) as [key, name]}
						<div class="stage">
							<label class="line"
								><input
									type="checkbox"
									disabled={key === 'lead_qualified'}
									checked={!!data.goals[key]}
									onchange={(e) => {
										if (e.currentTarget.checked) data!.goals[key] = { export: false, target: '' };
										else delete data!.goals[key];
									}}
								/>{name}</label
							>
							{#if data.goals[key]}
								<input
									aria-label={'Цель «' + name + '»'}
									placeholder="Идентификатор цели"
									required={data.goals[key].export}
									bind:value={data.goals[key].target}
								/>
								<label class="line"
									><input type="checkbox" bind:checked={data.goals[key].export} /> Передавать</label
								>
							{/if}
						</div>
					{/each}
					<button class="primary" data-goal-ignore="Настройки CRM"
						>Сохранить настройки LeadID</button
					>
					<a href={base + '/insights?site=' + site}>Журнал передачи</a>
				</fieldset>
			</form>
		{:else if id}
			{#if data.card.root_id !== id}
				<a href={link(data.card.root_id)}>Открыть основное обращение</a>
			{:else}
				<p>{data.criteria}</p>
				<form
					onsubmit={(e) => {
						e.preventDefault();
						save();
					}}
				>
					<fieldset disabled={busy}>
						<div class="line">
							<strong>{labels[data.channel] || 'Обращение'}</strong> · {data.linked
								? 'Визит найден'
								: 'Нет привязки'}
							{data.entry || ''}
						</div>
						{#if !data.card.visit_id}
							<div class="line">
								<label
									>Код с сайта<input
										inputmode="numeric"
										maxlength="7"
										placeholder="048 729"
										bind:value={code}
										oninput={() => {
											found = undefined;
											confirmed = false;
										}}
									/></label
								>
								<button
									type="button"
									data-goal-ignore="Поиск посещения CRM"
									disabled={code.replaceAll(' ', '').length !== 6}
									onclick={() =>
										run(async () => {
											found = await crmRequest(base, path + '/lookup', { code });
										})}>Найти</button
								>
							</div>
							{#if found}<label class="line"
									><input type="checkbox" bind:checked={confirmed} />Подтверждаю связь · {found.channel}
									· {found.entry} · {date(found.time)}</label
								>{/if}
						{/if}
						<div class="grid">
							<label
								>Квалификация<select bind:value={data.card.state}
									>{#each Object.entries(states) as [key, title]}<option value={key}>{title}</option
										>{/each}</select
								></label
							>
							{#if data.card.state === 'rejected'}
								<label
									>Причина отклонения<select required bind:value={data.card.reason}
										><option value="">Выберите причину</option
										>{#each Object.entries(reasons) as [key, title]}<option value={key}
												>{title}</option
											>{/each}</select
									></label
								>
								{#if data.card.reason === 'duplicate'}<label
										>Номер основного обращения из адреса карточки<input
											bind:value={duplicate}
										/></label
									>{/if}
							{/if}
						</div>
						{#if data.card.state !== 'rejected'}
							<div class="grid">
								{#each Object.entries(data.labels) as [key, name]}
									{#if !['lead_qualified', 'paid', 'signed'].includes(key)}<label class="line"
											><input type="checkbox" bind:group={stages} value={key} />{name}</label
										>{/if}
								{/each}
							</div>
						{/if}
						<label>Комментарий<textarea bind:value={data.card.comment}></textarea></label>
						{#if corrected}<label
								>Причина исправления<input required bind:value={correction} /></label
							>
							<p>
								Исправление не удаляет переданную цель из Метрики и не возвращает деньги. Проверьте
								журнал.
							</p>{/if}
						<div class="line">
							<button class="primary" data-goal-ignore="Квалификация в CRM"
								>Сохранить квалификацию</button
							><button
								type="button"
								data-goal-ignore="Обновление карточки CRM"
								onclick={() => run(() => load())}>Обновить</button
							>
						</div>
					</fieldset>
				</form>
			{/if}
			{#each data.events as event}
				<p>
					<strong>{data.labels[event.milestone] || 'Отключённый этап'}</strong> · {date(
						event.occurred_at
					)} · {statuses[event.status] ||
						(!event.active
							? 'Отменено'
							: event.mode === 'duplicate'
								? 'Цель связанного обращения требует сверки'
								: event.mode === 'off'
									? 'Только в CRM'
									: 'Нет привязки')}
				</p>
			{/each}
			<details>
				<summary>История изменений</summary>
				{#each data.history as item}<p>
						{date(item.time)} · {item.actor_name} · {states[item.before]} → {states[item.after]}
						{reasons[item.reason] || ''}
						{item.correction || ''}
						{item.comment || ''}
					</p>{:else}<p>Изменений пока нет.</p>{/each}
			</details>
		{:else}
			<details>
				<summary>Сводка по каналам за всё время</summary>
				{#each data.channels as c}
					<p>
						<strong>{labels[c.channel] || 'Другой'}</strong> · Всего {c.total} · Квалифицировано {c.qualified}
						· Отклонено {c.rejected} · Нет привязки {c.missing}
						{#if c.channel === 'call'}
							· С кодом {c.linked} · Без кода {c.total - c.linked}{/if}
						{#each data.reasons as reason}{#if reason.channel === c.channel}
								· {reasons[reason.reason]} {reason.total}{/if}{/each}
						{#each data.deliveries as d}{#if d.channel === c.channel}
								· {statuses[d.status]} {d.total}{/if}{/each}
					</p>
				{/each}
			</details>
			<p>Найдено обращений · {data.items.total}</p>
			{#each data.items.data as item}<a href={link(item.id)}
					>{item.name || 'Без имени'} · {labels[item.channel]} · {date(item.created_at)}</a
				>{/each}
			<div class="line">
				{#if data.items.current_page > 1}<button
						data-goal-ignore="Страницы CRM"
						onclick={() => run(() => load(data!.items.current_page - 1))}>Назад</button
					>{/if}
				{#if data.items.current_page < data.items.last_page}<button
						data-goal-ignore="Страницы CRM"
						onclick={() => run(() => load(data!.items.current_page + 1))}>Далее</button
					>{/if}
			</div>
		{/if}
	{/if}
</section>

<style>
	.lead,
	.lead :global(*) {
		box-sizing: border-box;
	}
	.lead {
		grid-template-columns: minmax(0, 1fr);
	}
	.lead,
	fieldset,
	label {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: 0.8rem;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
	}
	.stage {
		display: grid;
		grid-template-columns: 2fr 2fr 1fr;
		gap: 0.65rem;
		align-items: center;
	}
	input:not([type='checkbox']),
	textarea,
	select {
		width: 100%;
		min-width: 0;
		padding: 0.65rem;
		border: 1px solid currentColor;
		border-radius: 0.5rem;
		background: transparent;
		color: inherit;
	}
	input[type='checkbox'] {
		width: 1rem;
		height: 1rem;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
	}
	button[aria-pressed='true'] {
		outline: 2px solid currentColor;
	}
	@media (max-width: 720px) {
		.stage {
			grid-template-columns: 1fr;
		}
	}
</style>
