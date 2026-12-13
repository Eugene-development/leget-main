<script lang="ts">
	import { page } from '$app/stores';
	import type { CatalogItem } from '../../catalogItems';
	import { iconPath } from '../icons';

	let {
		items,
		disabled,
		editable,
		onToggle,
		close
	}: {
		items: CatalogItem[];
		disabled: string[];
		editable: boolean;
		onToggle: (href: string, enabled: boolean, event: Event) => void;
		close: () => void;
	} = $props();

	const available = $derived(items.filter((item) => !item.comingSoon));
	const upcoming = $derived(items.filter((item) => item.comingSoon));

	// Рисунки в координатах 40×40. У столешниц и зеркал общий ключ surface.
	const drawings: Record<string, string> = {
		'/mebel':
			'M7 18v-6a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v6M20 8v14M10 23q10-2 20 0M10 25v-5a3 3 0 0 0-6 0v7q0 3 3 3h26q3 0 3-3v-7a3 3 0 0 0-6 0v5M9 30v3m22-3v3',
		'/stoleshnica':
			'M3 15 24 6l13 6-21 10zM3 15v4l13 7 21-10v-4M16 22v4M7 21v7l9 5 17-8v-7M16 26v7m9-11v7M13 16l8-4 6 2-8 4z',
		'/bytovaya-tehnika':
			'M9 4h22q2 0 2 2v28q0 2-2 2H9q-2 0-2-2V6q0-2 2-2ZM7 13h26M12 8.5h.5m15 0h.5M18 8.5h4M12 18h16v13H12zM16 21h8M16 27h8',
		'/santehnika':
			'M6 22h28v2q0 8-8 8H14q-8 0-8-8zM10 22V11a6 6 0 0 1 12 0v2h-4v-2a2 2 0 0 0-4 0v11M20 16v2M27 22v-5h5v5M12 32v3m16-3v3',
		'/furnitura': 'M6 10h28v21H6zM6 20h28M16 14v2h8v-2m-8 11v2h8v-2M4 7h32M9 31v3m22-3v3',
		'/steklo-i-zerkala':
			'M8 34V16a12 12 0 0 1 24 0v18zM12 34V16a8 8 0 0 1 16 0v18M17 20l5-5m-4 11 6-6',
		'/consultation': 'M5 8h24v17H16l-7 6v-6H5zM29 15h6v15h-4v5l-7-5h-5M11 14h12m-12 5h7',
		'/design-project': 'M5 5h30v30H5zM5 20h12V5m0 15v6m0 6v3m9-30v11h9M10 10h3v5h-3zM23 23h7v7h-7z',
		'/measurement': 'M4 26 26 4l10 10-22 22zM10 20l5 5m0-10 3 3m2-8 5 5',
		'/furniture-project':
			'M6 12 21 5l13 6-15 8zM6 12v17l13 7 15-8V11M19 19v17M26 16v16M22 24v4m7-7v4M6 21l13 7',
		'/assembly': 'M27 5a9 9 0 0 0-10 12L5 29a4 4 0 0 0 6 6l12-12A9 9 0 0 0 35 12l-6 6-7-7zM9 31h.1'
	};
</script>

{#if available.length}
	<div class="grid md:grid-cols-2 md:gap-x-3 md:gap-y-1">
		{#each available as item (item.href)}
			{@const enabled = !editable || !disabled.includes(item.href)}
			{@const current = $page.url.pathname === item.href}
			{@const active = current || $page.url.pathname.startsWith(item.href + '/')}
			<div class="flex items-center rounded-xl {active && enabled ? 'bg-brand-500/10' : ''}">
				{#snippet content()}
					<svg
						class="size-8 shrink-0 md:size-10"
						fill="none"
						stroke="currentColor"
						stroke-width="var(--ds-icon-stroke)"
						stroke-linejoin="round"
						stroke-linecap="round"
						viewBox={drawings[item.href] ? '0 0 40 40' : '0 0 24 24'}
						aria-hidden="true"><path d={drawings[item.href] ?? iconPath(item.icon)} /></svg
					>
					<span class="min-w-0 flex-1 [overflow-wrap:anywhere]">
						<span class="block leading-tight font-semibold">{item.label}</span>
						{#if item.desc}<span class="mt-1 hidden text-sm leading-snug text-ink-600 md:block"
								>{item.desc}</span
							>{/if}
					</span>
				{/snippet}
				{#if enabled}
					<a
						href={item.href}
						data-goal-ignore="Закрытие меню при переходе по ссылке"
						onclick={close}
						aria-current={current ? 'page' : active ? 'location' : undefined}
						class="group flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-brand-500/10 focus-visible:outline-2 focus-visible:outline-[var(--p1-accent)] md:gap-4 md:p-4 {active
							? 'p1-accent'
							: 'p1-title p1-accent-hover'}"
					>
						{@render content()}
						{#if !editable}
							<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="var(--ds-icon-stroke)"
								class="size-4 shrink-0 opacity-50 transition-transform motion-safe:group-hover:translate-x-1 md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100"
								aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg
							>
						{/if}
					</a>
				{:else}
					<div
						class="p1-muted flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2 py-2 md:gap-4 md:p-4"
					>
						{@render content()}
					</div>
				{/if}
				{#if editable}
					<button
						type="button"
						role="switch"
						aria-checked={enabled}
						aria-label={item.label}
						title={enabled ? 'Скрыть' : 'Показать'}
						data-goal-ignore="Видимость пункта в редакторе"
						onclick={(e) => onToggle(item.href, enabled, e)}
						class="grid size-12 shrink-0 cursor-pointer place-items-center"
					>
						<span class="block w-9 rounded-full p-0.5 {enabled ? 'p1-accent-bg' : 'bg-ink-400'}"
							><span
								class="block size-4 rounded-full bg-surface-raised transition-transform"
								class:translate-x-4={enabled}
							></span></span
						>
					</button>
				{/if}
			</div>
		{/each}
	</div>
{:else if !upcoming.length}
	<p class="p1-muted p-4">Раздел пока пуст</p>
{/if}
{#if upcoming.length}
	<div
		class="p1-border mt-2 flex flex-wrap items-baseline gap-x-3 border-t px-2 pt-3 pb-2 text-sm text-ink-600 md:px-4"
	>
		<span class="p1-body font-semibold">Скоро</span>
		<span>{upcoming.map((item) => item.label).join(' · ')}</span>
	</div>
{/if}
