<script lang="ts">
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { verifyForm } from '$lib/antibot/human-check';
	import { notifyError } from '$lib/utils/notify-error';
	import { requestText } from './copy';
	import { onMount } from 'svelte';
	import { createFormSender } from '$lib/utils/form-submission';
	import { isContactPhone } from '$lib/utils/phone-validation.js';
	import { cleanPhone } from '$lib/utils/phone';
	import { formDefinitions, promo2Request, type Promo2Request } from './request';

	let {
		request,
		data = {},
		siteName,
		logoUrl
	}: {
		request: Promo2Request;
		data?: Record<string, unknown>;
		siteName: string;
		logoUrl: string;
	} = $props();
	let logoFailed = $state(false);
	const definition = $derived(formDefinitions[request.kind]);
	// The parent keys this component by request; its sender lives for that form session.
	// svelte-ignore state_referenced_locally
	const sendForm = createFormSender(`promo2-modal-${request.kind}`);
	let dialog: HTMLDialogElement;
	let returnFocus: HTMLElement | null = null;
	let name = $state('');
	let phone = $state('');
	let kitchenStyle = $state('');
	let email = $state('');
	let city = $state('');
	let showroom = $state('');
	let visitTime = $state('');
	let address = $state('');
	let message = $state('');
	let partnerKind = $state('studio');
	let consent = $state(false);
	let loading = $state(false);
	let submitted = $state(false);
	let error = $state('');
	let phoneError = $state('');

	onMount(() => {
		returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		const previousOverflow = document.body.style.overflow;
		dialog.showModal();
		document.body.style.overflow = 'hidden';
		return () => {
			dialog.close();
			document.body.style.overflow = previousOverflow;
		};
	});

	function close() {
		dialog?.close();
		if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
		promo2Request.set(null);
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		phoneError = isContactPhone(phone) ? '' : 'Проверьте номер телефона.';
		if (phoneError || !name.trim() || !consent) return;
		loading = true;
		error = '';
		try {
			await sendForm(
				{
					service_type: definition.type,
					name: name.trim(),
					phone: cleanPhone(phone),
					email: email.trim(),
					city: city.trim(),
					message: message.trim(),
					consent: '1',
					request_subject:
						request.kind === 'kitchen-render' ? kitchenStyle : request.subject || undefined,
					...(request.kind === 'home-designer'
						? { object_address: address.trim(), visit_time: visitTime.trim() }
						: {}),
					...(request.kind === 'showroom'
						? { showroom: showroom.trim(), visit_time: visitTime.trim() }
						: {}),
					...(request.kind === 'partnership' ? { designer_type: partnerKind } : {}),
					...(request.kind === 'careers' ? { position: request.subject || undefined } : {})
				},
				'service-request',
				event
			);
			submitted = true;
		} catch (cause) {
			error = notifyError(cause, 'Не удалось отправить заявку. Попробуйте ещё раз.');
		} finally {
			loading = false;
		}
	}
</script>

<dialog
	data-ds-surface="card"
	bind:this={dialog}
	class="p2-request"
	aria-labelledby="p2-request-title"
	aria-describedby={submitted ? 'p2-request-description' : undefined}
	oncancel={(event) => {
		event.preventDefault();
		close();
	}}
	onclick={(event) => {
		if (event.target !== dialog) return;
		const rect = dialog.getBoundingClientRect();
		if (
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom
		)
			close();
	}}
	onclose={close}
>
	<div class="p2-request-content">
		<button
			type="button"
			class="p2-close"
			aria-label="Закрыть форму"
			data-metrika-goal="request_modal_close"
			data-goal-action="close"
			data-goal-variant={request.kind}
			onclick={close}
		>
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
				><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.5" /></svg
			>
		</button>
		<div class="p2-logo">
			{#if logoUrl && !logoFailed}
				<ImageFallback
					imageRole="preview"
					src={logoUrl}
					alt="Логотип {siteName}"
					class="h-12 w-auto max-w-full object-contain sm:h-14 sm:max-w-52"
					onerror={() => (logoFailed = true)}
				/>
			{:else}
				<span>{siteName}</span>
			{/if}
		</div>
		{#if submitted}<p class="p2-eyebrow">
				{requestText(data, 'thanks', 'Спасибо за обращение')}
			</p>{/if}
		<h2 id="p2-request-title">
			{submitted
				? requestText(data, 'successTitle', 'Заявка принята')
				: requestText(data, `title.${request.kind}`, definition.title)}
		</h2>
		{#if submitted}
			<p id="p2-request-description" class="p2-description">
				{requestText(data, 'successDescription', 'Мы свяжемся с вами по указанным контактам.')}
			</p>
			<div role="status" class="p2-success">
				{requestText(data, 'successNotice', 'Ваше обращение сохранено.')}
			</div>
			<button
				type="button"
				class="ds-action-primary p2-submit"
				data-metrika-goal="request_modal_success_close"
				data-goal-action="close"
				data-goal-label="Вернуться на сайт"
				data-goal-variant={request.kind}
				onclick={close}>{requestText(data, 'closeText', 'Вернуться на сайт')}</button
			>
		{:else}
			{#if request.subject}<p class="p2-subject">{request.subject}</p>{/if}
			<form use:verifyForm={`promo2-modal-${request.kind}`} onsubmit={submit} aria-busy={loading}>
				<fieldset disabled={loading}>
					<div class="p2-contacts">
						<div>
							<label for="p2-name"
								>{requestText(data, 'nameLabel', 'Ваше имя')}
								<span aria-hidden="true">*</span></label
							>
							<input
								id="p2-name"
								name="name"
								autocomplete="name"
								required
								maxlength="255"
								pattern=".*\S.*"
								bind:value={name}
							/>
						</div>
						<div>
							<label for="p2-phone"
								>{requestText(data, 'phoneLabel', 'Телефон')}
								<span aria-hidden="true">*</span></label
							>
							<input
								id="p2-phone"
								name="phone"
								type="tel"
								autocomplete="tel"
								required
								maxlength="50"
								placeholder={requestText(data, 'phonePlaceholder', '+7 (999) 123-45-67')}
								bind:value={phone}
								aria-invalid={!!phoneError}
								aria-describedby={phoneError ? 'p2-phone-error' : undefined}
							/>
							{#if phoneError}<p class="p2-error" id="p2-phone-error" role="alert">
									{phoneError}
								</p>{/if}
						</div>
					</div>
					{#if request.kind === 'kitchen-render'}
						<label for="p2-style"
							>{requestText(data, 'styleLabel', 'Стиль кухни')}
							<span aria-hidden="true">*</span></label
						>
						<select id="p2-style" name="request_subject" required bind:value={kitchenStyle}>
							<option value="" disabled
								>{requestText(data, 'stylePlaceholder', 'Выберите стиль')}</option
							>
							{#each request.styles ?? [] as style (style)}
								<option value={style}>{style}</option>
							{/each}
						</select>
					{/if}
					{#if request.kind === 'partnership' || request.kind === 'careers' || request.kind === 'kitchen-render'}
						<label for="p2-email"
							>{request.kind === 'kitchen-render'
								? requestText(data, 'renderEmailLabel', 'Электронная почта для рендера')
								: requestText(data, 'emailLabel', 'Электронная почта')}
							<span aria-hidden="true">*</span></label
						>
						<input
							id="p2-email"
							name="email"
							type="email"
							autocomplete="email"
							required
							maxlength="255"
							bind:value={email}
						/>
					{/if}
					<label for="p2-city"
						>{requestText(data, 'cityLabel', 'Город')}{#if request.kind === 'showroom'}
							<span aria-hidden="true">*</span>{/if}</label
					>
					<input
						id="p2-city"
						autocomplete="address-level2"
						required={request.kind === 'showroom'}
						maxlength="100"
						bind:value={city}
					/>
					{#if request.kind === 'showroom'}
						<label for="p2-showroom"
							>{requestText(data, 'showroomLabel', 'Предпочтительный салон')}</label
						>
						<input
							id="p2-showroom"
							maxlength="255"
							placeholder={requestText(
								data,
								'showroomPlaceholder',
								'Адрес или название, если знаете'
							)}
							bind:value={showroom}
						/>
					{/if}
					{#if request.kind === 'home-designer'}
						<label for="p2-address"
							>{requestText(data, 'addressLabel', 'Адрес выезда')}
							<span aria-hidden="true">*</span></label
						>
						<input
							id="p2-address"
							autocomplete="street-address"
							required
							minlength="10"
							maxlength="500"
							bind:value={address}
						/>
					{/if}
					{#if request.kind === 'showroom' || request.kind === 'home-designer'}
						<label for="p2-time">{requestText(data, 'timeLabel', 'Удобное время')}</label>
						<input
							id="p2-time"
							maxlength="160"
							placeholder={requestText(data, 'timePlaceholder', 'Например, в субботу после 12:00')}
							bind:value={visitTime}
						/>
					{/if}
					{#if request.kind === 'partnership'}
						<label for="p2-partner">{requestText(data, 'partnerLabel', 'Формат работы')}</label>
						<select id="p2-partner" bind:value={partnerKind}
							><option value="studio">{requestText(data, 'studioLabel', 'Студия')}</option><option
								value="freelancer"
								>{requestText(data, 'freelancerLabel', 'Частный дизайнер')}</option
							></select
						>
					{/if}
					<label for="p2-message"
						>{request.kind === 'careers'
							? requestText(data, 'resumeLabel', 'Опыт и ссылка на резюме')
							: request.kind === 'estimate'
								? requestText(data, 'estimateLabel', 'Размеры и пожелания к мебели')
								: requestText(data, 'messageLabel', 'Ваши пожелания')}</label
					>
					<textarea id="p2-message" rows="3" maxlength="2000" bind:value={message}></textarea>
					<label class="p2-consent"
						><input type="checkbox" required bind:checked={consent} /><span
							>{requestText(data, 'consentText', 'Согласен на обработку персональных данных.')}
							<!-- Временно скрыта во всех формах Promo-2. -->
							<a hidden href="/privacy" target="_blank" rel="noopener noreferrer"
								>{requestText(data, 'privacyText', 'Политика конфиденциальности')}</a
							></span
						></label
					>
				</fieldset>
				{#if error}<p class="p2-error" role="alert">{error}</p>{/if}
				<button
					type="submit"
					class="ds-action-primary p2-submit"
					disabled={loading}
					data-metrika-goal="request_modal_submit"
					data-goal-action="submit_click"
					data-goal-label="Отправить заявку"
					data-goal-variant={request.kind}
				>
					{loading
						? requestText(data, 'sendingText', 'Отправляем…')
						: requestText(data, 'submitText', 'Отправить заявку')}
					{#if !loading}
						<svg width="22" height="16" viewBox="0 0 22 16" fill="none" aria-hidden="true">
							<path d="M1 8h19m-7-7 7 7-7 7" stroke="currentColor" stroke-width="1.5" />
						</svg>
					{/if}
				</button>
			</form>
		{/if}
	</div>
</dialog>

<style>
	.p2-request {
		margin: auto;
		padding: 0;
		width: min(36rem, calc(100% - 2rem));
		max-height: calc(100dvh - 2rem);
		overflow: auto;
		overscroll-behavior: contain;
		--ease: cubic-bezier(0.2, 0.85, 0.25, 1);
		--control-radius: calc(var(--radius-sm) + 0.375rem);
		border: 0;
		border-radius: calc(var(--radius-sm) + 1rem);
		box-shadow: 0 24px 80px color-mix(in srgb, var(--color-primary) 28%, transparent);
		background: linear-gradient(var(--color-surface-warm), var(--color-surface) 14rem);
		color: var(--color-primary);
		font-family: var(--font-body);
	}
	.p2-request::backdrop {
		background: color-mix(in srgb, var(--color-primary) 52%, transparent);
		backdrop-filter: blur(7px);
	}
	.p2-request[open] {
		animation: p2-fade 120ms ease-out;
	}
	.p2-request[open]::backdrop {
		animation: p2-fade 240ms ease-out;
	}
	@keyframes p2-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes p2-rise {
		from {
			opacity: 0;
			transform: translateY(2rem) scale(0.96);
		}
	}
	@keyframes p2-reveal {
		from {
			opacity: 0;
			transform: translateY(0.75rem);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.p2-request[open] {
			animation: p2-rise 480ms var(--ease);
		}
		.p2-logo {
			animation: p2-reveal 400ms var(--ease);
		}
		h2,
		form,
		.p2-subject,
		.p2-success,
		.p2-submit {
			animation: p2-reveal 400ms var(--ease) 80ms backwards;
		}
		form,
		.p2-subject,
		.p2-success {
			animation-delay: 140ms;
		}
		.p2-submit {
			animation-delay: 200ms;
		}
		.p2-submit svg {
			transition: transform 240ms var(--ease);
		}
		.p2-submit:hover svg {
			transform: translateX(4px);
		}
	}
	.p2-request-content {
		position: relative;
		padding: 1.75rem 2.5rem 2rem;
	}
	.p2-logo {
		display: flex;
		justify-content: center;
		margin: 0 2.5rem 0.75rem;
		font-family: var(--font-heading);
		font-size: 1.5rem;
		font-weight: 500;
		letter-spacing: 0.16em;
		line-height: 1.25;
		overflow-wrap: anywhere;
		text-align: center;
	}
	.p2-close {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		background: var(--color-surface);
		cursor: pointer;
	}
	.p2-eyebrow {
		margin: 0 0 0.75rem;
		text-align: center;
		color: var(--color-text-secondary);
		font-size: 0.6875rem;
		letter-spacing: 0.2em;
		text-transform: uppercase;
	}
	h2 {
		text-align: center;
		font-family: var(--font-heading);
		line-height: var(--ds-font-heading-leading);
		font-weight: 500;
		font-size: var(--ds-font-subsection-title-size);
		text-wrap: balance;
		overflow-wrap: anywhere;
	}
	.p2-description {
		text-align: center;
		margin-top: 1rem;
		color: var(--color-text-secondary);
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}
	.p2-subject,
	.p2-success {
		margin-top: 1.5rem;
		padding: 1rem;
		border-left: 2px solid var(--color-accent);
		background: var(--color-surface);
		overflow-wrap: anywhere;
	}
	form {
		margin-top: 1.5rem;
	}
	.p2-contacts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: 1rem;
	}
	fieldset {
		padding: 0;
		border: 0;
		min-width: 0;
	}
	label {
		display: block;
		margin-bottom: 0.375rem;
		font-size: 0.8125rem;
	}
	input:not([type='checkbox']),
	textarea,
	select {
		width: 100%;
		min-height: 2.75rem;
		margin-bottom: 0.875rem;
		border: 1px solid color-mix(in srgb, var(--color-secondary) 82%, var(--color-surface));
		border-radius: var(--control-radius);
		padding: 0.625rem 0.75rem;
		background-color: var(--color-surface-card);
		transition:
			border-color 180ms,
			box-shadow 180ms;
		color: var(--color-primary);
		font: inherit;
		font-size: 1rem;
	}
	:is(input:not([type='checkbox']), textarea, select):focus {
		border-color: var(--color-secondary);
		outline: none;
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 32%, transparent);
	}
	input::placeholder {
		color: var(--color-text-secondary);
		opacity: 1;
	}
	textarea {
		resize: vertical;
	}
	.p2-consent {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		line-height: 1.6;
		cursor: pointer;
	}
	.p2-consent input {
		flex-shrink: 0;
		margin-top: 0.125rem;
		border-radius: var(--radius-sm);
		border-color: var(--color-secondary);
		color: var(--color-primary);
		accent-color: var(--color-primary);
	}
	a {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.p2-submit {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		width: 100%;
		min-height: 3.25rem;
		margin-top: 1.25rem;
		padding: 0.875rem 1.5rem;
		border: 1px solid var(--color-primary);
		border-radius: var(--control-radius);
		background: var(--color-primary);
		color: var(--color-inverse);
		font-size: 0.75rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		cursor: pointer;
		transition: background 0.2s;
	}
	.p2-submit:hover {
		background: var(--color-primary-light);
	}
	.p2-close:hover {
		background: var(--color-surface-muted);
	}
	:focus-visible {
		outline: 2px solid var(--color-secondary);
		outline-offset: 3px;
	}
	:disabled {
		cursor: wait;
		opacity: 0.65;
	}
	.p2-error {
		margin: 0.5rem 0;
		color: var(--color-primary);
		font-size: 0.875rem;
		border-left: 2px solid var(--color-primary);
		padding-left: 0.75rem;
	}
	@media (max-width: 540px) {
		.p2-request-content {
			padding: 1.25rem;
		}
		.p2-contacts {
			grid-template-columns: minmax(0, 1fr);
		}
		form {
			margin-top: 1.125rem;
		}
	}
</style>
