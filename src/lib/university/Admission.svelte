<script lang="ts">
	import { notifyError } from '$lib/utils/notify-error';
	import RememberMe from '$lib/components/RememberMe.svelte';
	let remember = $state(false);
	let smsBusy = $state(false);
	import SmsLogin from '$lib/components/SmsLogin.svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import SmartCaptcha from '$lib/components/SmartCaptcha.svelte';
	import { SITE_KEY } from '$lib/antibot/smartcaptcha.js';
	import { getPasswordRecoveryUrl } from '$lib/utils/config';
	import type { ClientProfile } from '$lib/server/client-session';
	let { profile = null }: { profile?: ClientProfile | null } = $props();
	let authenticated = $state<ClientProfile | null>(null);
	const account = $derived(authenticated || profile);
	let registering = $state(page.url.searchParams.get('mode') !== 'login');
	let email = $state('');
	let password = $state('');
	let confirmation = $state('');
	let accountExists = $state(false);
	let busy = $state(false);
	let problem = $state('');
	let captchaToken = $state('');
	let captcha = $state<SmartCaptcha>();
	function resetCaptcha() {
		captchaToken = '';
		captcha?.reset();
	}
	function switchMode(register: boolean) {
		registering = register;
		password = '';
		confirmation = '';
		accountExists = false;
		problem = '';
		resetCaptcha();
	}
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || smsBusy) return;
		if (SITE_KEY && !captchaToken) {
			problem = 'Подтвердите, что вы не робот.';
			return;
		}
		busy = true;
		problem = '';
		const payload = Object.fromEntries(new FormData(event.currentTarget as HTMLFormElement));
		try {
			const response = await fetch(`/university/api/${registering ? 'register' : 'login'}`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					...payload,
					captcha_token: captchaToken,
					...(!registering ? { remember } : {})
				})
			});
			const result = await response.json();
			if (result.code === 'account_exists') {
				accountExists = true;
				password = '';
				confirmation = '';
				resetCaptcha();
				return;
			}
			if (!response.ok)
				throw new Error(
					result.errors
						? Object.values(result.errors).flat().join(' ')
						: result.message || 'Не удалось войти.'
				);
			password = '';
			confirmation = '';
			if (result.user?.role === 'student' || result.user?.roles?.includes('student')) {
				await goto('/university/student', { invalidateAll: true });
			} else {
				authenticated = result.user;
				await invalidateAll();
			}
		} catch (e) {
			problem = notifyError(e, 'Не удалось связаться с университетом.');
			resetCaptcha();
		} finally {
			busy = false;
		}
	}
	async function enroll() {
		if (busy) return;
		busy = true;
		problem = '';
		try {
			const response = await fetch('/university/api/enroll', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: '{}'
			});
			const result = await response.json();
			if (!response.ok) throw new Error(result.message || 'Не удалось подключить обучение.');
			await goto('/university/student', { invalidateAll: true });
		} catch (e) {
			problem = notifyError(e, 'Не удалось подключить обучение.');
		} finally {
			busy = false;
		}
	}
	async function anotherAccount() {
		busy = true;
		problem = '';
		try {
			const response = await fetch('/cabinet/session', { method: 'DELETE' });
			if (!response.ok) throw new Error('Не удалось завершить сессию. Повторите попытку.');
			authenticated = null;
			switchMode(false);
			await invalidateAll();
		} catch (e) {
			problem = notifyError(e, 'Не удалось сменить аккаунт.');
		} finally {
			busy = false;
		}
	}
	import { reveal } from '$lib/components/templates/Promo-1/pages/university/reveal';
	const perks = [
		{ title: 'Семь дисциплин', text: 'От дизайна и мебели до техники и сантехники.' },
		{ title: 'Зачётная книжка', text: 'Оценки и прогресс по каждому курсу в одном месте.' },
		{ title: 'Сертификаты', text: 'Подтверждают прохождение курсов и хранятся в кабинете.' }
	];
</script>

<div class="ad2">
	<!-- Смысловой блок 1: зачем поступать. -->
	<div class="ad2-intro ad2-reveal" use:reveal>
		<h1 class="ad2-title">Ваше место<br />в университете.</h1>
		<ul class="ad2-perks" aria-label="Что входит в аккаунт студента">
			{#each perks as perk (perk.title)}
				<li class="ad2-perk"><strong>{perk.title}</strong>{perk.text}</li>
			{/each}
		</ul>
		<a class="ad2-soft" href="/university">
			Посмотреть программу
			<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"
				><path
					d="M5 12h14M13 6l6 6-6 6"
					stroke="currentColor"
					stroke-width="1.6"
					stroke-linecap="round"
					stroke-linejoin="round"
				/></svg
			>
		</a>
	</div>

	<!-- Смысловой блок 2: поступление — отдельная карточка. -->
	<section class="ad2-card ad2-reveal" style:--i={1} use:reveal aria-label="Поступление">
		{#if account}
			<h2 class="ad2-heading">Стать студентом</h2>
			<div class="ad2-account ym-hide-content">
				<p class="ad2-account-name">{account.name}</p>
				<p class="ad2-account-email">{account.email}</p>
			</div>
			<p class="ad2-text">
				Обучение добавится к вашему аккаунту. Текущая роль и доступ к другим кабинетам сохранятся.
			</p>
			{#if problem}<p role="alert" class="ad2-notice">{problem}</p>{/if}
			<div class="ad2-stack">
				<button
					class="ad2-primary"
					disabled={busy}
					onclick={enroll}
					data-metrika-goal="university_enroll_confirm"
					data-goal-action="submit_click">{busy ? 'Подключаем…' : 'Стать студентом'}</button
				>
				<button
					class="ad2-quiet"
					disabled={busy}
					onclick={anotherAccount}
					data-goal-ignore="Смена аккаунта перед зачислением">Использовать другой аккаунт</button
				>
			</div>
		{:else if accountExists}
			<h2 class="ad2-heading">Аккаунт уже существует</h2>
			<p class="ad2-text">
				Использовать его для обучения? Войдите с прежним паролем. Текущая роль сохранится.
			</p>
			<div class="ad2-stack">
				<button
					class="ad2-primary"
					onclick={() => switchMode(false)}
					data-metrika-goal="university_existing_account_open"
					data-goal-action="open">Использовать существующий аккаунт</button
				>
				<button
					class="ad2-quiet"
					onclick={() => {
						email = '';
						switchMode(true);
					}}
					data-goal-ignore="Исправление email регистрации">Указать другой email</button
				>
			</div>
		{:else}
			<div class="ad2-switch" role="group" aria-label="Регистрация или вход">
				<button
					type="button"
					class:active={registering}
					aria-pressed={registering}
					disabled={busy}
					onclick={() => switchMode(true)}
					data-metrika-goal="university_registration_tab"
					data-goal-action="open">Регистрация</button
				><button
					type="button"
					class:active={!registering}
					aria-pressed={!registering}
					disabled={busy}
					onclick={() => switchMode(false)}
					data-metrika-goal="university_login_tab"
					data-goal-action="open">Уже есть аккаунт</button
				>
			</div>
			<h2 class="ad2-heading">{registering ? 'Стать студентом' : 'Войти в университет'}</h2>
			<form class="ad2-form ym-hide-content" onsubmit={submit}>
				{#if registering}<label class="ad2-field"
						>Имя и фамилия<input
							class="ad2-input"
							name="name"
							autocomplete="name"
							maxlength="255"
							required
							placeholder="Для вашего сертификата"
						/></label
					>{/if}
				<label class="ad2-field"
					>Электронная почта<input
						class="ad2-input"
						type="email"
						name="email"
						bind:value={email}
						autocomplete="email"
						maxlength="255"
						required
						placeholder="you@example.ru"
					/></label
				>
				<div class="ad2-pair" class:single={!registering}>
					<label class="ad2-field"
						>Пароль<input
							class="ad2-input"
							type="password"
							name="password"
							bind:value={password}
							autocomplete={registering ? 'new-password' : 'current-password'}
							minlength="8"
							required
						/><small>Не менее 8 символов</small></label
					>
					{#if registering}<label class="ad2-field"
							>Повторите пароль<input
								class="ad2-input"
								type="password"
								name="password_confirmation"
								bind:value={confirmation}
								autocomplete="new-password"
								minlength="8"
								required
							/></label
						>{/if}
				</div>
				{#if !registering}
					<div class="ad2-row">
						<RememberMe bind:checked={remember} disabled={busy || smsBusy} />
						<a
							class="ad2-text-link"
							href={getPasswordRecoveryUrl()}
							data-metrika-goal="university_password_recovery_open"
							data-goal-action="open">Забыли пароль?</a
						>
					</div>
				{/if}
				<SmartCaptcha
					bind:this={captcha}
					onverify={(token) => (captchaToken = token)}
					onerror={() => (captchaToken = '')}
				/>
				{#if problem}<p role="alert" class="ad2-notice">{problem}</p>{/if}
				<button
					class="ad2-primary ad2-submit"
					type="submit"
					disabled={busy || smsBusy || (!!SITE_KEY && !captchaToken)}
					data-metrika-goal="university_auth_submit"
					data-goal-label="Регистрация или вход студента"
					data-goal-action="submit_click"
					>{busy ? 'Подождите…' : registering ? 'Зарегистрироваться студентом' : 'Войти'}</button
				>
			</form>
			{#if !registering}<div class="ad2-sms">
					<SmsLogin
						bind:busy={smsBusy}
						{remember}
						context="university"
						onlogin={async (result) => {
							if (result.user?.role === 'student' || result.user?.roles?.includes('student'))
								await goto('/university/student', { invalidateAll: true });
							else {
								authenticated = result.user;
								await invalidateAll();
							}
						}}
					/>
				</div>{/if}
		{/if}
	</section>
</div>

<style>
	/* Цвета, радиусы, тени и движение — роли темы Promo-1 и токены дизайн-системы. */
	.ad2 {
		--ad2-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		--ad2-wash-strong: color-mix(in oklab, var(--p1-accent) 20%, transparent);
		display: grid;
		grid-template-columns: 1.05fr 1fr;
		gap: 24px 56px;
		align-items: center;
		padding: 24px 0 40px;
	}

	/* Вводная */
	.ad2-intro {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 24px;
	}
	:global(.academy) h1.ad2-title {
		margin: 0;
		font-size: calc(var(--ds-font-page-title-size) * 1.1);
		max-width: 14ch;
		text-wrap: balance;
	}
	.ad2-perks {
		display: grid;
		gap: 10px;
		width: 100%;
		max-width: 520px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ad2-perk {
		display: block;
		padding: 16px 20px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-2xl);
		background: var(--p1-surface);
		font-size: 14px;
		line-height: 1.5;
		color: var(--p1-body);
	}
	.ad2-perk strong {
		display: block;
		font-size: 15px;
		font-weight: var(--ds-font-heading-sub-weight);
		color: var(--p1-title);
	}

	/* Кнопки и ссылки */
	.ad2-soft,
	.ad2-primary,
	.ad2-quiet {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		min-height: 48px;
		padding: 12px 22px;
		border: 0;
		border-radius: var(--ds-radius-full);
		font-size: 14px;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	/* Кнопки без цветной подложки: контур или нейтральная заливка. */
	.ad2-soft {
		background: transparent;
		color: var(--p1-title);
		box-shadow: inset 0 0 0 1px var(--p1-line);
	}
	.ad2-soft svg {
		width: 18px;
		height: 18px;
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.ad2-primary {
		background: var(--p1-title);
		color: var(--p1-surface);
		font-weight: 600;
	}
	.ad2-quiet {
		background: transparent;
		color: var(--p1-body);
	}
	.ad2-soft:hover,
	.ad2-primary:not(:disabled):hover {
		transform: translateY(-2px);
	}
	.ad2-primary:not(:disabled):hover {
		box-shadow: var(--ds-shadow-soft);
	}
	.ad2-soft:hover {
		box-shadow:
			inset 0 0 0 1px var(--p1-title),
			var(--ds-shadow-soft);
	}
	.ad2-soft:hover svg {
		transform: translateX(3px);
	}
	.ad2-primary:not(:disabled):hover {
		background: color-mix(in oklab, var(--p1-title) 85%, var(--p1-surface));
	}
	.ad2-quiet:not(:disabled):hover {
		color: var(--p1-title);
		box-shadow: inset 0 0 0 1px var(--p1-line);
	}
	.ad2-primary:disabled,
	.ad2-quiet:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	/* Карточка поступления */
	.ad2-card {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 36px 40px 40px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
		background: var(--p1-surface);
		box-shadow: var(--ds-shadow-card);
	}
	:global(.academy) h2.ad2-heading {
		margin: 4px 0 0;
		font-size: clamp(26px, 2.4vw, 34px);
	}
	.ad2-text {
		margin: 0;
		color: var(--p1-body);
	}
	.ad2-account {
		padding: 16px 20px;
		border-radius: var(--ds-radius-2xl);
		background: var(--ad2-wash);
	}
	.ad2-account p {
		margin: 0;
	}
	.ad2-account-name {
		font-weight: 600;
	}
	.ad2-account-email {
		font-size: 14px;
		color: var(--p1-body);
	}
	.ad2-stack {
		display: grid;
		gap: 8px;
	}

	/* Переключатель «Регистрация / Уже есть аккаунт» — сегменты-пилюли. */
	.ad2-switch {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		padding: 4px;
		border-radius: var(--ds-radius-full);
		background: var(--p1-surface-alt);
		box-shadow: inset 0 0 0 1px var(--p1-line);
	}
	.ad2-switch button {
		min-height: 42px;
		padding: 8px 14px;
		border: 0;
		border-radius: var(--ds-radius-full);
		background: transparent;
		color: var(--p1-body);
		font-size: 14px;
		cursor: pointer;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.ad2-switch button:not(.active):not(:disabled):hover {
		color: var(--p1-title);
	}
	.ad2-switch button.active {
		background: var(--p1-surface);
		color: var(--p1-title);
		box-shadow: var(--ds-shadow-soft);
	}

	/* Форма */
	.ad2-form {
		display: grid;
		gap: 16px;
	}
	/* Перекрывает общее `.academy form > label { margin-bottom }`: шаг задаёт gap формы. */
	.ad2-form .ad2-field {
		margin: 0;
	}
	.ad2-field {
		display: block;
		font-size: 14px;
		color: var(--p1-title);
	}
	.ad2-field small {
		display: block;
		margin-top: 6px;
		font-size: 12px;
		color: var(--p1-body);
	}
	.ad2-form .ad2-input {
		display: block;
		width: 100%;
		min-height: 50px;
		margin-top: 8px;
		padding: 12px 18px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-2xl);
		background: var(--p1-surface-alt);
		color: var(--p1-title);
		font-size: 15px;
		transition:
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.ad2-form .ad2-input:hover {
		border-color: color-mix(in oklab, var(--p1-accent) 35%, var(--p1-line));
	}
	.ad2-form .ad2-input:focus {
		outline: none;
		border-color: var(--p1-accent);
		background: var(--p1-surface);
		box-shadow: 0 0 0 4px var(--ad2-wash);
	}
	.ad2-pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
	}
	.ad2-pair.single {
		grid-template-columns: 1fr;
	}
	.ad2-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 16px;
	}
	.ad2-text-link {
		font-size: 14px;
		color: var(--p1-accent);
		text-decoration: none;
		border-radius: var(--ds-radius-sm);
	}
	.ad2-text-link:hover {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.ad2-submit {
		width: 100%;
		margin-top: 4px;
	}
	.ad2-sms {
		padding-top: 18px;
		border-top: 1px solid var(--p1-line);
	}
	/* SMS-вход выключен в настройках — разделитель не нужен. */
	.ad2-sms:not(:has(*)) {
		display: none;
	}
	.ad2-notice {
		margin: 0;
		padding: 14px 18px;
		border-radius: var(--ds-radius-2xl);
		background: var(--ad2-wash);
		color: var(--p1-title);
		font-size: 14px;
	}

	/* Фокус клавиатуры */
	.ad2-soft:focus-visible,
	.ad2-primary:focus-visible,
	.ad2-quiet:focus-visible,
	.ad2-switch button:focus-visible,
	.ad2-text-link:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}

	/* Появление */
	.ad2-reveal:global(.is-armed) {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 600ms var(--ds-motion-ease),
			transform 600ms var(--ds-motion-ease);
		transition-delay: calc(var(--i, 0) * 110ms);
	}
	.ad2-reveal:global(.is-armed.is-shown) {
		opacity: 1;
		transform: none;
	}

	/* В одну колонку форма идёт сразу после заголовка, преимущества — под ней. */
	@media (max-width: 900px) {
		.ad2 {
			grid-template-columns: 1fr;
			gap: 20px;
		}
		.ad2-intro {
			display: contents;
		}
		.ad2-card {
			order: 1;
			margin-block: 8px;
		}
		.ad2-perks,
		.ad2-soft {
			order: 2;
		}
		.ad2-soft {
			justify-self: start;
		}
	}
	@media (max-width: 700px) {
		.ad2 {
			padding: 8px 0 24px;
		}
		.ad2-card {
			padding: 26px 20px 28px;
			border-radius: var(--ds-radius-2xl);
		}
		.ad2-pair {
			grid-template-columns: 1fr;
		}
		.ad2-switch button {
			padding-inline: 8px;
			white-space: nowrap;
		}
		.ad2-perk {
			padding: 14px 16px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ad2-soft,
		.ad2-primary,
		.ad2-quiet,
		.ad2-soft svg,
		.ad2-switch button,
		.ad2-form .ad2-input {
			transition: none;
		}
		.ad2-soft:hover,
		.ad2-primary:not(:disabled):hover,
		.ad2-soft:hover svg {
			transform: none;
		}
	}
</style>
