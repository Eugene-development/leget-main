<script lang="ts">
	import { verifyForm } from '$lib/antibot/human-check';
	import { notifyError } from '$lib/utils/notify-error';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 1.3.1.1 — см. docs/architecture/component-articles-map.md
	import { createFormSender } from '$lib/utils/form-submission';
	const sendForm = createFormSender('promo1-contact');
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

<section class="bg-surface-raised px-6 py-section-xs">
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
				<h2 class="text-section-title text-balance text-ink-900"><RichText value={displayValue} /></h2>
			{/snippet}
		</EditableField>

		{#if data?.email}
			<p class="mt-2 text-ink-500">
				<a href="mailto:{data.email}" class="hover:text-ink-900">{data.email}</a>
			</p>
		{/if}

		{#if submitted}
			<div class="mt-10 rounded-2xl bg-cat-12-50 p-8 text-center text-cat-12-700">
				Спасибо! Мы свяжемся с вами в ближайшее время.
			</div>
		{:else}
			<form use:verifyForm={'promo1-contact'} aria-busy={loading} onsubmit={handleSubmit} class="mt-10 space-y-6">
				<div>
					<label for="name" class="block text-sm font-medium text-ink-700">Имя</label>
					<input
						id="name"
						type="text"
						bind:value={name}
						required
						class="mt-1 block w-full rounded-xl border border-ink-200 px-4 py-3 text-ink-900 shadow-sm focus:border-link-600 focus:ring-2 focus:ring-link-600 focus:outline-none"
					/>
				</div>
				<div>
					<label for="phone" class="block text-sm font-medium text-ink-700">Телефон</label>
					<input
						id="phone"
						type="tel"
						bind:value={phone}
						required
						class="mt-1 block w-full rounded-xl border border-ink-200 px-4 py-3 text-ink-900 shadow-sm focus:border-link-600 focus:ring-2 focus:ring-link-600 focus:outline-none"
					/>
				</div>
				<div>
					<label for="message" class="block text-sm font-medium text-ink-700">Сообщение</label>
					<textarea
						id="message"
						bind:value={message}
						rows="4"
						class="mt-1 block w-full rounded-xl border border-ink-200 px-4 py-3 text-ink-900 shadow-sm focus:border-link-600 focus:ring-2 focus:ring-link-600 focus:outline-none"
					></textarea>
				</div>
				<button
					data-metrika-goal="pages_contact_contactform_submit_click_1"
					data-goal-action="submit_click"
					type="submit"
					disabled={loading}
					class="w-full rounded-xl bg-ink-900 px-6 py-4 text-base font-semibold text-on-dark shadow-sm transition hover:bg-ink-700 focus:ring-2 focus:ring-link-600 focus:ring-offset-2 focus:outline-none"
				>
					Отправить
				</button>
				{#if formError}<p role="alert">{formError}</p>{/if}
			</form>
		{/if}
	</div>
</section>
