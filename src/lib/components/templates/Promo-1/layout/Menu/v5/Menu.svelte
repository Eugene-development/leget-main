<script lang="ts">
	import { page } from '$app/stores';
	import { tick } from 'svelte';
	import { fly } from 'svelte/transition';
	import { createMenuMotion } from '../motion.svelte';
	import type { CatalogItem } from '../../catalogItems';
	import type { ServiceItem } from '../../serviceItems';
	import '../../../theme.css';

	// 1.М.1.5 · Интерьерное ателье
	import Directory from './Directory.svelte';
	let {
		data = {},
		links = [],
		visibleCatalogItems = [],
		visibleServiceItems = [],
		disabledRubrics = [],
		disabledServices = [],
		isEditable = false,
		onToggleRubric,
		onToggleService
	}: {
		data?: Record<string, unknown>;
		links: { href: string; label: string }[];
		visibleCatalogItems: CatalogItem[];
		visibleServiceItems: ServiceItem[];
		disabledRubrics: string[];
		disabledServices: string[];
		isEditable?: boolean;
		onToggleRubric: (href: string, currentEnabled: boolean, e: Event) => void;
		onToggleService: (href: string, currentEnabled: boolean, e: Event) => void;
	} = $props();

	type MenuKind = 'catalog' | 'services';

	const uid = $props.id();
	const motion = createMenuMotion();
	let rootEl = $state<HTMLElement | null>(null);
	let openMenu = $state<MenuKind | null>(null);
	let openedBy = $state<'hover' | 'intent' | null>(null);

	let triggerEls = $state<Partial<Record<MenuKind, HTMLButtonElement>>>({});

	function kindOf(link: { href: string; label: string }): MenuKind | null {
		if (link.href === '/catalog' || link.label === 'Каталог') return 'catalog';
		if (link.href === '/services' || link.label === 'Услуги') return 'services';
		return null;
	}

	function matches(href: string) {
		return (
			$page.url.pathname === href || (href !== '/' && $page.url.pathname.startsWith(`${href}/`))
		);
	}

	function isCurrent(link: { href: string; label: string }) {
		const kind = kindOf(link);
		if (matches(link.href)) return true;
		return kind === 'catalog'
			? visibleCatalogItems.some((item) => matches(item.href))
			: kind === 'services' && visibleServiceItems.some((item) => matches(item.href));
	}

	function close(refocus: MenuKind | null = null) {
		openMenu = null;
		openedBy = null;

		if (refocus) triggerEls[refocus]?.focus();
	}

	function toggle(kind: MenuKind) {
		if (openMenu === kind && openedBy === 'intent') return close();
		openMenu = kind;
		openedBy = 'intent';
	}

	function enter(kind: MenuKind, event: PointerEvent) {
		if (event.pointerType !== 'mouse' || openedBy === 'intent') return;
		openMenu = kind;
		openedBy = 'hover';
	}

	function leave() {
		if (openedBy !== 'hover') return;
		openMenu = null;
		openedBy = null;
	}

	async function onTriggerKeydown(event: KeyboardEvent, kind: MenuKind) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		openMenu = kind;
		openedBy = 'intent';
		await tick();
		const items = rootEl?.querySelectorAll<HTMLElement>(
			`[data-panel="${kind}"] a[href], [data-panel="${kind}"] button`
		);
		(event.key === 'ArrowUp' ? items?.[items.length - 1] : items?.[0])?.focus();
	}

	function onFocusOut(event: FocusEvent) {
		if (
			event.relatedTarget instanceof Node &&
			!(event.currentTarget as HTMLElement).contains(event.relatedTarget)
		)
			close();
	}

	$effect(() => {
		if (!openMenu) return;
		const opened = openMenu;
		const onPointerDown = (event: PointerEvent) => {
			if (rootEl && !rootEl.contains(event.target as Node)) close();
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				close(opened);
			}
		};
		const media = window.matchMedia('(min-width: 64rem)');
		const onResize = () => {
			if (!media.matches) close();
		};
		media.addEventListener('change', onResize);
		window.addEventListener('pointerdown', onPointerDown);
		window.addEventListener('keydown', onKey);
		return () => {
			media.removeEventListener('change', onResize);
			window.removeEventListener('pointerdown', onPointerDown);
			window.removeEventListener('keydown', onKey);
		};
	});

	$effect(() => {
		$page.url.pathname;
		openMenu = null;
		openedBy = null;
	});
</script>

<nav
	bind:this={rootEl}
	aria-label="Основная навигация"
	data-p1-theme="light"
	class="flex flex-wrap items-center justify-center"
>
	{#each links as link}
		{@const kind = kindOf(link)}
		{@const active = openMenu ? kind === openMenu : isCurrent(link)}
		{#if kind}
			<div
				role="group"
				onpointerenter={(event) => enter(kind, event)}
				onpointerleave={leave}
				onfocusout={onFocusOut}
			>
				<button
					bind:this={triggerEls[kind]}
					type="button"
					class="tab"
					class:active
					aria-expanded={openMenu === kind}
					aria-controls={openMenu === kind ? uid + '-' + kind : undefined}
					data-goal-ignore="Раскрытие навигации сайта"
					onclick={() => toggle(kind)}
					onkeydown={(event) => onTriggerKeydown(event, kind)}
				>
					{link.label}
					<svg
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						stroke-width="1.2"
						class="size-3.5 transition-transform motion-reduce:transition-none"
						class:rotate-180={openMenu === kind}
						aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg
					>
				</button>
				{#if openMenu === kind}
					{@const catalog = kind === 'catalog'}
					<div class="absolute inset-x-0 bottom-0 h-3" aria-hidden="true"></div>
					<div
						id="{uid}-{kind}"
						data-panel={kind}
						class="panel absolute inset-x-0 top-full z-50 overflow-y-auto overscroll-contain shadow-xl shadow-ink-950/10"
						in:fly={{ y: -5, duration: motion.enterDuration }}
					>
						<div class="mx-auto max-w-[90rem] px-12 py-9 xl:px-20 xl:py-12">
							<Directory
								{data}
								{catalog}
								items={catalog ? visibleCatalogItems : visibleServiceItems}
								disabled={catalog ? disabledRubrics : disabledServices}
								editable={isEditable}
								onToggle={catalog ? onToggleRubric : onToggleService}
								{close}
							/>
						</div>
					</div>
				{/if}
			</div>
		{:else}
			<a
				href={link.href}
				class="tab"
				class:active
				aria-current={isCurrent(link) ? 'page' : undefined}
				data-goal-ignore="Переход по ссылке навигации"
				onclick={() => close()}>{link.label}</a
			>
		{/if}
	{/each}
</nav>

<style>
	.tab {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.5rem;
		padding-inline: clamp(0.65rem, 1.3vw, 1.75rem);
		cursor: pointer;
		font-size: clamp(0.71rem, 0.92vw, 0.85rem);
		letter-spacing: 0.13em;
		text-transform: uppercase;
		font-weight: 500;
		color: var(--ds-ink-950);
	}
	.tab::after {
		content: '';
		position: absolute;
		inset: auto 15% 0;
		height: 1px;
		background: var(--atelier-bronze);
		transform: scaleX(0);
		transition: transform var(--ds-motion-duration-ui);
	}
	.tab:is(:hover, .active, :focus-visible)::after {
		transform: scaleX(1);
	}
	.tab:focus-visible {
		outline: 1px solid var(--atelier-bronze);
		outline-offset: -3px;
	}
	.tab svg {
		color: var(--atelier-bronze);
	}
	.panel {
		background: var(--atelier-paper, var(--ds-surface-raised));
		border-top: 1px solid var(--atelier-rule);
		max-height: calc(100dvh - 10rem);
	}
	@media (prefers-reduced-motion: reduce) {
		.tab::after {
			transition: none;
		}
	}
</style>
