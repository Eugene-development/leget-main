<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.2.3.1 — см. docs/architecture/component-articles-map.md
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
		await saveComponentData(editContext, 'Mission', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;
	const theme = $derived(blockTheme(data));

	const defaultStats = [
		{ value: '25000+', label: 'площадь производства' },
		{ value: '200+', label: 'комплектов в день' },
		{ value: '780+', label: 'сотрудников на фабрике' },
		{ value: '25+', label: 'лет на мебельном рынке' }
	];

	const stats = $derived(
		Array.isArray(data?.stats) && (data.stats as unknown[]).length > 0
			? (data.stats as typeof defaultStats)
			: defaultStats
	);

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
	class="relative overflow-hidden py-14 sm:py-20 lg:py-section"
	class:p1-surface={theme === 'dark'}
	data-p1-theme={theme}
	bind:this={sectionEl}
>
	<!-- Subtle Background Pattern -->
	<div
		class="absolute inset-0 opacity-[0.03]"
		style="background-image: url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%232c2c2c\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E');"
	></div>

	<div class="relative p2-container mx-auto">
		<div class="grid gap-10 lg:grid-cols-2 lg:gap-20">
			<!-- Left: Mission -->
			<div class="opacity-0 transition-all duration-700" use:reveal={"animate-fade-up"}>
				<EditableField
					fieldKey="Mission.label"
					label="Лейбл"
					value={editableText(data?.label, 'Наша миссия')}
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
					fieldKey="Mission.heading"
					label="Заголовок"
					value={editableText(data?.heading, 'Мы создаём мебель, которая дарит радость')}
					{isEditable}
					onSave={(v) => saveField('heading', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<h2
							class="p1-title mt-3 text-section-title"
							style="font-family: var(--font-heading);"
						>
							<RichText value={displayValue} />
						</h2>
					{/snippet}
				</EditableField>

				<div class="mt-8 space-y-5">
					<p class="p1-body text-prose">
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Mission"
							path={['copy', 'body1']}
							fallback={'Миссия нашей компании заключается в том, чтобы предоставлять клиентам высококачественную мебель, которая не только удовлетворяет функциональные потребности, но и приносит радость и комфорт в их жизни.'}
							label="Миссия нашей компании заключается в том, чтобы предоставл…"
							multiline
						/>
					</p>
					<p class="p1-body text-prose">
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Mission"
							path={['copy', 'body2']}
							fallback={'Мы уделяем особое внимание каждой детали — от выбора материалов до конечного производства. Тщательно подбираем только самые лучшие материалы, чтобы наша мебель была долговечной и выглядела прекрасно на протяжении многих лет.'}
							label="Мы уделяем особое внимание каждой детали — от выбора мате…"
							multiline
						/>
					</p>
					<p class="p1-body text-prose">
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="Mission"
							path={['copy', 'body3']}
							fallback={'Мы учитываем потребности каждого клиента, чтобы создать мебель, которая идеально подходит его индивидуальному стилю.'}
							label="Мы учитываем потребности каждого клиента, чтобы создать м…"
							multiline
						/>
					</p>
				</div>
			</div>

			<!-- Right: Stats -->
			<div class="flex flex-col justify-center">
				{#each stats as stat, i}
					<div
						class="p1-border group flex gap-6 rounded-sm border-b py-5 opacity-0 transition-colors duration-300 first:border-t hover:bg-(--p1-card-hover) sm:py-6 lg:px-6 lg:py-8 xl:px-1"
						use:reveal={"animate-slide-right"}
						style="animation-delay: {0.2 + i * 0.15}s"
					>
						<div>
							<div
							class="p1-title text-4xl font-light transition-colors duration-300 group-hover:text-secondary lg:text-5xl"
								style="font-family: var(--font-heading);"
							>
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="Mission"
									path={['stats', i, 'value']}
									fallback={stat.value}
									label="Текст"
									defaults={{ stats }}
									richText={false}
								/>
							</div>
						<div class="p1-body mt-1 text-sm">
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="Mission"
									path={['stats', i, 'label']}
									fallback={stat.label}
									label="Текст"
									defaults={{ stats }}
								/>
							</div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>
</section>
