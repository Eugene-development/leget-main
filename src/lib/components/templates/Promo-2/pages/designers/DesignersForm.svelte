<script lang="ts">
	import { verifyForm } from '$lib/antibot/human-check';
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.13.5.1 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { createFormSender } from '$lib/utils/form-submission';
	const sendForm = createFormSender('promo2-designers');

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
		await saveComponentData(editContext, 'DesignersForm', updated);
		data = updated;
	}

	let formName = $state('');
	let formType = $state('studio');
	let formPhone = $state('');
	let formEmail = $state('');
	let formSent = $state(false);
	let isSubmitting = $state(false);
	let errorMessage = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (isSubmitting) return;
		isSubmitting = true;
		errorMessage = '';

		try {
			const sourceUrl = typeof window !== 'undefined' ? window.location.href : '';

			await sendForm(
				{
					// Ключ поля — `service_type`, как требует контроллер: `form_type`
					// он не знает, и валидация отклоняла каждую заявку с 422.
					email: formEmail.trim(),
					service_type: 'partnership',
					name: formName.trim(),
					phone: formPhone.replace(/[\s()\-]/g, ''),
					// Тип партнёрства сохраняется в сообщении.
					message: [
						`Тип партнерства: ${formType === 'studio' ? 'Студия' : 'Фрилансер'}`,
						`E-mail: ${formEmail.trim()}`
					]
						.join('\n')
						.slice(0, 2000),
					source_url: sourceUrl
				},
				'service-request',
				e
			);

			formSent = true;
		} catch (err) {
			console.error('DesignersForm submit error:', err);
			errorMessage = 'Не удалось отправить заявку. Пожалуйста, попробуйте позже.';
		} finally {
			isSubmitting = false;
		}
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
			{ threshold: 0.1 }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	bind:this={sectionEl}
	class="relative overflow-hidden bg-primary py-14 md:py-section-sm lg:py-section"
	id="application"
>
	<div
		class="absolute top-0 left-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 border border-white/5"
	></div>
	<div
		class="absolute right-0 bottom-0 h-80 w-80 translate-x-1/3 translate-y-1/3 border border-white/5"
	></div>

	<div class="relative p2-container mx-auto">
		<div class="grid gap-10 md:gap-14 lg:grid-cols-2 lg:gap-24">
			<!-- Left: text -->
			<div
				class="opacity-0 transition-all duration-1000"
				use:reveal={"animate-fade-up"}
				style="animation-duration: calc(var(--ds-motion-duration, 0.8s) * 2)"
			>
				<EditableField
					fieldKey="DesignersForm.label"
					label="Лейбл"
					value={editableText(data?.label, 'Начните сегодня')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<span class="text-[11px] tracking-[0.3em] text-accent uppercase"
							><RichText value={displayValue} /></span
						>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="DesignersForm.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Оставьте заявку — мы позвоним первыми')}
					{isEditable}
					onSave={(v) => saveField('heading', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="mt-4 text-section-title text-white"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="DesignersForm.description"
					label="Описание"
					value={editableText(
						data?.description,
						'Расскажите о себе, и мы предложим наиболее подходящие условия сотрудничества.'
					)}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mt-6 max-w-md text-prose text-white/60">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>

				<ul class="mt-10 space-y-4">
					<li class="flex items-start gap-3">
						<div class="flex h-9 w-9 shrink-0 items-center justify-center border border-white/10">
							<svg
								class="h-4 w-4 text-accent"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
						</div>
						<span class="block pt-1.5 text-sm leading-relaxed text-white/60">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'note1']}
								fallback={'Персональный менеджер свяжется с вами в течение одного рабочего дня'}
								label="Пункт 1"
								multiline
							/>
						</span>
					</li>
					<li class="flex items-start gap-3">
						<div class="flex h-9 w-9 shrink-0 items-center justify-center border border-white/10">
							<svg
								class="h-4 w-4 text-accent"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
						</div>
						<span class="block pt-1.5 text-sm leading-relaxed text-white/60">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'note2']}
								fallback={'Подберём программу сотрудничества для дизайн-студии или частной практики'}
								label="Пункт 2"
								multiline
							/>
						</span>
					</li>
					<li class="flex items-start gap-3">
						<div class="flex h-9 w-9 shrink-0 items-center justify-center border border-white/10">
							<svg
								class="h-4 w-4 text-accent"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
						</div>
						<span class="block pt-1.5 text-sm leading-relaxed text-white/60">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'note3']}
								fallback={'Предоставим образцы материалов, каталоги и 3D-модели для ваших проектов'}
								label="Пункт 3"
								multiline
							/>
						</span>
					</li>
				</ul>
			</div>

			<!-- Right: form -->
			<div
				class="opacity-0 transition-all duration-1000"
				use:reveal={"animate-fade-up"}
				style="animation-duration: calc(var(--ds-motion-duration, 0.8s) * 2); animation-delay: 0.2s"
			>
				{#if !formSent}
					<form use:verifyForm={'promo2-designers'}
						onsubmit={handleSubmit}
						class="border border-white/10 bg-white/5 p-5 backdrop-blur-sm sm:p-8 lg:p-10"
					>
						<h3 class="mb-6 text-card-title text-white" style="font-family: var(--font-heading);">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'formHeading']}
								fallback={'Заявка на партнёрство'}
								label="Заявка на партнёрство"
							/>
						</h3>

						<!-- Type -->
						<div class="mb-6">
							<p class="mb-3 text-[11px] tracking-[0.2em] text-white/40 uppercase">
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'partnerTypeLabel']}
									fallback={'Я работаю как'}
									label="Я работаю как"
									multiline
								/>
							</p>
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<label
									class="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 transition-colors duration-300 {formType ===
									'studio'
										? 'border-accent bg-accent/10'
										: 'border-white/10 hover:border-white/25'}"
								>
									<input type="radio" bind:group={formType} value="studio" class="sr-only" />
									<span
										class="flex h-4 w-4 shrink-0 items-center justify-center border {formType ===
										'studio'
											? 'border-accent'
											: 'border-white/30'}"
									>
										{#if formType === 'studio'}<span class="h-2 w-2 bg-accent"></span>{/if}
									</span>
									<span class="text-sm text-white/80"
										><ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="DesignersForm"
											path={['copy', 'studioLabel']}
											fallback={'Студия'}
											label="Студия"
											richText={false}
										/></span
									>
								</label>
								<label
									class="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 transition-colors duration-300 {formType ===
									'freelance'
										? 'border-accent bg-accent/10'
										: 'border-white/10 hover:border-white/25'}"
								>
									<input type="radio" bind:group={formType} value="freelance" class="sr-only" />
									<span
										class="flex h-4 w-4 shrink-0 items-center justify-center border {formType ===
										'freelance'
											? 'border-accent'
											: 'border-white/30'}"
									>
										{#if formType === 'freelance'}<span class="h-2 w-2 bg-accent"></span>{/if}
									</span>
									<span class="text-sm text-white/80"
										><ContentText
											bind:data
											{editContext}
											{isEditable}
											componentType="DesignersForm"
											path={['copy', 'freelancerLabel']}
											fallback={'Фрилансер'}
											label="Фрилансер"
											richText={false}
										/></span
									>
								</label>
							</div>
						</div>

						<div class="mb-4">
							<label
								for="form-name"
								class="mb-2 block text-[11px] tracking-[0.2em] text-white/40 uppercase"
								><ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'nameLabel']}
									fallback={'Имя и фамилия*'}
									label="Имя и фамилия*"
									richText={false}
								/></label
							>
							<input
								id="form-name"
								type="text"
								bind:value={formName}
								required
								placeholder="Анна Смирнова"
								class="min-h-11 w-full border border-white/15 bg-transparent px-4 py-3 text-base text-white placeholder-white/25 transition-colors duration-300 outline-none focus:border-accent/60 sm:text-sm"
							/>
						</div>

						<div class="mb-4">
							<label
								for="form-phone"
								class="mb-2 block text-[11px] tracking-[0.2em] text-white/40 uppercase"
								><ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'phoneLabel']}
									fallback={'Телефон*'}
									label="Телефон*"
									richText={false}
								/></label
							>
							<input
								id="form-phone"
								type="tel"
								bind:value={formPhone}
								required
								placeholder="+7 (900) 000-00-00"
								class="min-h-11 w-full border border-white/15 bg-transparent px-4 py-3 text-base text-white placeholder-white/25 transition-colors duration-300 outline-none focus:border-accent/60 sm:text-sm"
							/>
						</div>

						<div class="mb-6">
							<label
								for="form-email"
								class="mb-2 block text-[11px] tracking-[0.2em] text-white/40 uppercase"
								><ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'emailLabel']}
									fallback={'Email*'}
									label="Email*"
									richText={false}
								/></label
							>
							<input
								id="form-email"
								type="email"
								bind:value={formEmail}
								required
								placeholder="your@email.com"
								class="min-h-11 w-full border border-white/15 bg-transparent px-4 py-3 text-base text-white placeholder-white/25 transition-colors duration-300 outline-none focus:border-accent/60 sm:text-sm"
							/>
						</div>

						{#if errorMessage}
							<p class="mb-4 text-sm text-red-400">{errorMessage}</p>
						{/if}

						<button
							data-metrika-goal="pages_designers_designersform_submit_click_1"
							data-goal-label="Отправить заявку"
							data-goal-action="submit_click"
							type="submit"
							disabled={isSubmitting}
							class="group flex w-full items-center justify-center gap-3 border border-accent bg-accent px-4 py-4 text-center text-xs tracking-[0.2em] text-primary uppercase transition-all duration-500 hover:border-accent hover:bg-transparent hover:text-accent disabled:opacity-70 sm:px-6"
						>
							{#if isSubmitting}
								<span
									class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
								></span>
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'sendingText']}
									fallback={'Отправка...'}
									label="Отправка..."
									richText={false}
								/>
							{:else}
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="DesignersForm"
									path={['copy', 'submitText']}
									fallback={'Отправить заявку'}
									label="Отправить заявку"
									richText={false}
								/>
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
							{/if}
						</button>

						<p class="mt-4 text-center text-[11px] text-white/25">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'body2']}
								fallback={'Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности'}
								label="Нажимая кнопку, вы соглашаетесь с политикой конфиденциаль…"
								multiline
							/>
						</p>
					</form>
				{/if}
				{#if formSent || isEditable}
					<div
						class="flex flex-col items-center justify-center py-12 text-center"
						class:h-full={formSent}
					>
						<div
							class="flex h-16 w-16 items-center justify-center border border-accent/30 bg-accent/10"
						>
							<svg
								class="h-8 w-8 text-accent"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
						</div>
						<h3 class="mt-6 text-card-title text-white" style="font-family: var(--font-heading);">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'successHeading']}
								fallback={'Заявка принята'}
								label="Заявка принята"
							/>
						</h3>
						<p class="mt-3 max-w-xs text-prose text-white/50">
							<ContentText
								bind:data
								{editContext}
								{isEditable}
								componentType="DesignersForm"
								path={['copy', 'body1']}
								fallback={'Менеджер свяжется с вами в течение одного рабочего дня.'}
								label="Менеджер свяжется с вами в течение одного рабочего дня."
								multiline
							/>
						</p>
					</div>
				{/if}
			</div>
		</div>
	</div>
</section>
