<script lang="ts">
	// Общая мобильная навигация 1.М.1.4 и 1.М.1.5 — см. ./Menu.svelte и ../Mobile.svelte
	import { page } from '$app/stores';
	import { uiStore } from '$lib/stores/ui.svelte';
	import { cityStore } from '$lib/stores/city.svelte';

	import AtelierDirectory from '../v5/Directory.svelte';
	import Directory from './Directory.svelte';
	import type { CatalogItem } from '../../catalogItems';
	import type { ServiceItem } from '../../serviceItems';
	import { b2bLink, type BannerLink } from '../../bannerLinks';
	import { createClientAccount } from '$lib/stores/client-account.svelte';
	import { sitePhoneHref } from '$lib/utils/site-phone';
	import '../../../theme.css';

	let {
		data = {},
		atelier = false,
		informationLinks = [],
		links = [],
		visibleCatalogItems = [],
		visibleServiceItems = [],
		disabledRubrics = [],
		disabledServices = [],
		cities = [],
		sitePhone = '',
		email = '',
		contactsLink = null,
		isEditable = false,
		onToggleRubric,
		onToggleService
	}: {
		data?: Record<string, unknown>;
		atelier?: boolean;
		informationLinks?: BannerLink[];
		links: { href: string; label: string }[];
		visibleCatalogItems: CatalogItem[];
		visibleServiceItems: ServiceItem[];
		disabledRubrics: string[];
		disabledServices: string[];
		cities: { label: string }[];
		sitePhone: string;
		email: string;
		contactsLink: BannerLink | null;
		isEditable?: boolean;
		onToggleRubric: (href: string, currentEnabled: boolean, e: Event) => void;
		onToggleService: (href: string, currentEnabled: boolean, e: Event) => void;
	} = $props();

	const extraLinks = $derived(
		[{ href: '/university', label: 'Универ' }, b2bLink].filter(
			(extra) => !links.some((link) => link.href === extra.href)
		)
	);
	const Listing = $derived(atelier ? AtelierDirectory : Directory);
	const information = $derived(
		informationLinks.filter(
			(info) =>
				info.href !== contactsLink?.href &&
				![...links, ...extraLinks].some((link) => link.href === info.href)
		)
	);
	const account = createClientAccount();
	const phoneHref = $derived(sitePhoneHref(sitePhone));

	const isLinkActive = (href: string) => $page.url.pathname === href;
</script>

{#snippet contactCell(href: string, label: string, path: string, onclick?: () => void)}
	<a
		{href}
		{onclick}
		class="p1-overlay p1-title p1-accent-hover flex items-center gap-3 px-1 py-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-[var(--p1-accent)] focus-visible:outline-none"
	>
		<svg
			class="p1-muted size-5 shrink-0 [stroke-width:var(--ds-icon-stroke)]"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d={path} />
		</svg>
		<span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
	</a>
{/snippet}

{#snippet accountBlock()}
	{#if account.client}
		<div class="p1-overlay flex items-center gap-3 px-1 py-3">
			<svg
				class="p1-accent size-5 shrink-0 [stroke-width:var(--ds-icon-stroke)]"
				fill="none"
				viewBox="0 0 24 24"
				stroke="currentColor"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0" />
			</svg>
			<a href={account.cabinet} onclick={() => uiStore.closeMenu()} class="min-w-0 flex-1">
				<span class="p1-title block text-sm font-semibold">Личный кабинет</span>
				<span class="p1-note p1-muted block truncate">{account.client.email}</span>
			</a>
			<button
				type="button"
				onclick={account.logout}
				disabled={account.isLoggingOut}
				class="p1-line p1-body min-h-11 shrink-0 cursor-pointer rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-60"
			>
				Выйти
			</button>
		</div>
	{:else}
		<div class="p1-overlay flex gap-2 py-4">
			<button
				data-metrika-goal="layout_menu_v4_mobilemenu_open_1"
				data-goal-action="open"
				type="button"
				onclick={account.openLogin}
				class="p1-accent-bg h-11 flex-1 cursor-pointer rounded-xl text-sm font-semibold text-on-accent transition-colors"
			>
				Войти
			</button>
			<button
				data-metrika-goal="layout_menu_v4_mobilemenu_open_2"
				data-goal-action="open"
				type="button"
				onclick={account.openRegister}
				class="p1-line p1-body h-11 flex-1 cursor-pointer rounded-xl border text-sm font-semibold transition-colors"
			>
				Регистрация
			</button>
		</div>
	{/if}
{/snippet}

{#snippet contactsBlock()}
	{#if sitePhone || email || contactsLink}
		{#if sitePhone}
			{@render contactCell(
				phoneHref,
				sitePhone,
				'M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z'
			)}
		{/if}
		{#if email}
			{@render contactCell(
				`mailto:${email}`,
				email,
				'M3 8l7.89 4.26a2 2 0 001.94 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'
			)}
		{/if}
		{#if contactsLink}
			{@render contactCell(contactsLink.href, contactsLink.label, 'M5 12h14M13 6l6 6-6 6', () =>
				uiStore.closeMenu()
			)}
		{/if}
	{/if}
{/snippet}
{#if uiStore.menuOpen}
	<nav
		class:atelier
		aria-label="Мобильная навигация"
		class="p1-overlay p1-border mx-auto max-w-3xl border-t px-5 pb-8"
	>
		{#if cities.length}
			<label class="p1-muted flex items-center justify-between gap-4 py-1 text-sm">
				Город
				<select
					class="p1-title min-h-11 max-w-[75%] cursor-pointer border-0 bg-transparent text-base font-semibold"
					value={cityStore.city}
					onchange={(e) => cityStore.set(e.currentTarget.value)}
					data-goal-ignore="Выбор города"
				>
					{#each cities as city}
						<option value={city.label}>{city.label}</option>
					{/each}
				</select>
			</label>
		{/if}
		{#each links as link}
			{@const catalog = link.label === 'Каталог' || (atelier && link.href === '/catalog')}
			{#if catalog || link.label === 'Услуги' || (atelier && link.href === '/services')}
				{@const items = catalog ? visibleCatalogItems : visibleServiceItems}
				<details
					class="p1-border group/section border-t open:pb-3"
					open={items.some(
						(item) =>
							$page.url.pathname === item.href || $page.url.pathname.startsWith(item.href + '/')
					)}
				>
					<summary
						class="flex min-h-14 cursor-pointer list-none items-center justify-between text-lg font-semibold [&::-webkit-details-marker]:hidden {atelier
							? 'atelier-toggle'
							: 'p1-title [[open]_&]:text-[var(--p1-accent)]'}"
					>
						{link.label}
						{#if atelier}
							<svg
								class="size-5 transition-transform group-open/section:rotate-45 motion-reduce:transition-none"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								aria-hidden="true"><path d="M4 12h16M12 4v16" /></svg
							>{:else}<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="var(--ds-icon-stroke)"
								class="size-5 transition-transform group-open/section:rotate-180 motion-reduce:transition-none"
								aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg
							>
						{/if}</summary
					>

					<Listing
						{data}
						mobile
						{catalog}
						{items}
						editable={isEditable}
						disabled={catalog ? disabledRubrics : disabledServices}
						onToggle={catalog ? onToggleRubric : onToggleService}
						close={() => uiStore.closeMenu()}
					/>
				</details>
			{:else}
				<a
					href={link.href}
					aria-current={isLinkActive(link.href) ? 'page' : undefined}
					onclick={() => uiStore.closeMenu()}
					class="p1-border flex min-h-14 items-center border-t text-lg font-semibold {isLinkActive(
						link.href
					)
						? 'p1-accent'
						: 'p1-title'}">{link.label}</a
				>
			{/if}
		{/each}
		<div class="p1-border flex gap-6 border-t">
			{#each extraLinks as link}
				<a
					href={link.href}
					data-goal-ignore="Навигация по разделам сайта"
					onclick={() => uiStore.closeMenu()}
					class="p1-body flex min-h-12 items-center font-semibold">{link.label}</a
				>
			{/each}
		</div>
		{#if atelier && information.length}
			<details class="p1-border border-t">
				<summary class="p1-title cursor-pointer py-3 font-semibold">Информация</summary>
				{#each information as link}
					<a
						href={link.href}
						onclick={() => uiStore.closeMenu()}
						data-goal-ignore="Информационная ссылка"
						class="p1-body flex min-h-11 items-center">{link.label}</a
					>
				{/each}
			</details>
		{/if}
		{@render accountBlock()}
		{@render contactsBlock()}
	</nav>
{/if}

<style>
	.atelier {
		background: var(--atelier-paper);
		min-height: 100%;
	}
	.atelier > a,
	.atelier-toggle {
		font: 500 1.75rem/1.1 var(--ds-font-heading);
		color: var(--ds-ink-950);
		border-color: var(--atelier-rule);
	}
	.atelier-toggle svg {
		color: var(--atelier-bronze);
	}
</style>
