<script lang="ts">
	// Артикул: 1.19.3.2 — см. docs/architecture/component-articles-map.md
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
	import { revealSample } from '../../revealSample';
	import Sample from '../../MaterialSample.svelte';
	import { defaultRows, type MaterialRow } from '../rows';
	import '../../../../theme.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const motion = getContext<PromoMotionContext | undefined>(PROMO_MOTION_CONTEXT);
	const animate = $derived(
		!isEditable &&
			animationsEnabled(data) &&
			(!motion?.supported || (motion.enabled && !motion.editable))
	);
	const rows: MaterialRow[] = $derived(Array.isArray(data.rows) ? data.rows : defaultRows);
	const fields = ['price', 'strength', 'care'] as const;
	const labels = { price: 'Цена', strength: 'Прочность', care: 'Уход' };
	let marked = $state<number[]>([]);

	async function save(title: string) {
		if (!editContext) return;
		const updated = { ...data, title };
		await saveComponentData(editContext, 'StoleshnicaMaterials', updated);
		data = updated;
	}
</script>

<div class="p1-catalog-container my-section-2xs">
	<section
		class="studio p1-surface-alt rounded-2xl"
		class:animate
		data-p1-theme={isLightBlock(data, 'light') ? 'light' : 'dark'}
	>
		<h2 class="p1-title text-section-title text-balance">
			<EditableField
				fieldKey="StoleshnicaMaterials.title"
				label="Заголовок"
				value={editableText(data.title, 'Сравнение материалов')}
				{isEditable}
				inline
				richText={false}
				onSave={save}
			>
				{#snippet children(value)}{value}{/snippet}
			</EditableField>
		</h2>
		<ul class="mt-6 grid gap-3">
			{#each rows as row, i}
				{@const active = marked.includes(i)}
				<li class="relative min-w-0">
					<div class="p1-surface p1-title relative h-full rounded-xl p-5" class:active>
						<button
							type="button"
							class="p1-accent flex w-full items-center justify-between text-sm font-semibold tabular-nums"
							aria-pressed={active}
							aria-label="Выделить материал — {row.material}"
							data-goal-ignore="Локальное выделение образца для сравнения"
							onclick={() => (marked = active ? marked.filter((n) => n !== i) : [...marked, i])}
						>
							<span>{String(i + 1).padStart(2, '0')}</span>
							<span class="grid size-7 place-items-center rounded-full border">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 16 16"
									stroke="currentColor"
									fill="none"
									stroke-width="1.6"><path d={active ? 'M2 8l4 4 8-8' : 'M2 8h12M8 2v12'} /></svg
								>
							</span>
						</button>
						<div class="frame" use:revealSample={animate}>
							<div class="sample"><Sample material={row.material} /></div>
						</div>
						<h3 class="text-lg leading-tight font-semibold">{row.material}</h3>
						<dl class="mt-4 text-sm">
							{#each fields as field}
								<div class="p1-border flex flex-wrap justify-between gap-x-2 border-t py-2">
									<dt class="p1-body">{labels[field]}</dt>
									<dd class="font-medium">{row[field]}</dd>
								</div>
							{/each}
						</dl>
					</div>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.studio {
		container-type: inline-size;
		padding: clamp(1rem, 3vw, 2.5rem);
		overflow-wrap: anywhere;
	}
	@container (31rem <= width < 47rem) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		li:nth-child(even) {
			--sample-delay: 0.2s;
		}
	}
	@container (min-width:47rem) {
		ul {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		li:nth-child(3n + 2) {
			--sample-delay: 0.2s;
		}
		li:nth-child(3n) {
			--sample-delay: 0.4s;
		}
	}
	button {
		cursor: pointer;
		outline: none;
	}
	button::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: var(--radius-xl);
		z-index: 1;
	}
	button:focus-visible::after,
	.active button::after {
		outline: 2px solid currentColor;
	}
	button:focus-visible::after {
		outline-offset: 4px;
	}
	.frame {
		width: 85%;
		max-width: 16rem;
		margin: 0 auto 1.25rem;
		filter: drop-shadow(0 0.55rem 0.4rem color-mix(in srgb, var(--color-scrim) 17%, transparent));
	}
	.active .sample,
	button:focus-visible + .frame .sample {
		transform: translateY(-8%) rotate(-4deg);
	}
	@media (hover: hover) {
		button:hover + .frame .sample {
			transform: translateY(-8%) rotate(-4deg);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.animate .sample {
			transition: transform 0.65s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.animate .frame:global(.waiting) .sample {
			opacity: 0;
		}
		.animate .frame:global(.arrived) .sample {
			animation: land 1.5s cubic-bezier(0.35, 0, 0.2, 1) var(--sample-delay, 0s) backwards;
		}
		@keyframes land {
			from {
				opacity: 0;
				transform: translateY(-25%) rotate(9deg);
			}
		}
	}
</style>
