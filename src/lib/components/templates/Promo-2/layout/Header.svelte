<script lang="ts">
	import ContentText from '../ContentText.svelte';
	import { headerButtonStyle } from '$lib/site-settings/header-button';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.М.1.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import RequestModal from '../forms/RequestModal.svelte';
	import { openPromo2Form, promo2Request } from '../forms/request';
	import { auth } from '$lib/stores/auth';
	import LoginModal from '$lib/components/LoginModal.svelte';
	import HeaderSettings from './HeaderSettings.svelte';
	import type { EditContext } from '$lib/utils/page-edit';
	import { sitePhoneHref } from '$lib/utils/site-phone';
	import FavoritesLink from '../favorites/FavoritesLink.svelte';
	import TopBar from './TopBar/index.svelte';
	import { topBarPhone, topBarEmail, topBarLinks } from './top-bar';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	const siteName = $derived(editableText(data?.siteName, 'Фабрика'));
	const showLogo = $derived(data?.logoMode !== 'text' && Boolean(data?.logoUrl));
	const phone = $derived(topBarPhone(data));
	const email = $derived(topBarEmail(data));
	const topLinks = $derived(topBarLinks(data));

	const mainNav = $derived(
		Array.isArray(data?.links)
			? (data.links as { href: string; label: string }[])
			: [
					{ href: '/', label: 'Главная' },
					{ href: '/kitchens', label: 'Кухни' },
					{ href: '/wardrobes', label: 'Шкафы' },
					{ href: '/actions', label: 'Акции' },
					{ href: '/showrooms', label: 'Салоны' }
				]
	);

	const buttonStyle = $derived(headerButtonStyle(data?.headerButtonColor));
	const ctaText = $derived(editableText(data?.ctaText, 'Бесплатная консультация'));

	let scrolled = $state(false);
	let showTopBar = $state(true);
	let lastScrollY = $state(0);
	let mobileMenuOpen = $state(false);
	let headerContainer: HTMLDivElement;
	let menuButton: HTMLButtonElement;
	let showLoginModal = $state(false);
	let topBarHeight = $state(40);

	$effect(() => {
		const node = headerContainer;
		if (!node) return;
		const root = document.documentElement;
		// TopBar лежит внутри headerContainer и уже входит в --header-h;
		// обнуляем дефолтный --banner-h из layout.css, чтобы --chrome-fold не вычитал полосу дважды.
		root.style.setProperty('--banner-h', '0px');
		const updateHeight = () => {
			const h = Math.round(node.getBoundingClientRect().height);
			if (h > 0) root.style.setProperty('--header-h', `${h}px`);
		};
		updateHeight();
		const observer = new ResizeObserver(updateHeight);
		observer.observe(node);
		return () => {
			observer.disconnect();
			root.style.removeProperty('--banner-h');
		};
	});

	function handleWindowKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && mobileMenuOpen) {
			closeMenu();
			menuButton?.focus({ preventScroll: true });
		}
	}

	const HIDE_THRESHOLD = 60;
	const SHOW_THRESHOLD = 40;

	function handleScroll() {
		const currentScrollY = Math.max(0, window.scrollY);
		scrolled = currentScrollY > 50;

		if (currentScrollY <= 50) {
			showTopBar = true;
		} else if (currentScrollY > lastScrollY + HIDE_THRESHOLD) {
			showTopBar = false;
			lastScrollY = currentScrollY;
		} else if (currentScrollY < lastScrollY - SHOW_THRESHOLD) {
			showTopBar = true;
			lastScrollY = currentScrollY;
		}
	}

	function toggleMenu() {
		mobileMenuOpen = !mobileMenuOpen;
	}

	function closeMenu() {
		mobileMenuOpen = false;
	}

	function handleAuthClick() {
		if ($auth.isAuthenticated) {
			auth.logout();
		} else {
			showLoginModal = true;
		}
	}
</script>

<svelte:window onscroll={handleScroll} onkeydown={handleWindowKeydown} />

<div
	bind:this={headerContainer}
	class="promo2-header sticky top-0 z-50 flex w-full flex-col transition-transform duration-500 {mobileMenuOpen
		? 'mobile-menu-open'
		: ''}"
	style="--top-bar-offset: {showTopBar || isEditable ? 0 : -topBarHeight}px;"
>
	<TopBar bind:data bind:height={topBarHeight} {editContext} {isEditable} />

	<!-- Main Header -->
	<header
		class="relative w-full transition-all duration-500 {scrolled
			? 'bg-white/95 shadow-soft backdrop-blur-lg'
			: 'border-b border-border-light bg-white'}"
	>
		<div class="absolute top-3 right-16 z-[100] hidden md:block lg:right-3">
			<HeaderSettings bind:data {editContext} {isEditable} />
		</div>
		<div
			class="p2-container mx-auto flex min-h-16 items-center justify-between gap-2 py-2 sm:gap-3 lg:grid lg:min-h-20 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6"
		>
			<!-- Logo -->
			<a href="/" class="group flex min-w-0 flex-1 items-center gap-2 sm:gap-3" onclick={closeMenu}>
				{#if showLogo}
					<ImageFallback
						imageRole="preview"
						class="h-10 w-auto max-w-full object-contain object-left transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:max-w-44 lg:h-16 lg:max-w-52"
						src={String(data.logoUrl ?? '')}
						alt="Логотип {siteName}"
					/>
				{:else}
					<span
						class="min-w-0 text-xl leading-tight font-medium tracking-[0.12em] wrap-anywhere text-primary transition-colors duration-300 group-hover:text-secondary sm:text-2xl sm:tracking-[0.16em] lg:max-w-xs lg:text-4xl lg:tracking-[0.2em]"
						title={siteName}
						style="font-family: var(--font-heading);"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Header"
							scope="Header"
							path={['siteName']}
							fallback={siteName}
							label="Текст меню"
							richText={false}
						/>
					</span>
				{/if}
			</a>

			<!-- Desktop Nav -->
			<nav class="hidden shrink-0 items-center gap-1 lg:flex">
				{#each mainNav as item}
					<a
						href={item.href}
						class="group relative rounded-sm px-3 py-2.5 text-lg tracking-wide text-primary transition-colors duration-300 hover:text-secondary xl:px-5"
						style="font-family: var(--font-heading);"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Header"
							scope="Header"
							path={['links', mainNav.indexOf(item), 'label']}
							fallback={item.label}
							label="Текст меню"
							defaults={{ links: mainNav }}
							richText={false}
						/>
						<span
							class="absolute bottom-0 left-1/2 h-px w-0 -translate-x-1/2 bg-secondary transition-all duration-500 group-hover:w-3/4"
						></span>
					</a>
				{/each}
			</nav>

			<!-- Header actions -->
			<div class="ml-auto flex shrink-0 items-center gap-2 sm:gap-3 lg:ml-0 lg:gap-4 lg:justify-self-end">
				<button
					style={buttonStyle}
					class:ds-header-action={!!buttonStyle}
					class="showroom-button hidden lg:flex items-center gap-3 rounded-md text-sm font-medium"
					type="button"
					data-metrika-goal="layout_header_consultation_open_1"
					data-goal-action="open"
					data-goal-label="Бесплатная консультация"
					onclick={() => {
						closeMenu();
						if (!isEditable) openPromo2Form('consultation');
					}}
				>
					<span class="relative z-10"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Header"
							scope="Header"
							path={['ctaText']}
							fallback={ctaText}
							label="Текст меню"
							richText={false}
						/></span
					>
					<svg
						class="showroom-arrow shrink-0" aria-hidden="true"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="2"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M5 19 19 5M6 5h13v13"
						/>
					</svg>
				</button>
				<FavoritesLink onclick={closeMenu} />
			</div>

			<!-- Mobile Burger -->
			<button
				class="relative z-50 flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-1.5 lg:hidden"
				bind:this={menuButton}
				onclick={toggleMenu}
				aria-label="Меню"
				aria-expanded={mobileMenuOpen}
			>
				<span
					class="h-px w-6 bg-primary transition-all duration-300 {mobileMenuOpen
						? 'translate-y-[3.5px] rotate-45'
						: ''}"
				></span>
				<span
					class="h-px w-6 bg-primary transition-all duration-300 {mobileMenuOpen
						? 'opacity-0'
						: ''}"
				></span>
				<span
					class="h-px w-6 bg-primary transition-all duration-300 {mobileMenuOpen
						? '-translate-y-[3.5px] -rotate-45'
						: ''}"
				></span>
			</button>
		</div>
	</header>
</div>

<!-- Mobile Menu Overlay -->
{#if mobileMenuOpen}
	<div
		class="fixed inset-0 z-30 touch-none bg-black/20 backdrop-blur-sm lg:hidden"
		onclick={closeMenu}
		role="presentation"
	></div>
{/if}

<!-- Mobile Menu Panel -->
<div
	inert={!mobileMenuOpen}
	style="padding-top: var(--header-h, 5rem);"
	class="fixed top-0 right-0 z-40 flex h-dvh w-80 max-w-[85vw] flex-col overflow-y-auto overscroll-contain bg-white shadow-elevated transition-transform duration-500 lg:hidden {mobileMenuOpen
		? 'translate-x-0'
		: 'translate-x-full'}"
>
	<nav class="flex shrink-0 flex-col px-5 pt-3 pb-2 sm:px-8">
		{#each mainNav as item}
			<a
				href={item.href}
				class="border-b border-border-light py-3 text-xl tracking-wide text-primary transition-colors duration-300 hover:text-secondary"
				style="font-family: var(--font-heading);"
				onclick={closeMenu}
			>
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Header"
					scope="Header"
					path={['links', mainNav.indexOf(item), 'label']}
					fallback={item.label}
					label="Текст меню"
					defaults={{ links: mainNav }}
					richText={false}
				/>
			</a>
		{/each}
	</nav>

	<div class="mt-2 flex shrink-0 flex-col px-5 sm:px-8">
		{#each topLinks as link}
			<a
				href={link.href}
				class="inline-flex min-h-11 items-center text-sm text-secondary transition-colors duration-300 hover:text-primary"
				onclick={closeMenu}
			>
				{link.label}
			</a>
		{/each}
	</div>

	<div class="shrink-0 px-5 pt-4 pb-4 sm:px-8 sm:pt-6">
		<button
			style={buttonStyle}
			class:ds-header-action={!!buttonStyle}
			class="showroom-button flex w-full justify-center items-center gap-3 rounded-md text-sm font-medium"
			type="button"
			data-metrika-goal="layout_header_consultation_open_2"
			data-goal-action="open"
			data-goal-label="Бесплатная консультация"
			onclick={() => {
				closeMenu();
				menuButton.focus({ preventScroll: true });
				if (!isEditable) openPromo2Form('consultation');
			}}
		>
			<span class="relative z-10"
				><ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Header"
					scope="Header"
					path={['ctaText']}
					fallback={ctaText}
					label="Текст меню"
					richText={false}
				/></span
			>
			<svg
				class="showroom-arrow shrink-0" aria-hidden="true"
				fill="none"
				viewBox="0 0 24 24"
				stroke="currentColor"
				stroke-width="2"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					d="M5 19 19 5M6 5h13v13"
				/>
			</svg>
		</button>
	</div>

	<div class="shrink-0 border-t border-border-light px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-4">
		<div class="flex flex-col gap-1">
			{#if phone}
				<a
					href={sitePhoneHref(phone)}
					class="flex min-h-11 min-w-0 items-center gap-2 text-sm wrap-anywhere text-secondary"
				>
					<svg
						class="h-4 w-4 shrink-0"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="1.5"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
						/>
					</svg>
					<span class="min-w-0 wrap-anywhere">{phone}</span>
				</a>
			{/if}
			{#if email}
				<a
					href="mailto:{email}"
					class="flex min-h-11 min-w-0 items-center gap-2 text-sm wrap-anywhere text-secondary"
				>
					<svg
						class="h-4 w-4 shrink-0"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="1.5"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
						/>
					</svg>
					<span class="min-w-0 wrap-anywhere">{email}</span>
				</a>
			{/if}
			<button
				data-metrika-goal="layout_header_open_2"
				data-goal-action="open"
				type="button"
				onclick={() => {
					handleAuthClick();
					closeMenu();
				}}
				class="flex min-h-11 items-center gap-2 text-sm text-secondary transition-colors duration-300 hover:text-primary"
			>
				{$auth.isAuthenticated ? 'Выйти' : 'Войти'}
			</button>
		</div>
	</div>
</div>

{#if showLoginModal}
	<LoginModal onClose={() => (showLoginModal = false)} />
{/if}

{#if $promo2Request && !isEditable}
	{#key $promo2Request}
		<RequestModal
			request={$promo2Request}
			{data}
			{siteName}
			logoUrl={showLogo ? String(data.logoUrl) : ''}
		/>
	{/key}
{/if}

<style>
	.showroom-button {
		position: relative;
		overflow: hidden;
		min-height: 44px;
		padding: 5px 5px 5px 18px;
		letter-spacing: 0.01em;
	}

	.showroom-button:not(.ds-header-action) {
		color: #4a4a4a;
		background: transparent;
		border: 1px solid #999;
	}

	.showroom-arrow {
		position: relative;
		z-index: 10;
		width: 32px;
		height: 32px;
		padding: 8px;
		border-radius: var(--radius-sm);
		background: #4a4a4a;
		color: #fff;
	}

	.showroom-button:focus-visible {
		outline: 2px solid #4a4a4a;
		outline-offset: 3px;
	}

	.showroom-button:not(.ds-header-action):is(:hover, :focus-visible, :active) {
		background: #4a4a4a;
		border-color: #4a4a4a;
		color: #fff;
	}

	.showroom-button:is(:hover, :focus-visible, :active) .showroom-arrow {
		background: #fff;
		color: #4a4a4a;
	}

	@media (prefers-reduced-motion: no-preference) {
		.showroom-button,
		.showroom-arrow {
			transition: background-color 200ms, color 200ms, border-color 200ms, transform 200ms;
		}

		.showroom-button::after {
			content: '';
			position: absolute;
			inset: -2px;
			pointer-events: none;
			z-index: 1;
			background: linear-gradient(
				110deg,
				transparent 22%,
				rgb(74 74 74 / 0.14) 50%,
				transparent 78%
			);
			transform: translateX(-140%);
			opacity: 0;
			animation: showroom-sheen 6s cubic-bezier(0.22, 1, 0.36, 1) 1.5s infinite;
		}

		.showroom-button.ds-header-action::after {
			background: linear-gradient(
				110deg,
				transparent 22%,
				rgb(255 255 255 / 0.28) 50%,
				transparent 78%
			);
		}

		.showroom-arrow {
			animation: showroom-arrow-pulse 6s cubic-bezier(0.22, 1, 0.36, 1) 1.5s infinite;
		}

		.showroom-arrow path {
			animation: showroom-arrow-nudge 6s cubic-bezier(0.22, 1, 0.36, 1) 1.5s infinite;
		}

		.showroom-button:is(:hover, :focus-visible, :active)::after,
		.showroom-button:is(:hover, :focus-visible, :active) .showroom-arrow,
		.showroom-button:is(:hover, :focus-visible, :active) .showroom-arrow path {
			animation: none;
		}

		.showroom-button:hover .showroom-arrow {
			transform: rotate(45deg);
		}
	}

	@keyframes showroom-sheen {
		0%,
		76% {
			transform: translateX(-140%);
			opacity: 0;
		}
		78% {
			transform: translateX(-140%);
			opacity: 1;
		}
		94% {
			transform: translateX(140%);
			opacity: 1;
		}
		96%,
		100% {
			transform: translateX(140%);
			opacity: 0;
		}
	}

	@keyframes showroom-arrow-pulse {
		0%,
		82%,
		96%,
		100% {
			transform: scale(1);
		}
		88% {
			transform: scale(1.07);
		}
	}

	@keyframes showroom-arrow-nudge {
		0%,
		82%,
		97%,
		100% {
			transform: translate(0, 0);
		}
		88% {
			transform: translate(2px, -2px);
		}
		93% {
			transform: translate(-0.5px, 0.5px);
		}
	}

	@media (width < 64rem) {
		.showroom-button {
			position: relative;
			min-height: 50px;
			padding-inline: 46px;
		}

		.showroom-arrow {
			position: absolute;
			right: 8px;
		}
	}

	@media (width < 64rem) {
		/* Блокировка body создаёт отдельный scroll-контейнер и сбивает sticky. */
		:global(html):has(.promo2-header.mobile-menu-open) {
			overflow: hidden;
		}
	}

	@media (min-width: 1024px) {
		.promo2-header {
			transform: translateY(var(--top-bar-offset));
		}
	}
</style>
