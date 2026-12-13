<script lang="ts">
	import { editableText } from '$lib/utils/editable-text';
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
		await saveComponentData(editContext, 'Statistics', updated);
		data = updated;
	}

	// Default statistics data
	const stats = $derived([
		{
			value: editableText(data?.stat1_value, '15+'),
			label: editableText(data?.stat1_label, 'Лет опыта')
		},
		{
			value: editableText(data?.stat2_value, '500+'),
			label: editableText(data?.stat2_label, 'Довольных клиентов')
		},
		{
			value: editableText(data?.stat3_value, '1000+'),
			label: editableText(data?.stat3_label, 'Проектов реализовано')
		},
		{
			value: editableText(data?.stat4_value, '50+'),
			label: editableText(data?.stat4_label, 'Сотрудников')
		}
	]);
</script>

<section class="relative overflow-hidden bg-stone-900 py-14 text-white sm:py-20 lg:py-32">
	<div
		class="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,#78350f22,transparent_60%)]"
	></div>
	<div class="relative p2-container mx-auto">
		<div class="mb-10 text-center md:mb-16">
			<EditableField
				fieldKey="Statistics.title"
				label="Заголовок"
				value={editableText(data?.title, 'Наши достижения')}
				{isEditable}
				onSave={(v) => saveField('title', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2 class="text-section-title"><RichText value={displayValue} /></h2>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="Statistics.subtitle"
				label="Подзаголовок"
				value={String(data?.subtitle ?? '')}
				{isEditable}
				multiline
				onSave={(v) => saveField('subtitle', v)}
				class="mt-4 block"
			>
				{#snippet children(displayValue)}
					{#if displayValue}
						<p class="mx-auto mt-4 max-w-2xl text-prose text-stone-300">
							<RichText value={displayValue} />
						</p>
					{/if}
				{/snippet}
			</EditableField>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 lg:gap-8">
			{#each stats as stat, index}
				<div class="group relative">
					<div
						class="absolute inset-0 rounded-lg bg-gradient-to-br from-amber-900/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
					></div>
					<div
						class="relative rounded-lg border border-stone-700 bg-stone-800/50 p-5 text-center backdrop-blur-sm transition-all duration-300 group-hover:border-amber-700/50 group-hover:bg-stone-800/80 sm:p-8"
					>
						<EditableField
							fieldKey={`Statistics.stat${index + 1}_value`}
							label={`Значение ${index + 1}`}
							value={String(stat.value)}
							{isEditable}
							onSave={(v) => saveField(`stat${index + 1}_value`, v)}
							class="block"
						>
							{#snippet children(displayValue)}
								<div class="text-4xl font-light text-amber-400 sm:text-5xl">
									<RichText value={displayValue} />
								</div>
							{/snippet}
						</EditableField>

						<EditableField
							fieldKey={`Statistics.stat${index + 1}_label`}
							label={`Описание ${index + 1}`}
							value={String(stat.label)}
							{isEditable}
							onSave={(v) => saveField(`stat${index + 1}_label`, v)}
							class="mt-3 block"
						>
							{#snippet children(displayValue)}
								<p class="text-sm tracking-wide text-stone-300 uppercase">
									<RichText value={displayValue} />
								</p>
							{/snippet}
						</EditableField>
					</div>
				</div>
			{/each}
		</div>
	</div>
</section>
