<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.8.2.1 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import { promotionDeadline } from '$lib/promotions/time';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'ActionsTimer', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;
	let timeLeft = $state({ days: 0, hours: 0, minutes: 0, seconds: 0 });
	let timerInterval: ReturnType<typeof setInterval>;

	function calcTimeLeft() {
		const target = promotionDeadline(data, true);
		const diff = target === null ? 0 : target - Date.now();
		if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
		return {
			days: Math.floor(diff / (1000 * 60 * 60 * 24)),
			hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
			minutes: Math.floor((diff / (1000 * 60)) % 60),
			seconds: Math.floor((diff / 1000) % 60)
		};
	}

	function pad(n: number) {
		return String(n).padStart(2, '0');
	}

	onMount(() => {
		timeLeft = calcTimeLeft();
		timerInterval = setInterval(() => {
			timeLeft = calcTimeLeft();
		}, 1000);

		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.25 }
		);
		if (sectionEl) observer.observe(sectionEl);

		return () => {
			observer.disconnect();
			clearInterval(timerInterval);
		};
	});
</script>

<section class="relative bg-surface py-14 lg:pt-24 lg:pb-32" bind:this={sectionEl}>
	<div class="p2-container mx-auto">
		<div
			class="relative flex flex-col items-center gap-10 opacity-0 transition-all duration-700 lg:flex-row lg:justify-between lg:gap-24"
			use:reveal={"animate-fade-up"}
		>
			<!-- Text content -->
			<div class="flex-1 text-center lg:text-left">
				<div class="mb-6 flex justify-center lg:justify-start">
					<span
						class="inline-flex items-center gap-2 border border-secondary/30 bg-transparent px-4 py-2 text-[10px] tracking-[0.3em] text-secondary uppercase"
					>
						<span class="h-1.5 w-1.5 rounded-full bg-secondary"></span>
						<EditableField
							fieldKey="ActionsTimer.badge"
							label="Бейдж"
							value={editableText(data?.badge, 'Главные акции сезона')}
							{isEditable}
							onSave={(v) => saveField('badge', v)}
						>
							{#snippet children(displayValue)}<RichText value={displayValue} />{/snippet}
						</EditableField>
					</span>
				</div>

				<EditableField
					fieldKey="ActionsTimer.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Сезонные акции')}
					{isEditable}
					onSave={(v) => saveField('heading', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="text-section-title text-primary"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="ActionsTimer.description"
					label="Описание"
					value={editableText(data?.description, 'Успейте оформить заказ до окончания акции')}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mx-auto mt-6 max-w-md text-prose text-secondary lg:mx-0">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>

				<div class="mt-8 sm:mt-10">
					<EditableField
						fieldKey="ActionsTimer.ctaText"
						label="Текст кнопки"
						value={editableText(data?.ctaText, 'Консультация по акциям')}
						{isEditable}
						onSave={(v) => saveField('ctaText', v)}
						class="inline-block w-full sm:w-auto"
					>
						{#snippet children(displayValue)}
							<button
								class="group inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-sm bg-primary px-5 py-4 text-center text-xs tracking-[0.15em] text-white uppercase transition-all duration-500 hover:bg-secondary sm:w-auto sm:px-8"
								type="button"
								data-metrika-goal="pages_actions_actionstimer_open"
								data-goal-action="open"
								onclick={() => {
									if (!isEditable)
										openPromo2Form(
											'action-consultation',
											editableText(data?.heading, 'Сезонные акции')
										);
								}}
							>
								<RichText value={displayValue} />
								<svg
									class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									stroke-width="1.5"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
									/>
								</svg>
							</button>
						{/snippet}
					</EditableField>
				</div>
			</div>

			<!-- Timer display -->
			<div class="grid w-full max-w-sm grid-cols-4 gap-2 sm:flex sm:w-auto sm:max-w-none sm:items-center sm:justify-center sm:gap-4 lg:justify-end lg:gap-6">
				{#each [{ v: timeLeft.days, l: 'Дней' }, { v: timeLeft.hours, l: 'Часов' }, { v: timeLeft.minutes, l: 'Минут' }, { v: timeLeft.seconds, l: 'Секунд' }] as unit, i}
					<div class="flex min-w-0 flex-col items-center gap-1.5 sm:w-[90px] sm:gap-4 lg:w-[110px]">
						<div
							class="group relative flex aspect-square w-full items-center justify-center border border-border-light bg-white shadow-soft"
						>
							<div
								class="absolute inset-2 border border-border-light/50 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
							></div>
							<span
								class="text-2xl font-light tracking-tighter text-primary tabular-nums sm:text-5xl lg:text-6xl"
								style="font-family: var(--font-heading);"
							>
								{pad(unit.v)}
							</span>
						</div>
						<span class="text-center text-[10px] tracking-[0.1em] text-secondary uppercase sm:tracking-[0.25em]"
							><ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="ActionsTimer"
								path={['copy', 'timeLabels', ['days', 'hours', 'minutes', 'seconds'][i]]}
								fallback={unit.l}
								label="Текст"
							/></span
						>
					</div>
					{#if i < 3}
						<div
							class="hidden flex-col items-center pb-8 text-4xl font-light text-border-medium sm:flex lg:pb-10 lg:text-5xl"
						>
							:
						</div>
					{/if}
				{/each}
			</div>
		</div>
	</div>
</section>
