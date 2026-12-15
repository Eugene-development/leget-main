<script lang="ts">
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import AdvantagesV1 from './v1/Advantages.svelte';
	import AdvantagesV2 from './v2/Advantages.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		componentId = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		componentId?: string | null;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Advantages', updated);
		data = updated;
	}

	// svelte-ignore state_referenced_locally — после SSR выбор синхронизирует VersionSwitcher.
	let selectedVersion = $state<'v1' | 'v2' | 'disabled'>(
		data?.advantagesVersion === 'v2' || data?.advantagesVersion === 'disabled'
			? data.advantagesVersion
			: 'v1'
	);
	const Layout = $derived(selectedVersion === 'v2' ? AdvantagesV2 : AdvantagesV1);

	const defaultAdvantages = [
		{
			number: '01',
			title: 'Собственное производство',
			description:
				'Полный цикл производства на современном оборудовании ведущих европейских брендов'
		},
		{
			number: '02',
			title: 'Премиальные материалы',
			description: 'Только сертифицированные материалы и комплектующие от мировых лидеров отрасли'
		},
		{
			number: '03',
			title: 'Индивидуальный дизайн',
			description: 'Каждый проект создаётся по вашим размерам с учётом всех пожеланий клиента'
		},
		{
			number: '04',
			title: 'Гарантия качества',
			description:
				'Многоступенчатый фабричный контроль качества и гарантия до 5 лет на всю продукцию'
		},
		{
			number: '05',
			title: 'Сопровождение проекта',
			description:
				'Помогаем с выбором материалов и сопровождаем проект от замера до установки мебели'
		},
		{
			number: '06',
			title: 'Соблюдение сроков',
			description: 'Соблюдаем согласованные сроки производства, доставки и монтажа по договору'
		},
		{
			number: '07',
			title: 'Прозрачная стоимость',
			description:
				'Фиксируем итоговую цену в договоре после согласования проекта без скрытых доплат'
		}
	];

	const defaultStats = [
		{ value: '25+', label: 'лет опыта' },
		{ value: '50 000+', label: 'реализованных проектов' },
		{ value: '180+', label: 'всего салонов' },
		{ value: '400+', label: 'дизайнеров' },
		{ value: '30+', label: 'материалов для мебели' },
		{ value: '200+', label: 'оттенков фасадов' }
	];

	const advantages = $derived.by(() => {
		if (!Array.isArray(data?.advantages)) return defaultAdvantages;
		const items = data.advantages as typeof defaultAdvantages;
		// Добавляем новые пункты и к ранее сохранённым спискам из четырёх или пяти преимуществ.
		return items.length === 4 || items.length === 5
			? [...items, ...defaultAdvantages.slice(items.length)]
			: items;
	});

	const stats = $derived(
		Array.isArray(data?.stats) ? (data.stats as { value: string; label: string }[]) : defaultStats
	);

	async function saveAdvantage(
		index: number,
		field: 'number' | 'title' | 'description',
		value: string
	) {
		await saveField(
			'advantages',
			advantages.map((item, i) => (i === index ? { ...item, [field]: value } : item))
		);
	}

	async function saveStat(index: number, field: 'value' | 'label', value: string) {
		await saveField(
			'stats',
			stats.map((item, i) => (i === index ? { ...item, [field]: value } : item))
		);
	}
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full" class:opacity-40={selectedVersion === 'disabled'}>
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="Advantages"
			resetId={componentId}
			versions={['v1', 'v2']}
			bind:selectedVersion
			title="Преимущества"
		/>
		<Layout advantageCount={advantages.length} statCount={stats.length}>
			{#snippet intro()}
				<EditableField
					fieldKey="HomeAdvantages.label"
					label="Лейбл"
					value={editableText(data?.label, 'Преимущества')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<span class="text-[11px] tracking-[0.3em] text-secondary uppercase"
							><RichText value={displayValue} /></span
						>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="HomeAdvantages.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Почему выбирают нас')}
					{isEditable}
					onSave={(v) => saveField('heading', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="mt-3 text-section-title text-primary"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="HomeAdvantages.description"
					label="Описание"
					value={String(data?.description ?? '')}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mt-6 max-w-md text-prose text-secondary">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>
			{/snippet}
			{#snippet stat(i: number)}
				{@const stat = stats[i]}
				<EditableField
					fieldKey={`HomeAdvantages.stats.${i}.value`}
					label={`Статистика ${i + 1}: значение`}
					value={stat.value}
					{isEditable}
					onSave={(v) => saveStat(i, 'value', v)}
				>
					{#snippet children(displayValue)}
						<div
							class="text-2xl font-light text-secondary sm:text-3xl lg:text-4xl"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</div>
					{/snippet}
				</EditableField>
				<EditableField
					fieldKey={`HomeAdvantages.stats.${i}.label`}
					label={`Статистика ${i + 1}: подпись`}
					value={stat.label}
					{isEditable}
					onSave={(v) => saveStat(i, 'label', v)}
				>
					{#snippet children(displayValue)}
						<div class="mt-1 text-sm wrap-break-word text-muted">
							<RichText value={displayValue} />
						</div>
					{/snippet}
				</EditableField>
			{/snippet}
			{#snippet advantage(i: number)}
				{@const adv = advantages[i]}
				<EditableField
					fieldKey={`HomeAdvantages.advantages.${i}.number`}
					label={`Преимущество ${i + 1}: номер`}
					value={adv.number}
					{isEditable}
					onSave={(v) => saveAdvantage(i, 'number', v)}
					class="mt-0.5 shrink-0"
				>
					{#snippet children(displayValue)}
						<span
							class={selectedVersion === 'v2'
								? 'block text-3xl font-light text-accent'
								: 'text-xs font-medium text-accent'}><RichText value={displayValue} /></span
						>
					{/snippet}
				</EditableField>
				<div class="min-w-0 flex-1">
					<EditableField
						fieldKey={`HomeAdvantages.advantages.${i}.title`}
						label={`Преимущество ${i + 1}: заголовок`}
						value={adv.title}
						{isEditable}
						onSave={(v) => saveAdvantage(i, 'title', v)}
					>
						{#snippet children(displayValue)}
							<h3
								class="text-card-title wrap-break-word text-primary transition-colors duration-300 group-hover:text-secondary"
							>
								<RichText value={displayValue} />
							</h3>
						{/snippet}
					</EditableField>
					<EditableField
						fieldKey={`HomeAdvantages.advantages.${i}.description`}
						label={`Преимущество ${i + 1}: описание`}
						value={adv.description}
						{isEditable}
						multiline
						onSave={(v) => saveAdvantage(i, 'description', v)}
					>
						{#snippet children(displayValue)}
							<p class="mt-2 text-prose wrap-break-word text-secondary">
								<RichText value={displayValue} />
							</p>
						{/snippet}
					</EditableField>
				</div>
			{/snippet}
		</Layout>
	</div>
{/if}
