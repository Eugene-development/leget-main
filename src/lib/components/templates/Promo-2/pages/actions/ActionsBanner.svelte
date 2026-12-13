<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.8.4.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { blockTheme } from '$lib/utils/block-theme';
	import '../../../Promo-1/theme.css';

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
		await saveComponentData(editContext, 'ActionsBanner', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.2 }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section class="relative z-10" data-p1-theme={blockTheme(data, 'dark')} bind:this={sectionEl}>
	<div class="p2-container mx-auto">
		<div
			class="relative flex min-h-[360px] items-center overflow-hidden opacity-0 transition-all duration-700 lg:min-h-[520px]"
			use:reveal={"animate-scale-in"}
		>
			<ImageFallback
				imagePath={['image']}
				loading="lazy"
				src={String(
					data?.image ||
						'https://storage.yandexcloud.net/leget-main/templates/promo-2/kitchen-actions-banner-2-8-4-1-20261109.webp'
				)}
				alt="Современная кухня с дубовыми фасадами и светлой каменной столешницей"
				class="absolute inset-0 h-full w-full object-cover"
			/>
			<div class="banner-scrim pointer-events-none absolute inset-0" aria-hidden="true"></div>

			<!-- Overlay Content -->
			<div class="relative z-10 w-full p-5 sm:p-8 lg:p-16">
				<div class="max-w-xl">
					<EditableField
						fieldKey="ActionsBanner.eyebrow"
						label="Надпись над заголовком"
						value={editableText(data?.eyebrow, 'Специальное предложение')}
						{isEditable}
						onSave={(v) => saveField('eyebrow', v)}
					>
						{#snippet children(displayValue)}
							<span class="text-[11px] tracking-[0.3em] text-accent uppercase"
								><RichText value={displayValue} /></span
							>
						{/snippet}
					</EditableField>

					<EditableField
						fieldKey="ActionsBanner.title"
						label="Заголовок"
						value={editableText(data?.title, 'Кухня мечты −30%')}
						{isEditable}
						onSave={(v) => saveField('title', v)}
						class="mt-3 block sm:mt-4"
					>
						{#snippet children(displayValue)}
							<h2
								class="p1-title text-section-title"
								style="font-family: var(--font-heading);"
							>
								<RichText value={displayValue} />
							</h2>
						{/snippet}
					</EditableField>

					<EditableField
						fieldKey="ActionsBanner.description"
						label="Описание"
						value={String(data?.description ?? '')}
						{isEditable}
						multiline
						onSave={(v) => saveField('description', v)}
						class="block"
					>
						{#snippet children(displayValue)}
							{#if displayValue || isEditable}
								<p class="p1-body mt-4 max-w-md text-prose">
									<RichText value={displayValue} />
								</p>
							{/if}
						{/snippet}
					</EditableField>

					<div class="mt-6 flex flex-wrap gap-4 sm:mt-8">
						<EditableField
							fieldKey="ActionsBanner.ctaText"
							label="Текст кнопки"
							value={editableText(data?.ctaText, 'Консультация по акции')}
							{isEditable}
							onSave={(v) => saveField('ctaText', v)}
							class="w-full sm:w-auto"
						>
							{#snippet children(displayValue)}
								<button
									class="group inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-sm border border-accent bg-accent px-5 py-3.5 text-center text-xs tracking-[0.15em] text-primary uppercase transition-all duration-300 hover:bg-accent-light sm:w-auto sm:px-7"
									type="button"
									data-metrika-goal="pages_actions_actionsbanner_open"
									data-goal-action="open"
									onclick={() => {
										if (!isEditable)
											openPromo2Form(
												'action-consultation',
												editableText(data?.title, 'Кухня мечты −30%')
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
			</div>
		</div>
	</div>
</section>

<style>
	.banner-scrim {
		background: linear-gradient(
			to right,
			var(--p1-surface) 28%,
			color-mix(in srgb, var(--p1-surface) 88%, transparent) 54%,
			transparent
		);
	}

	@media (width < 64rem) {
		.banner-scrim {
			background: color-mix(in srgb, var(--p1-surface) 90%, transparent);
		}
	}
</style>
