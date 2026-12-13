<script lang="ts">
	import { verifyForm } from '$lib/antibot/human-check';
	import { notifyError } from '$lib/utils/notify-error';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.7.1.1 — см. docs/architecture/component-articles-map.md
	import { createFormSender } from '$lib/utils/form-submission';
	const sendForm = createFormSender('promo2-contact');
	let formError = $state('');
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
		await saveComponentData(editContext, 'ContactForm', updated);
		data = updated;
	}

	let name = $state('');
	let phone = $state('');
	let message = $state('');
	let submitted = $state(false);
	let loading = $state(false);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		loading = true;
		formError = '';
		try {
			await sendForm(
				{
					service_type: 'contact',
					name: name.trim(),
					phone: phone.trim(),
					message: message
				},
				'service-request',
				event
			);
			submitted = true;
		} catch (error) {
			formError = notifyError(error, 'Не удалось отправить заявку.');
		} finally {
			loading = false;
		}
	}
</script>

<section class="bg-stone-50 px-4 py-12 sm:px-6 sm:py-20">
	<div class="mx-auto max-w-2xl">
		<EditableField
			fieldKey="ContactForm.title"
			label="Заголовок"
			value={editableText(data?.title, 'Контакты')}
			{isEditable}
			onSave={(v) => saveField('title', v)}
			class="block"
		>
			{#snippet children(displayValue)}
				<h2 class="text-section-title text-stone-900"><RichText value={displayValue} /></h2>
			{/snippet}
		</EditableField>

		{#if data?.email || isEditable}
			<p class="mt-2 text-prose text-stone-500">
				<a
					href="mailto:{data.email}"
					class="inline-flex min-h-11 items-center break-all hover:text-stone-900"
					><ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="ContactForm"
						path={['email']}
						fallback={data.email}
						label="Текст"
						richText={false}
					/></a
				>
			</p>
		{/if}

		{#if submitted || isEditable}
			<div class="mt-10 rounded-2xl bg-green-50 p-8 text-center text-green-700">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="ContactForm"
					path={['copy', 'body1']}
					fallback={'Спасибо! Мы свяжемся с вами в ближайшее время.'}
					label="Спасибо! Мы свяжемся с вами в ближайшее время."
				/>
			</div>
		{/if}
		{#if !submitted}
			<form use:verifyForm={'promo2-contact'} aria-busy={loading} onsubmit={handleSubmit} class="mt-8 space-y-5">
				<div>
					<label for="name" class="block text-sm font-medium text-stone-700"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="ContactForm"
							path={['copy', 'nameLabel']}
							fallback={'Имя'}
							label="Имя"
							richText={false}
						/></label
					>
					<input
						id="name"
						type="text"
						bind:value={name}
						required
						class="mt-1 block min-h-11 w-full rounded-xl border border-stone-200 px-4 py-2.5 text-base text-stone-900 shadow-sm focus:border-stone-400 focus:outline-none sm:text-sm"
					/>
				</div>
				<div>
					<label for="phone" class="block text-sm font-medium text-stone-700"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="ContactForm"
							path={['copy', 'phoneLabel']}
							fallback={'Телефон'}
							label="Телефон"
							richText={false}
						/></label
					>
					<input
						id="phone"
						type="tel"
						bind:value={phone}
						required
						class="mt-1 block min-h-11 w-full rounded-xl border border-stone-200 px-4 py-2.5 text-base text-stone-900 shadow-sm focus:border-stone-400 focus:outline-none sm:text-sm"
					/>
				</div>
				<div>
					<label for="message" class="block text-sm font-medium text-stone-700"
						><ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="ContactForm"
							path={['copy', 'messageLabel']}
							fallback={'Сообщение'}
							label="Сообщение"
							richText={false}
						/></label
					>
					<textarea
						id="message"
						bind:value={message}
						rows="4"
						class="mt-1 block w-full rounded-xl border border-stone-200 px-4 py-2.5 text-base text-stone-900 shadow-sm focus:border-stone-400 focus:outline-none sm:text-sm"
					></textarea>
				</div>
				<button
					data-metrika-goal="pages_contact_contactform_submit_click_1"
					data-goal-action="submit_click"
					type="submit"
					disabled={loading}
					class="ds-action-primary w-full rounded-xl bg-stone-900 px-6 py-4 text-base font-medium text-white shadow-sm transition hover:bg-stone-700"
				>
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="ContactForm"
						path={['copy', 'submitText']}
						fallback={'Отправить'}
						label="Отправить"
						richText={false}
					/>
				</button>
				{#if formError}<p role="alert">{formError}</p>{/if}
			</form>
		{/if}
	</div>
</section>
