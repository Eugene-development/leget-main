<script lang="ts">
	// Артикул: 2.17.1.3 — см. docs/architecture/component-articles-map.md
	import ContentText from '../../../../ContentText.svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import { blockTheme } from '$lib/utils/block-theme';
	import '$lib/components/templates/Promo-1/theme.css';
	import { equipmentDefaults } from '../../content';
	import { reveal } from '../../../../reveal';
	import '../../folio.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const defaults = equipmentDefaults.EquipmentHero;
</script>

<section class="eq-folio eq-hero" data-p1-theme={blockTheme(data)}>
	<div class="eq-cover p2-container" use:reveal={isEditable ? 'eq-edit' : 'eq-in'}>
		<div class="eq-lead">
			<h1 class="eq-title">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="EquipmentHero"
					path={['heading']}
					fallback={defaults.heading}
					label="Заголовок страницы"
				/>
			</h1>
			<p class="eq-subtitle">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="EquipmentHero"
					path={['subtitle']}
					fallback={defaults.subtitle}
					label="Подзаголовок"
				/>
			</p>
		</div>
		<p class="eq-copy">
			<ContentText
				bind:data
				{editContext}
				{isEditable}
				componentType="EquipmentHero"
				path={['description']}
				fallback={defaults.description}
				label="Описание"
				multiline
			/>
		</p>
		{#if String(data?.image ?? defaults.image).trim() || isEditable}<div class="eq-photo">
				<ImageFallback
					imagePath={['image']}
					src={String(data?.image ?? defaults.image)}
					alt={String(data?.imageAlt ?? defaults.imageAlt)}
					class="h-full w-full object-cover"
					loading="eager"
					fetchpriority="high"
				/>
			</div>{/if}
	</div>
</section>
