<script lang="ts">
	import { verifyForm } from '$lib/antibot/human-check';
	import { notifyError } from '$lib/utils/notify-error';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 1.27.3.1 — см. docs/architecture/component-articles-map.md
	import { getContext, onMount } from 'svelte';
	import {
		PAGE_COMPONENT_DATA_CONTEXT,
		type PageComponentDataLookup
	} from '$lib/utils/page-component-data';
	import { richTextToPlainText } from '$lib/utils/rich-text';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import SingleVersionSettings from '$lib/components/SingleVersionSettings.svelte';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { createFormSender } from '$lib/utils/form-submission';
	const sendForm = createFormSender('promo1-vacancy');
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { cleanPhone } from '$lib/utils/phone';
	import { onApplyRequest, VACANCY_FORM_ID } from './apply';
	import { revealOnScroll } from './theme';
	import './theme.css';
	import '../../theme.css';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	const isLight = $derived(isLightBlock(data, 'light'));

	/** Акцент страницы — тот же индиго, что в списке позиций. */
	const accent = $derived(isLight ? 'text-cat-4-600' : 'text-cat-4-300');
	const diamond = $derived(isLight ? 'border-cat-4-500/70' : 'border-cat-4-400/70');

	// При наличии списка на странице используем только опубликованные вакансии.
	// Getter из PageRenderer изолирован между SSR-запросами и обновляется при правке.
	const lookup = getContext<PageComponentDataLookup | undefined>(PAGE_COMPONENT_DATA_CONTEXT);
	const vacancyList = $derived(lookup?.('VacancyList') ?? null);
	const positions = $derived.by(() => {
		if (vacancyList) {
			if (vacancyList.vacancyListVersion === 'disabled') return [];
			const rows = Array.isArray(vacancyList.vacancies) ? vacancyList.vacancies : [];
			return rows
				.filter((row) => !row.hidden)
				.map((row) => richTextToPlainText(String(row.title ?? '')))
				.filter(Boolean);
		}
		// Самостоятельная форма сохраняет собственный список позиций.
		return Array.isArray(data?.positions) ? (data.positions as string[]) : [];
	});

	let name = $state('');
	let phone = $state('');
	let position = $state('');
	let about = $state('');
	let sending = $state(false);
	let sent = $state(false);
	let errorMessage = $state('');

	/** Позиция, выбранная по «Откликнуться» и отсутствующая в описи. */
	const options = $derived(
		!vacancyList && position && !positions.includes(position) ? [...positions, position] : positions
	);

	$effect(() => {
		if (vacancyList && position && !positions.includes(position)) position = '';
	});

	onMount(() =>
		onApplyRequest((title) => {
			const plainTitle = richTextToPlainText(title);
			if (vacancyList && !positions.includes(plainTitle)) return;
			position = plainTitle;
			sent = false;
		})
	);

	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'VacancyForm', updated);
		data = updated;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (sending) return;

		sending = true;
		errorMessage = '';

		try {
			await sendForm(
				{
					service_type: 'vacancy',
					position: position || null,
					name: name.trim(),
					phone: cleanPhone(phone),
					// Позиция также включена в текст для удобства получателя.
					message: [`Вакансия: ${position || 'любая подходящая позиция'}`, about.trim()]
						.filter(Boolean)
						.join('\n\n')
						.slice(0, 2000),
					source_url: typeof window === 'undefined' ? null : window.location.href
				},
				'service-request',
				event
			);

			sent = true;
			name = '';
			phone = '';
			about = '';
		} catch (cause) {
			errorMessage = notifyError(cause, 'Не удалось отправить отклик. Попробуйте ещё раз или позвоните нам.');
		} finally {
			sending = false;
		}
	}
</script>

<!--
	Отклик на вакансию — закрывающий блок страницы.

	Анатомия закрывающей секции шаблона: метка с выносными линиями → заголовок →
	подзаголовок → действие.
-->
<section
	class="p1-surface relative isolate overflow-hidden py-section-sm"
	data-p1-theme={isLight ? 'light' : 'dark'}
	id={VACANCY_FORM_ID}
>
	<SingleVersionSettings
		bind:data
		{editContext}
		{isEditable}
		componentType="VacancyForm"
		themeToggle
		themeDefault="light"
		title="Отклик на вакансию"
	/>

	<div use:revealOnScroll class="vc-reveal relative mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
		<div class="text-center">
			<EditableField
				fieldKey="VacancyForm.label"
				label="Метка"
				value={editableText(data?.label, 'Отклик на вакансию')}
				{isEditable}
				onSave={(v) => saveField('label', v)}
				class="vc-item block"
			>
				{#snippet children(displayValue)}
					<span class="p1-label p1-muted inline-flex items-center gap-4">
						<span class="w-8 border-t {diamond}" aria-hidden="true"></span>
						<RichText value={displayValue} />
						<span class="w-8 border-t {diamond}" aria-hidden="true"></span>
					</span>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="VacancyForm.title"
				label="Заголовок"
				value={editableText(data?.title, 'Напишите нам')}
				{isEditable}
				onSave={(v) => saveField('title', v)}
				class="vc-item vc-d1 mt-5 block"
			>
				{#snippet children(displayValue)}
					<h2 class="p1-title text-section-title text-balance">
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="VacancyForm.description"
				label="Подзаголовок"
				value={editableText(
					data?.description,
					'Укажите имя и телефон — мы свяжемся с вами, обсудим детали и договоримся о встрече.'
				)}
				{isEditable}
				multiline
				onSave={(v) => saveField('description', v)}
				class="vc-item vc-d3 mt-6 block"
			>
				{#snippet children(displayValue)}
					<p class="p1-body mx-auto max-w-lg text-prose text-pretty">
						<RichText value={displayValue} />
					</p>
				{/snippet}
			</EditableField>
		</div>

		{#if sent}
			<div class="vc-card p1-card mt-10 rounded-3xl border p-10 text-center">
				<div
					class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-cat-4-500/10 {accent}"
					aria-hidden="true"
				>
					<svg
						class="size-6"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="1.5"
					>
						<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
					</svg>
				</div>
				<p class="p1-title-sub p1-title mt-5 text-xl">Отклик принят</p>
				<p class="p1-body mt-2.5 text-sm/6">
					Мы прочитаем его в ближайший рабочий день и позвоним по указанному номеру.
				</p>
				<button
					data-metrika-goal="pages_vacancy_vacancyform_reset_1"
					data-goal-action="reset"
					type="button"
					class="p1-border p1-title mt-7 inline-flex cursor-pointer items-center rounded-full border px-6 py-3 text-sm font-semibold transition duration-300 hover:border-cat-4-500"
					onclick={() => (sent = false)}
				>
					Отправить ещё один
				</button>
			</div>
		{:else}
			<form use:verifyForm={'promo1-vacancy'} class="mt-10 flex flex-col gap-4" onsubmit={submit}>
				<div class="grid gap-4 sm:grid-cols-2">
					<label class="flex flex-col gap-2">
						<span class="p1-label p1-muted">Имя</span>
						<input
							class="p1-field rounded-xl border px-4 py-3.5 text-base"
							type="text"
							required
							autocomplete="name"
							placeholder="Как к вам обращаться"
							bind:value={name}
						/>
					</label>
					<label class="flex flex-col gap-2">
						<span class="p1-label p1-muted">Телефон</span>
						<input
							class="p1-field rounded-xl border px-4 py-3.5 text-base"
							type="tel"
							required
							autocomplete="tel"
							placeholder="+7 900 000-00-00"
							bind:value={phone}
						/>
					</label>
				</div>

				<label class="flex flex-col gap-2">
					<span class="p1-label p1-muted">Вакансия</span>
					<select class="p1-field rounded-xl border px-4 py-3.5 text-base" bind:value={position}>
						<option value="">Любая подходящая позиция</option>
						{#each options as option (option)}
							<option value={option}>{option}</option>
						{/each}
					</select>
				</label>

				<label class="flex flex-col gap-2">
					<span class="p1-label p1-muted">О себе</span>
					<textarea
						class="p1-field resize-y rounded-xl border px-4 py-3.5 text-base/7"
						rows="4"
						maxlength="1800"
						placeholder="Коротко об опыте или ссылка на резюме"
						bind:value={about}
					></textarea>
				</label>

				{#if errorMessage}
					<p class="p1-note text-brand-600" role="alert">{errorMessage}</p>
				{/if}

				<div class="mt-2 flex flex-wrap items-center justify-between gap-4">
					<EditableField
						fieldKey="VacancyForm.consent"
						label="Согласие на обработку данных"
						value={editableText(
							data?.consent,
							'Нажимая кнопку, вы соглашаетесь с обработкой персональных данных.'
						)}
						{isEditable}
						multiline
						onSave={(v) => saveField('consent', v)}
						class="max-w-xs"
					>
						{#snippet children(displayValue)}
							<p class="p1-note p1-muted"><RichText value={displayValue} /></p>
						{/snippet}
					</EditableField>

					<button
						data-metrika-goal="pages_vacancy_vacancyform_submit_click_1"
						data-goal-action="submit_click"
						type="submit"
						class="p1-border p1-title inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-full border px-8 py-3.5 text-sm font-semibold transition duration-300 hover:border-cat-4-500 disabled:cursor-default disabled:opacity-60"
						disabled={sending}
					>
						{sending ? 'Отправляем…' : 'Отправить отклик'}
						<span aria-hidden="true">→</span>
					</button>
				</div>
			</form>
		{/if}
	</div>
</section>
