<script lang="ts">
	import { animationsEnabled } from '$lib/motion/promo';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 1.16.5.3 — см. docs/architecture/component-articles-map.md
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { isLightBlock } from '$lib/utils/block-theme';
	import '../../../../theme.css';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: any;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	const isLight = $derived(isLightBlock(data, 'light'));

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'MebelProcess', updated);
		data = updated;
	}

	async function saveStepField(index: number, field: string, value: string) {
		if (!editContext) return;
		const updatedSteps = [...steps];
		updatedSteps[index] = { ...updatedSteps[index], [field]: value };
		const updated = { ...data, steps: updatedSteps };
		await saveComponentData(editContext, 'MebelProcess', updated);
		data = updated;
	}

	// Контракт данных тот же, что у v1: ключи `title` и `steps[{title, desc}]`.
	const steps = $derived(
		data.steps || [
			{ title: 'Консультация', desc: 'Обсуждаем ваши пожелания' },
			{ title: 'Замер', desc: 'Бесплатный выезд специалиста' },
			{ title: 'Проект', desc: '3D-визуализация и расчёт' },
			{ title: 'Договор', desc: 'Отправка проекта в работу' }
		]
	);

	function enter(plan: HTMLElement) {
		const card = plan.parentElement;
		if (
			!card ||
			isEditable ||
			!animationsEnabled(data) ||
			!window.IntersectionObserver ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		)
			return;

		// Ждём почти весь чертёж. Длина описания не влияет на момент запуска.
		const threshold = 0.95;
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.intersectionRatio >= threshold)) return;
				card.classList.replace('waiting', 'drawing');
				observer.disconnect();
			},
			{ threshold }
		);
		card.classList.add('waiting');
		observer.observe(plan);
		return { destroy: () => observer.disconnect() };
	}
</script>

<div class="p1-catalog-container my-section-2xs">
	<section class="studio p1-surface-alt rounded-2xl" data-p1-theme={isLight ? 'light' : 'dark'}>
		<h2 class="p1-title text-section-title text-balance">
			<EditableField
				fieldKey="MebelProcess.title"
				label="Заголовок"
				value={editableText(data.title, 'Как мы работаем')}
				{isEditable}
				inline
				onSave={(v) => saveField('title', v)}
			>
				{#snippet children(val)}
					<RichText value={val} />
				{/snippet}
			</EditableField>
		</h2>
		<ol class="sheets grid gap-3">
			{#each steps as step, i}
				{@const phase = steps.length === 1 ? 3 : Math.round((3 * i) / (steps.length - 1))}
				<li
					class="p1-surface min-w-0 rounded-xl"
					style:--delay="var(--ds-motion-stagger-{Math.min(i + 1, 5)})"
				>
					<div use:enter class="plan p1-title relative">
						<span aria-hidden="true" class="p1-numeric absolute top-0 left-0 text-sm font-semibold"
							>{String(i + 1).padStart(2, '0')}</span
						>
						<svg
							aria-hidden="true"
							viewBox="0 0 200 142"
							fill="none"
							stroke="currentColor"
							stroke-width="1.5"
							stroke-linejoin="round"
							stroke-linecap="round"
						>
							<g opacity=".24" stroke-width=".8" stroke-dasharray="3 4">
								<path d="M12 82l148 40M44 120l142-82M28 34l143 39M50 24v95M150 12v112" />
							</g>
							<g class="trace">
								{#if phase === 0}
									<path
										d="M32 46l86 23 48-27-86-23zM32 46v47l86 23V69m0 47 48-27V42"
										pathLength="1"
									/>
									<path d="M80 19v47l86 23M80 66L32 93" opacity=".4" pathLength="1" />
								{:else}
									<path
										d="M39 88v13l5 1 2-12m60 17v12l5 1 1-13m43-24v12l4-2 1-13"
										fill="currentColor"
										pathLength="1"
									/>
									<path
										d="M32 46l86 23 48-27-86-23z"
										fill="currentColor"
										fill-opacity={phase === 3 ? 0.16 : 0}
										pathLength="1"
									/>
									<path
										d="M118 69l48-27v44l-48 27z"
										fill="currentColor"
										fill-opacity={phase === 3 ? 0.78 : 0.08}
										pathLength="1"
									/>
									<path d="M32 46v44l86 23V69zM75 58v43" pathLength="1" />
									{#if phase === 1}
										<g class="text-brand-500">
											<path
												d="M24 44v44m-4-41 8-6m-8 50 8-6M35 108l79 21m-82-17 6-8m73 29 6-8"
												pathLength="1"
											/>
										</g>
									{:else if phase === 2}
										<path d="M33 68l84 23M75 101l42-24" pathLength="1" />
										<path
											class="text-brand-500"
											d="M17 56l39 10v42L17 98zM62 68l39 11v41l-39-10z"
											fill="var(--p1-surface)"
											pathLength="1"
										/>
									{:else}
										<path
											class="text-brand-500"
											d="M33 47l41 11v42L33 89zM76 59l41 11v42l-41-11z"
											fill="currentColor"
											pathLength="1"
										/>
										<path
											stroke="var(--p1-surface)"
											d="M68 73v9m14-5v9"
											stroke-width="3"
											pathLength="1"
										/>
									{/if}
								{/if}
							</g>
						</svg>
					</div>
					<div class="p1-card-copy">
						<h3 class="p1-title-sub p1-title text-card-title">
							<EditableField
								fieldKey="MebelProcess.steps.{i}.title"
								label="Заголовок этапа"
								value={step.title}
								{isEditable}
								inline
								onSave={(v) => saveStepField(i, 'title', v)}
							>
								{#snippet children(val)}
									<RichText value={val} />
								{/snippet}
							</EditableField>
						</h3>
						<p class="p1-body mt-1.5 text-prose">
							<EditableField
								fieldKey="MebelProcess.steps.{i}.desc"
								label="Описание этапа"
								value={step.desc ?? ''}
								{isEditable}
								inline
								onSave={(v) => saveStepField(i, 'desc', v)}
							>
								{#snippet children(val)}
									<RichText value={val} />
								{/snippet}
							</EditableField>
						</p>
					</div>
				</li>
			{/each}
		</ol>
	</section>
</div>

<style>
	.studio {
		container-type: inline-size;
		padding: clamp(1rem, 3vw, 3rem);
		overflow-wrap: anywhere;
	}
	.sheets {
		margin-top: clamp(1.5rem, 4cqi, 3rem);
	}
	li {
		padding: clamp(1rem, 2cqi, 1.75rem);
	}
	.plan {
		background: radial-gradient(
				circle,
				color-mix(in srgb, currentColor 10%, transparent) 1px,
				transparent 1px
			)
			center / 12px 12px;
		margin-bottom: 1.25rem;
	}
	svg {
		width: 100%;
		max-width: 15rem;
		margin: auto;
	}
	@container (min-width:32rem) {
		.sheets {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@container (min-width:56rem) {
		.sheets {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: no-preference) and (min-height: 14rem) {
		li:global(.waiting) {
			opacity: 0;
		}
		li:global(.drawing) {
			animation: rise calc(2 * var(--ds-motion-duration-fast)) var(--ds-motion-ease) var(--delay)
				backwards;
		}
		li:global(.drawing) .trace path {
			animation: sketch calc(2 * var(--ds-motion-duration)) var(--ds-motion-ease) var(--delay)
				backwards;
			stroke-dasharray: 1;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(var(--ds-motion-lift));
		}
	}
	@keyframes sketch {
		from {
			stroke-dashoffset: 1;
			fill-opacity: 0;
		}
	}
</style>
