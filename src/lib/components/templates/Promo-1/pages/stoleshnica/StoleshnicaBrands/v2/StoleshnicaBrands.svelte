<script lang="ts">
	// Артикул: 1.19.8.2 — см. docs/architecture/component-articles-map.md
	import { getContext } from 'svelte';
	import {
		animationsEnabled,
		PROMO_MOTION_CONTEXT,
		type PromoMotionContext
	} from '$lib/motion/promo';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { editableText } from '$lib/utils/editable-text';
	import { saveComponentData } from '$lib/utils/page-edit';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import EditableField from '$lib/components/EditableField.svelte';
	import CatalogBrandLogo from '../../../_shared/CatalogBrandLogo.svelte';
	import AddCountertopBrand from '../../AddCountertopBrand.svelte';
	import { revealSample } from '../../revealSample';
	import '../../../../theme.css';

	type Brand = {
		id?: string;
		href: string;
		logo?: string | null;
		title?: string;
		value?: string;
		name?: string;
		materialSlug?: string;
		materialTitle?: string;
		is_enabled?: boolean;
	};
	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const motion = getContext<PromoMotionContext | undefined>(PROMO_MOTION_CONTEXT);
	const animate = $derived(
		!isEditable &&
			animationsEnabled(data) &&
			(!motion?.supported || (motion.enabled && !motion.editable))
	);
	const pageSize = 12;
	let material = $state('');
	let query = $state('');
	let limit = $state(pageSize);
	const categories = $derived(Array.isArray(data.categories) ? data.categories : []);
	const source: Brand[] = $derived(Array.isArray(data.brands) ? data.brands : []);
	const brands = $derived(
		source
			.filter((b) => isEditable || b.is_enabled !== false)
			.map((b) => ({
				...b,
				label: b.title || b.value || b.name || b.href,
				key: b.materialSlug || b.materialTitle || ''
			}))
			.sort((a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true }))
	);
	const needle = $derived(query.trim().toLowerCase());
	const matches = $derived(brands.filter((b) => b.label.toLowerCase().includes(needle)));
	const filters = $derived.by(() => {
		const options = new Map<string, { key: string; title: string; count: number }>();
		for (const b of brands) {
			if (b.key && !options.has(b.key))
				options.set(b.key, { key: b.key, title: b.materialTitle || b.key, count: 0 });
		}
		for (const b of matches) {
			const option = options.get(b.key);
			if (option) option.count++;
		}
		return [{ key: '', title: 'Все материалы', count: matches.length }, ...options.values()];
	});
	const active = $derived(filters.some((f) => f.key === material) ? material : '');
	const results = $derived(matches.filter((b) => !active || b.key === active));

	function reset() {
		material = '';
		query = '';
		limit = pageSize;
	}
	function added(ids: string[]) {
		reset();
		const first = brands.findIndex((b) => b.id && ids.includes(b.id));
		limit = Math.max(pageSize, first + 1);
	}
	async function save(title: string) {
		if (!editContext) return;
		const updated = { ...data, title };
		await saveComponentData(editContext, 'StoleshnicaBrands', updated);
		data = updated;
	}
</script>

{#if brands.length || isEditable}
	<div class="p1-catalog-container my-section-2xs">
		<section
			class="directory p1-surface p1-title rounded-2xl"
			class:animate
			data-p1-theme={isLightBlock(data, 'light') ? 'light' : 'dark'}
		>
			<div class="flex flex-wrap items-center justify-between gap-4">
				<h2 class="text-section-title text-balance">
					<EditableField
						fieldKey="StoleshnicaBrands.title"
						label="Заголовок"
						value={editableText(data.title, 'Бренды столешниц')}
						{isEditable}
						inline
						richText={false}
						onSave={save}
					>
						{#snippet children(value)}{value}{/snippet}
					</EditableField>
				</h2>
				{#if isEditable && editContext}
					<AddCountertopBrand
						licenseId={editContext.licenseId}
						materials={categories}
						initialSlug={active}
						onAdded={added}
					/>
				{/if}
			</div>
			{#if brands.length}
				<div class="toolbar mt-6 flex flex-wrap items-center gap-3">
					<label
						class="p1-border flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border px-4 focus-within:outline-2 focus-within:outline-link-500"
					>
						<svg
							class="p1-muted shrink-0"
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.8"
							aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg
						>
						<input
							type="search"
							aria-label="Поиск по названию бренда"
							placeholder="Найти бренд"
							class="min-w-0 flex-1 appearance-none border-0 bg-transparent text-base outline-none"
							bind:value={query}
							oninput={() => (limit = pageSize)}
						/>
					</label>
					<span class="p1-body text-sm tabular-nums" aria-live="polite"
						>Найдено {results.length} из {brands.length}</span
					>
				</div>
				{#if filters.length > 1}
					<label class="picker mt-3">
						<span class="sr-only">Материал столешницы</span>
						<select
							class="p1-surface p1-title p1-border min-h-12 w-full rounded-xl border px-3 text-base"
							value={active}
							onchange={(e) => {
								material = e.currentTarget.value;
								limit = pageSize;
							}}
							data-metrika-goal="countertop_brands_material"
							data-goal-action="interact"
							data-goal-label="Фильтр каталога по материалу"
						>
							{#each filters as option (option.key)}
								<option value={option.key}>{option.title} ({option.count})</option>
							{/each}
						</select>
					</label>
					<div role="group" aria-label="Материал столешницы" class="mt-4 flex flex-wrap gap-2">
						{#each filters as option (option.key)}
							<button
								type="button"
								class="chip p1-border flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium"
								aria-pressed={active === option.key}
								onclick={() => {
									material = option.key;
									limit = pageSize;
								}}
								data-metrika-goal="countertop_brands_material"
								data-goal-action="interact"
								data-goal-label="Фильтр каталога по материалу"
								>{option.title}<span class="text-xs tabular-nums opacity-80">{option.count}</span
								></button
							>
						{/each}
					</div>
				{/if}
			{/if}
			{#if results.length}
				<ul class="brands mt-6 grid gap-3">
					{#each results.slice(0, limit) as brand, i (brand.id ?? brand.href)}
						<li use:revealSample={animate} class="min-w-0" style:--delay="{(i % 3) * 0.12}s">
							<a
								href={brand.href}
								data-catalog-link="directory"
								class="p1-surface-alt p1-title relative flex h-full min-h-28 items-center justify-between gap-3 overflow-hidden rounded-xl p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-600"
							>
								<span class="grid min-w-0 gap-2">
									<CatalogBrandLogo src={brand.logo} />
									<strong class="text-lg leading-tight font-semibold">{brand.label}</strong>
									<span class="p1-body text-sm"
										>{brand.materialTitle}{brand.is_enabled === false
											? ' · Материал скрыт'
											: ''}</span
									>
								</span>
								<span class="p1-accent shrink-0 text-xl" aria-hidden="true">↗</span>
							</a>
						</li>
					{/each}
				</ul>
				{#if limit < results.length}
					<button
						type="button"
						class="p1-border mt-5 min-h-12 w-full rounded-xl border font-medium"
						onclick={() => (limit += pageSize)}
						data-metrika-goal="countertop_brands_more"
						data-goal-action="interact"
						data-goal-label="Раскрытие следующей части каталога"
						>Показать ещё {Math.min(pageSize, results.length - limit)}</button
					>
				{/if}
			{:else if brands.length}
				<div class="p1-surface-alt mt-6 rounded-xl p-6 text-center">
					<p>По вашему запросу брендов не найдено</p>
					<button
						type="button"
						class="p1-accent mt-2 min-h-11 underline"
						onclick={reset}
						data-metrika-goal="countertop_brands_reset"
						data-goal-action="interact"
						data-goal-label="Сброс фильтров каталога">Сбросить фильтры</button
					>
				</div>
			{:else}
				<p class="p1-body mt-5">Добавьте первый бренд в каталог столешниц.</p>
			{/if}
		</section>
	</div>
{/if}

<style>
	.directory {
		container-type: inline-size;
		overflow-wrap: anywhere;
		padding: clamp(1rem, 3vw, 2.5rem);
	}
	.brands {
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
	}
	.picker {
		display: none;
	}
	@container (max-width:34rem) {
		.picker {
			display: block;
		}
		[role='group'] {
			display: none;
		}
	}
	.toolbar label {
		flex-basis: 15rem;
	}
	.chip[aria-pressed='true'] {
		background: var(--color-ink-900);
		color: var(--color-on-dark);
		border-color: transparent;
	}
	[data-p1-theme='dark'] .chip[aria-pressed='true'] {
		background: var(--color-surface-raised);
		color: var(--color-ink-900);
	}
	button {
		cursor: pointer;
	}
	.chip:hover,
	.chip:focus-visible,
	a:hover {
		box-shadow: inset 0 0 0 1px currentColor;
	}
	@media (prefers-reduced-motion: no-preference) {
		.animate a,
		.animate .chip {
			transition:
				box-shadow 0.45s,
				background-color 0.35s,
				color 0.35s;
		}
		.animate a .p1-accent {
			transition: transform 0.65s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.animate a:is(:hover, :focus-visible) .p1-accent {
			transform: translate(3px, -3px);
		}
		.animate li:global(.arrived) a {
			animation: enter 1.5s cubic-bezier(0.35, 0, 0.2, 1) var(--delay) backwards;
		}
		.animate li:global(.waiting) a {
			opacity: 0.7;
			transform: translateY(0.6rem);
		}
		@keyframes enter {
			from {
				opacity: 0.7;
				transform: translateY(0.6rem);
			}
		}
	}
</style>
