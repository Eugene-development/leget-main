<script lang="ts">
	import type { Snippet } from 'svelte';
	import NavigationBody from '$lib/components/NavigationBody.svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { toast } from '$lib/stores/toast.svelte';
	let leaving = $state(false);
	let logoutProblem = $state('');
	async function logout() {
		leaving = true;
		logoutProblem = '';
		try {
			const r = await fetch('/cabinet/session', { method: 'DELETE' });
			if (!r.ok) throw new Error();
			await goto('/university/auth', { invalidateAll: true });
		} catch {
			logoutProblem = 'Не удалось выйти. Проверьте соединение и нажмите «Выйти» ещё раз.';
		} finally {
			leaving = false;
		}
	}
	import UniversityMark from '$lib/components/templates/Promo-1/pages/university/UniversityMark.svelte';
	import '$lib/components/templates/Promo-1/theme.css';
	import './university.css';
	let { children }: { children: Snippet } = $props();
</script>

<!-- Мягкая подача в стиле v2-блоков страницы /university: пилюли, карточки, воздух. -->
<div class="academy fr p1-surface-alt" data-p1-theme="light">
	<div class="fr-shell">
		<header class="fr-header">
			<a class="fr-brand p1-title" href="/university">
				<span class="fr-brand-mark"><UniversityMark class="fr-mark" /></span>
				<span class="fr-brand-name">Университет дизайна</span>
			</a>
			<nav class="fr-nav" aria-label="Университет">
				<a class="fr-pill" href="/university#university-program">Программа</a>
				<a
					class="fr-pill"
					href={page.data.client ? '/university/student' : '/university/auth?mode=login'}
					onclick={() => {
						if (!page.data.client) toast.info('Чтобы открыть кабинет студента, войдите в систему.');
					}}
					data-goal-ignore="Навигация в кабинет студента с подсказкой о входе">Кабинет студента</a
				>
				{#if page.data.client}<button
						class="fr-pill"
						disabled={leaving}
						onclick={logout}
						data-goal-ignore="Выход из учебной сессии">{leaving ? 'Выходим…' : 'Выйти'}</button
					>{/if}
				<a class="fr-pill fr-exit" href="/" data-sveltekit-reload>Вернуться на сайт</a>
			</nav>
		</header>
		{#if logoutProblem}<p class="fr-notice" role="alert">{logoutProblem}</p>{/if}
		<NavigationBody>{@render children()}</NavigationBody>
	</div>
</div>

<style>
	/* Цвета, радиусы и движение — роли темы Promo-1 и токены дизайн-системы. */
	.fr {
		--fr-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		--fr-wash-strong: color-mix(in oklab, var(--p1-accent) 20%, transparent);
		min-height: 100svh;
	}
	.fr-shell {
		width: min(100% - 96px, 1280px);
		margin-inline: auto;
		padding: 28px 0 32px;
		display: flex;
		flex-direction: column;
		gap: 24px;
		min-height: 100svh;
	}

	/* Шапка: бренд-пилюля слева, навигация-пилюли справа. */
	.fr-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.fr-brand {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding: 8px 20px 8px 8px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-full);
		background: var(--p1-surface);
		text-decoration: none;
		transition:
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.fr-brand:hover {
		transform: translateY(-2px);
		box-shadow: var(--ds-shadow-soft);
	}
	.fr-brand-mark {
		display: inline-grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: var(--ds-radius-full);
		background: var(--fr-wash);
		color: var(--p1-accent);
	}
	.fr-brand-mark :global(.fr-mark) {
		width: 24px;
		height: 24px;
	}
	.fr-brand-name {
		font-family: var(--ds-font-university);
		font-size: 22px;
		line-height: 1.1;
		letter-spacing: var(--ds-font-university-tracking);
	}
	.fr-nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.fr-pill {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 10px 18px;
		border: 0;
		border-radius: var(--ds-radius-full);
		background: transparent;
		color: var(--p1-title);
		font-size: 14px;
		white-space: nowrap;
		text-decoration: none;
		cursor: pointer;
		transition:
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	/* Без цветной подложки: при наведении проявляется контур. */
	.fr-pill:hover {
		box-shadow: inset 0 0 0 1px var(--p1-line);
		transform: translateY(-2px);
	}
	.fr-exit {
		box-shadow: inset 0 0 0 1px var(--p1-line);
	}
	.fr-exit:hover {
		box-shadow: inset 0 0 0 1px var(--p1-title);
	}
	.fr-notice {
		margin: 0;
		padding: 14px 20px;
		border-radius: var(--ds-radius-2xl);
		background: var(--fr-wash);
		color: var(--p1-title);
	}

	@media (max-width: 1023px) {
		.fr-shell {
			width: calc(100% - 48px);
		}
	}
	@media (max-width: 700px) {
		.fr-shell {
			width: calc(100% - 32px);
			padding-top: 20px;
			gap: 16px;
		}
		.fr-nav {
			width: 100%;
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: -16px;
			padding: 2px 16px 4px;
			scrollbar-width: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fr-brand,
		.fr-pill {
			transition: none;
		}
		.fr-brand:hover,
		.fr-pill:hover {
			transform: none;
		}
	}
</style>
