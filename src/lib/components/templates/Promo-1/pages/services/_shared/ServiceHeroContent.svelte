<script lang="ts">
	import { editableText } from '$lib/utils/editable-text';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import ServiceHeroForm from './ServiceHeroForm.svelte';
	import { serviceHeroes, type HeroType } from './serviceHeroes';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		componentType,
		showBadge = true
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
		componentType: HeroType;
		showBadge?: boolean;
	} = $props();

	const settings = $derived(serviceHeroes[componentType]);
	const legacyTitle = $derived(
		settings.legacyTitle &&
			data.title_part1 === settings.legacyTitle[0] &&
			data.title_part2 === settings.legacyTitle[1]
	);
	const badge = $derived(
		data?.badge === 'Услуга' ||
			(componentType === 'DesignProjectHero' && data.badge === 'Проектирование полного цикла')
			? 'Услуга компании'
			: editableText(data?.badge, 'Услуга компании')
	);
	const legacyDescriptions = [
		'Трансформируйте свои идеи в безупречный интерьер. Получите экспертные рекомендации по стилю, эргономике и материалам от ведущих специалистов отрасли.',
		'На бесплатной консультации расскажем о возможностях компании, поставщиках и фабриках. Покажем выгоды сотрудничества и поможем выбрать следующий шаг.',
		'На бесплатной консультации поможем выбрать материалы и технику, предложим стартовые варианты проекта и сориентируем по стоимости.',
		'На бесплатной консультации поможем выбрать материалы, цвета и технику, предложим стартовые варианты проекта и сориентируем по стоимости.',
		'На бесплатной консультации поможем выбрать материалы,цвета и технику, предложим стартовые варианты проекта и сориентируем по стоимости.',
		'На бесплатной консультации поможем выбрать материалы, цвета и технику, предложим разные варианты проекта и сориентируем по условиям стоимости.',
		'На бесплатной консультации поможем выбрать материалы, цвета и технику, предложим разные варианты проекта и сориентируем по условиям работы и по ценам'
	];
	const description = $derived(
		componentType === 'ConsultationHero' && legacyDescriptions.includes(String(data?.description))
			? settings.description
			: editableText(data?.description, settings.description)
	);

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, componentType, updated);
		data = updated;
	}
</script>

{#if showBadge}
	<EditableField
		fieldKey="{componentType}.badge"
		label="Бейдж"
		value={badge}
		{isEditable}
		onSave={(v) => saveField('badge', v)}
		class="inline-block"
	>
		{#snippet children(displayValue)}
			<span class="p1-label text-accent-surface"><RichText value={displayValue} /></span>
		{/snippet}
	</EditableField>
{/if}

<h1 class:mt-5={showBadge} class="p1-title text-page-title text-balance">
	<EditableField
		fieldKey="{componentType}.title_part1"
		label="Заголовок часть 1"
		value={legacyTitle ? settings.title1 : editableText(data.title_part1, settings.title1)}
		{isEditable}
		onSave={(v) => saveField('title_part1', v)}
		class="inline-block"
	>
		{#snippet children(displayValue)}
			<RichText value={displayValue} />
		{/snippet}
	</EditableField>
	<EditableField
		fieldKey="{componentType}.title_part2"
		label="Заголовок часть 2"
		value={legacyTitle ? settings.title2 : editableText(data.title_part2, settings.title2)}
		{isEditable}
		onSave={(v) => saveField('title_part2', v)}
		class="inline-block"
	>
		{#snippet children(displayValue)}
			<span class="text-accent-surface"><RichText value={displayValue} /></span>
		{/snippet}
	</EditableField>
</h1>

<EditableField
	fieldKey="{componentType}.description"
	label="Описание"
	value={description}
	{isEditable}
	multiline
	onSave={(v) => saveField('description', v)}
	class="mt-6 block"
>
	{#snippet children(displayValue)}
		<p class="p1-body max-w-xl text-prose"><RichText value={displayValue} /></p>
	{/snippet}
</EditableField>

<ServiceHeroForm
	serviceType={settings.serviceType}
	ctaFieldKey="{componentType}.cta_text"
	ctaValue={editableText(data.cta_text, settings.cta)}
	note="В ближайшее время с вами свяжется специалист."
	nameId="{settings.serviceType}-hero-name"
	phoneId="{settings.serviceType}-hero-phone"
	{isEditable}
	onSaveCta={(v) => saveField('cta_text', v)}
/>
