<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	// Артикул: 2.1.4.1 — см. docs/architecture/component-articles-map.md
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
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
		await saveComponentData(editContext, 'HomeDetails', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;

	const defaultItems = [
		'Гарантия на всю продукцию',
		'Самый широкий выбор фасадов',
		'Фурнитура BLUM, Hettich, GTV',
		'Столешницы из акрила, кварца и HPL',
		'Конкурентные цены'
	];

	const items = $derived(Array.isArray(data?.items) ? (data.items as string[]) : defaultItems);

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.25, rootMargin: '0px 0px -100px 0px' }
		);
		if (sectionEl) observer.observe(sectionEl);
		return () => observer.disconnect();
	});
</script>

<section
	class="relative mt-8 bg-surface-warm pt-12 pb-12 sm:pt-16 sm:pb-16 lg:mt-20 lg:pt-40 lg:pb-section"
	bind:this={sectionEl}
>
	<div class="p2-container mx-auto">
		<div class="grid items-center gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-20">
			<!-- Image -->
			<div class="relative isolate opacity-0" use:reveal={"animate-fade-up"} style="animation-delay: 0.2s">
				<div class="relative z-10 overflow-hidden">
					<ImageFallback
						imagePath={['image']}
						loading="lazy"
						src={String(
							data?.image ?? 'https://storage.yandexcloud.net/leget-main/templates/promo-2/legacy/zovtop/logo/logo-2-sdgjkbnrklbmnk.jpg'
						)}
						alt={String(data?.imageAlt ?? '')}
						class="aspect-[4/3] w-full object-cover sm:aspect-auto sm:h-[360px] lg:h-[500px]"
					/>
				</div>
				<!-- Floating Accent -->
				<div
					class="absolute -right-2 -bottom-2 h-20 w-20 border border-accent/30 sm:-right-4 sm:-bottom-4 sm:h-24 sm:w-24 lg:-right-6 lg:-bottom-6 lg:h-32 lg:w-32"
				></div>
			</div>

			<!-- Content -->
			<div class="min-w-0 opacity-0" use:reveal={"animate-fade-up"} style="animation-delay: 0.4s">
				<EditableField
					fieldKey="HomeDetails.label"
					label="Лейбл"
					value={String(data?.label ?? '')}
					{isEditable}
					onSave={(v) => saveField('label', v)}
				>
					{#snippet children(displayValue)}
						<span class="ds-label text-secondary"
							><RichText value={displayValue} /></span
						>
					{/snippet}
				</EditableField>

				<EditableField
					fieldKey="HomeDetails.heading"
					label="Заголовок"
					value={String(data?.heading ?? '')}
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
					fieldKey="HomeDetails.description"
					label="Описание"
					value={String(data?.description ?? '')}
					{isEditable}
					multiline
					onSave={(v) => saveField('description', v)}
					class="block"
				>
					{#snippet children(displayValue)}
						<p class="mt-6 max-w-[65ch] text-prose text-secondary">
							<RichText value={displayValue} />
						</p>
					{/snippet}
				</EditableField>

				<ul class="mt-8 flex flex-col gap-4">
					{#each items as item, itemIndex}
						<li class="flex items-start gap-3 text-prose text-primary">
							<svg
								class="mt-1.5 h-4 w-4 shrink-0 text-accent"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="2"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
							<span class="min-w-0 wrap-break-word">
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="HomeDetails"
									path={['items', items.indexOf(item)]}
									fallback={item}
									label="Текст"
									defaults={{ items }}
									multiline
								/>
							</span>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</div>
</section>
