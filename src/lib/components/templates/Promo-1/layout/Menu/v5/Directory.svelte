<script lang="ts">
	import { page } from '$app/stores';
	import type { CatalogItem } from '../../catalogItems';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import kitchen from './kitchen.webp';
	import atelier from './atelier.webp';
	let {
		data = {},
		mobile = false,
		items,
		catalog,
		editable,
		disabled,
		onToggle,
		close
	}: {
		data?: Record<string, unknown>;
		mobile?: boolean;
		items: CatalogItem[];
		catalog: boolean;
		editable: boolean;
		disabled: string[];
		onToggle: (href: string, enabled: boolean, event: Event) => void;
		close: () => void;
	} = $props();
	const field = $derived(catalog ? 'menuCatalogImage' : 'menuServicesImage');
	const customImage = $derived(data[field]);
	const ready = $derived(items.filter((item) => !item.comingSoon));
	const soon = $derived(items.filter((item) => item.comingSoon));
</script>

<div class="directory" class:mobile>
	<div class="photo">
		<ImageFallback
			class="absolute inset-0 h-full w-full object-cover"
			imageLabel={catalog ? 'Каталог в шапке' : 'Услуги в шапке'}
			imagePath={[field]}
			src={typeof customImage === 'string' ? customImage : catalog ? kitchen : atelier}
			alt=""
			width="1200"
			height="900"
			loading={mobile ? 'lazy' : 'eager'}
		/>
	</div>
	<div class="list">
		{#each ready as item (item.href)}
			{@const enabled = !editable || !disabled.includes(item.href)}
			{@const current = $page.url.pathname === item.href}
			{@const active = current || $page.url.pathname.startsWith(item.href + '/')}
			<div class="row flex items-center">
				<a
					href={enabled ? item.href : undefined}
					role={enabled ? undefined : 'link'}
					aria-disabled={!enabled}
					aria-current={active ? (current ? 'page' : 'location') : undefined}
					data-goal-ignore="Переход по ссылке навигации"
					onclick={() => {
						if (enabled) close();
					}}
					class="entry group"
					class:opacity-50={!enabled}
				>
					<span class="name">{item.label}</span>
					{#if item.desc}<span class="description">{item.desc}</span>{/if}
					{#if !editable}
						<svg
							viewBox="0 0 32 16"
							fill="none"
							stroke="currentColor"
							stroke-width="1"
							aria-hidden="true"
							class="arrow shrink-0 transition-transform motion-safe:group-hover:translate-x-1"
							><path d="M1 8h29m-7-6 7 6-7 6" /></svg
						>
					{/if}
				</a>
				{#if editable}
					<button
						type="button"
						class="grid size-11 shrink-0 cursor-pointer place-items-center"
						role="switch"
						aria-label="Показывать раздел «{item.label}»"
						aria-checked={enabled}
						data-goal-ignore="Настройка видимости раздела сайта"
						onclick={(e) => onToggle(item.href, enabled, e)}
					>
						<span class="w-9 rounded-full p-0.5 {enabled ? 'p1-accent-bg' : 'bg-ink-400'}"
							><span
								class="block size-4 rounded-full bg-surface-raised transition-transform"
								class:translate-x-4={enabled}
							></span></span
						>
					</button>
				{/if}
			</div>
		{:else}{#if !soon.length}
				<p class="p1-muted p-3">Раздел пока пуст</p>{/if}
		{/each}
		{#if soon.length}
			<div class="soon">
				<strong class="mr-4 text-xs font-medium tracking-[.15em] uppercase">Скоро</strong>{soon
					.map((item) => item.label)
					.join(' · ')}
			</div>
		{/if}
	</div>
</div>

<style>
	.directory {
		display: grid;
		grid-template-columns: 1.04fr 1fr;
		gap: clamp(3rem, 6vw, 7.5rem);
		color: var(--ds-ink-950);
	}
	.list {
		grid-area: 1/1;
		align-self: center;
		min-width: 0;
	}
	.photo {
		position: relative;
		min-height: clamp(22rem, 31vw, 30rem);
		overflow: hidden;
		background: var(--ds-color-surface-warm);
	}
	.entry {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex: 1;
		gap: 1rem;
		min-height: clamp(3.65rem, 4.8vw, 5rem);
		padding-block: 0.5rem;
		min-width: 0;
	}
	.row + .row,
	.soon {
		border-top: 1px solid var(--atelier-rule);
	}
	.name {
		font: 500 clamp(1.6rem, 2.25vw, 2.25rem)/1.08 var(--ds-font-heading);
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
	}
	.arrow {
		width: 1.8rem;
		color: var(--atelier-bronze);
	}
	.description {
		position: absolute;
		clip-path: inset(50%);
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	.entry[href]:is(:hover, :focus-visible, [aria-current]) .name {
		color: var(--atelier-bronze);
	}
	.soon {
		padding-top: 1.35rem;
		font-size: 0.85rem;
		color: var(--ds-ink-600);
	}
	.mobile {
		display: block;
	}
	.mobile .photo {
		min-height: 0;
		height: clamp(7rem, 34vw, 12rem);
		margin: 0.3rem 0 0.45rem;
	}
	.mobile .name {
		font: 400 1rem/1.35 var(--ds-font-body);
		letter-spacing: normal;
	}
	.mobile .entry {
		min-height: 2.9rem;
	}
	.mobile .arrow {
		width: 1.35rem;
	}
	.mobile .soon {
		padding-top: 0.75rem;
		font-size: 0.78rem;
	}
</style>
