<script lang="ts">
	// Артикул: 1.М.1.4 — см. docs/architecture/component-articles-map.md
	import { page } from '$app/stores';
	import { fly } from 'svelte/transition';
	import { createMenuMotion } from '../motion.svelte';
	import Directory from './Directory.svelte';
	import { tick, onDestroy } from 'svelte';
	import type { CatalogItem } from '../../catalogItems';
	import type { ServiceItem } from '../../serviceItems';
	import '../../../theme.css';

	let {
		links = [],
		visibleCatalogItems = [],
		visibleServiceItems = [],
		disabledRubrics = [],
		disabledServices = [],
		isEditable = false,
		onToggleRubric,
		onToggleService
	}: {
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
	const motion = createMenuMotion();
	let open = $state<MenuKind | null>(null);
	let pinned = $state(false);
	let nav: HTMLElement;
	let trigger: HTMLButtonElement | undefined;
	let timer: ReturnType<typeof setTimeout>;
	const id = $props.id();
	function cancel() {
		clearTimeout(timer);
	}
	onDestroy(cancel);
	function close() {
		cancel();
		open = null;
		pinned = false;
	}
	function enter(e: PointerEvent, kind: MenuKind) {
		if (e.pointerType !== 'mouse' || pinned) return;
		cancel();
		trigger = e.currentTarget as HTMLButtonElement;
		open = kind;
	}
	function leave() {
		if (!pinned) timer = setTimeout(close, 180);
	}
	function toggle(kind: MenuKind, button: HTMLButtonElement) {
		cancel();
		if (open === kind && pinned) {
			close();
			return;
		}
		open = kind;
		trigger = button;
		pinned = true;
	}
	async function down(event: KeyboardEvent, kind: MenuKind) {
		if (event.key !== 'ArrowDown') return;
		event.preventDefault();
		cancel();
		pinned = true;
		trigger = event.currentTarget as HTMLButtonElement;
		open = kind;
		await tick();
		document
			.getElementById(id + kind)
			?.querySelector<HTMLElement>('a,button')
			?.focus();
	}
	function outside(e: Event) {
		if (open && !nav.contains(e.target as Node)) close();
	}
	function escape(e: KeyboardEvent) {
		if (open && e.key === 'Escape') {
			if (nav.contains(document.activeElement)) trigger?.focus();
			close();
		}
	}

	// Шапка асимметрична. Удерживаем панель внутри окна даже с длинным логотипом.
	function position(node: HTMLElement) {
		function measure() {
			const box = nav.getBoundingClientRect();
			const width = node.offsetWidth;
			const left = Math.max(
				16,
				Math.min(box.left + (box.width - width) / 2, window.innerWidth - width - 16)
			);
			node.style.left = left - box.left + 'px';
			if (!box.width) {
				close();
				return;
			}
			node.style.maxHeight = Math.max(0, window.innerHeight - box.bottom - 12) + 'px';
		}
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(nav);
		observer.observe(nav.closest('header') ?? nav);
		window.addEventListener('resize', measure);
		window.addEventListener('scroll', measure, { passive: true });
		return {
			destroy() {
				observer.disconnect();
				window.removeEventListener('resize', measure);
				window.removeEventListener('scroll', measure);
			}
		};
	}
</script>

<svelte:window onpointerdown={outside} onfocusin={outside} onkeydown={escape} />
<nav
	bind:this={nav}
	aria-label="Основная навигация"
	data-p1-theme="light"
	class="relative flex flex-wrap items-center justify-center gap-1 text-sm font-semibold 2xl:gap-2 2xl:text-base"
>
	{#each links as link}
		{@const kind =
			link.label === 'Каталог' ? 'catalog' : link.label === 'Услуги' ? 'services' : null}
		{#if kind}
			{@const catalog = kind === 'catalog'}
			{@const items = catalog ? visibleCatalogItems : visibleServiceItems}
			{@const active = items.some(
				(item) => $page.url.pathname === item.href || $page.url.pathname.startsWith(item.href + '/')
			)}
			<div
				role="group"
				onpointerenter={cancel}
				onpointerleave={leave}
				onfocusout={(e) => {
					if (
						open === kind &&
						e.relatedTarget &&
						!e.currentTarget.contains(e.relatedTarget as Node)
					)
						close();
				}}
			>
				<button
					type="button"
					aria-expanded={open === kind}
					aria-controls={open === kind ? id + kind : undefined}
					data-goal-ignore="Раскрытие навигации"
					onpointerenter={(e) => enter(e, kind)}
					onclick={(e) => toggle(kind, e.currentTarget)}
					onkeydown={(e) => down(e, kind)}
					class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2.5 transition-colors 2xl:px-4 {catalog
						? 'bg-ink-950 text-on-dark hover:bg-ink-800'
						: active || open === kind
							? 'p1-accent bg-brand-500/10'
							: 'p1-title hover:bg-ink-100'}"
				>
					{#if catalog}
						<svg
							viewBox="0 0 20 20"
							fill="none"
							stroke="currentColor"
							stroke-width="var(--ds-icon-stroke)"
							class="size-4"
							aria-hidden="true"
							><path
								stroke-linejoin="round"
								d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"
							/></svg
						>
					{/if}
					{link.label}
					<svg
						viewBox="0 0 20 20"
						fill="none"
						stroke="currentColor"
						stroke-width="var(--ds-icon-stroke-bold)"
						class="size-4 transition-transform motion-reduce:transition-none"
						class:rotate-180={open === kind}
						aria-hidden="true"><path d="m5 8 5 5 5-5" /></svg
					>
				</button>
				{#if open === kind}
					<div
						id={id + kind}
						use:position
						in:fly={{ y: -5, duration: motion.enterDuration }}
						class="absolute top-full z-50 flex w-[min(50rem,calc(100vw-2rem))] flex-col pt-4"
					>
						<div
							class="p1-overlay p1-border overflow-y-auto overscroll-contain rounded-2xl border p-3 text-base font-normal shadow-xl shadow-ink-950/15"
						>
							<Directory
								{items}
								editable={isEditable}
								disabled={catalog ? disabledRubrics : disabledServices}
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
				aria-current={$page.url.pathname === link.href ? 'page' : undefined}
				data-goal-ignore="Закрытие меню при переходе по ссылке"
				onclick={close}
				class="flex min-h-11 items-center rounded-xl px-2 transition-colors hover:bg-ink-100 2xl:px-3 {$page
					.url.pathname === link.href
					? 'p1-accent'
					: 'p1-title p1-accent-hover'}">{link.label}</a
			>
		{/if}
	{/each}
</nav>
