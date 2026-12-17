<script lang="ts">
	import { page } from '$app/state';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 1.8.7.1 — см. docs/architecture/component-articles-map.md
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { revealOnScroll } from './theme';
	import { resolveSitePhone, sitePhoneHref } from '$lib/utils/site-phone';
	import './theme.css';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		sitePhone = null
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
		sitePhone?: string | null;
	} = $props();
	const consultationHref = $derived(
		page.url.pathname === '/installment' &&
			(page.url.hostname === 'novostroy.org' || page.url.hostname === 'www.novostroy.org')
			? '/consultation'
			: '/contact'
	);
	const phone = $derived(resolveSitePhone(sitePhone));
	const phoneHref = $derived(sitePhoneHref(sitePhone));

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'InstallmentCTA', updated);
		data = updated;
	}
</script>

<!--
	Финальный CTA страницы «Рассрочка». Палитра прежняя (violet/indigo), но на
	глубокой подложке: секция закрывает страницу. Без backdrop-blur на анимируемых
	узлах — при активном transform backdrop-filter сэмплит другую подложку и тон
	элемента скачет в конце анимации.
-->
<section class="relative isolate overflow-hidden bg-ink-950 py-section-sm sm:py-section">
	<div class="pointer-events-none absolute inset-0" aria-hidden="true">
		<div class="it-glow absolute -top-32 left-1/2 size-144 -translate-x-1/2 bg-cat-3-500/20"></div>
		<div class="it-glow absolute -right-24 -bottom-40 size-112 bg-cat-4-400/15"></div>
		<div
			class="absolute inset-x-0 top-0 mx-auto h-px w-2/3 bg-linear-to-r from-transparent via-cat-3-400/60 to-transparent"
		></div>
		<div
			class="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-on-dark/10 to-transparent"
		></div>
	</div>

	<div class="relative mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
		<!-- Паспарту с градиентной каймой в 1px -->
		<div
			use:revealOnScroll
			class="it-reveal it-card rounded-4xl bg-linear-to-br from-cat-3-400/40 via-cat-10-300/25 to-cat-4-400/40 p-px shadow-[0_50px_120px_-60px] shadow-cat-3-500/55"
		>
			<div
				class="relative overflow-hidden rounded-[calc(var(--radius-4xl)-1px)] bg-ink-950/85 px-6 py-14 text-center sm:px-12 sm:py-16 lg:px-16"
			>
				<div
					class="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-on-dark/6 to-transparent"
					aria-hidden="true"
				></div>

				<div class="relative">
					<div
						class="it-item mx-auto flex size-16 items-center justify-center rounded-2xl bg-linear-to-br from-cat-3-500 to-cat-4-500 text-on-dark shadow-[0_20px_50px_-20px] ring-1 shadow-cat-3-500/90 ring-on-accent/20"
					>
						<svg
							class="size-8"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							aria-hidden="true"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="1.5"
								d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
							/>
						</svg>
					</div>

					<EditableField
						fieldKey="InstallmentCTA.eyebrow"
						label="Надзаголовок"
						value={editableText(data?.eyebrow, 'Рассрочка и кредит')}
						{isEditable}
						onSave={(v) => saveField('eyebrow', v)}
						class="it-item it-d1 mt-8 block"
					>
						{#snippet children(displayValue)}
							<p
								class="inline-flex items-center gap-3 p1-label text-cat-3-300"
							>
								<span class="h-px w-8 bg-cat-3-400/80" aria-hidden="true"></span>
								<RichText value={displayValue} />
								<span class="h-px w-8 bg-cat-3-400/80" aria-hidden="true"></span>
							</p>
						{/snippet}
					</EditableField>

					<EditableField
						fieldKey="InstallmentCTA.title"
						label="Заголовок"
						value={editableText(data?.title, 'Оформите рассрочку сегодня')}
						{isEditable}
						onSave={(v) => saveField('title', v)}
						class="it-item it-d2 mt-5 block"
					>
						{#snippet children(displayValue)}
							<h2 class="text-section-title text-balance text-on-dark">
								<RichText value={displayValue} />
							</h2>
						{/snippet}
					</EditableField>

					<EditableField
						fieldKey="InstallmentCTA.subtitle"
						label="Подзаголовок"
						value={editableText(
							data?.subtitle,
							'Получите мебель и технику не откладывая покупку — платите комфортными частями'
						)}
						{isEditable}
						multiline
						onSave={(v) => saveField('subtitle', v)}
						class="it-item it-d3 mt-6 block"
					>
						{#snippet children(displayValue)}
							<p class="mx-auto max-w-xl text-prose text-ink-300">
								<RichText value={displayValue} />
							</p>
						{/snippet}
					</EditableField>

					<div
						class="it-item it-d4 mt-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
					>
						<a
							href={consultationHref}
							class="group inline-flex items-center justify-center gap-2.5 rounded-full bg-linear-to-r from-cat-3-500 to-cat-4-500 px-7 py-3.5 text-sm font-semibold text-on-accent shadow-[0_18px_45px_-18px] shadow-cat-3-500/95 transition duration-300 hover:from-cat-3-400 hover:to-cat-4-400 hover:shadow-[0_22px_55px_-16px] hover:shadow-cat-3-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cat-3-300 motion-safe:hover:-translate-y-0.5"
						>
							<EditableField
								fieldKey="InstallmentCTA.buttonText"
								label="Текст кнопки"
								value={editableText(data?.buttonText, 'Консультация')}
								{isEditable}
								onSave={(v) => saveField('buttonText', v)}
								class="inline"
							>
								{#snippet children(displayValue)}
									<RichText value={displayValue} />
								{/snippet}
							</EditableField>
							<span
								class="transition-transform duration-300 group-hover:translate-x-1"
								aria-hidden="true">&rarr;</span
							>
						</a>

						<EditableField
							richText={false}
							fieldKey="InstallmentCTA.phone"
							label="Телефон"
							value={phone}
							isEditable={false}
							onSave={(v) => saveField('phone', v)}
							class="inline-block"
						>
							{#snippet children(displayValue)}
								{#if displayValue}
									<a
										href={phoneHref}
										class="group inline-flex items-center justify-center gap-2.5 rounded-full border border-on-dark/15 bg-on-dark/5 px-7 py-3.5 text-sm font-semibold text-on-dark transition duration-300 hover:border-on-dark/30 hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-on-dark/60 motion-safe:hover:-translate-y-0.5"
									>
										<svg
											class="size-4.5 transition-transform duration-300 group-hover:-rotate-12"
											fill="none"
											viewBox="0 0 24 24"
											stroke="currentColor"
											stroke-width="2"
											aria-hidden="true"
										>
											<path
												stroke-linecap="round"
												stroke-linejoin="round"
												d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
											/>
										</svg>
										{displayValue}
									</a>
								{/if}
							{/snippet}
						</EditableField>
					</div>
				</div>
			</div>
		</div>
	</div>
</section>
