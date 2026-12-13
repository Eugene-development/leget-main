<script lang="ts">
	// Артикул: 2.17.7.3 — см. docs/architecture/component-articles-map.md
	import ContentText from '../../../../ContentText.svelte';
	import EquipmentConsultationButton from '../../EquipmentConsultationButton.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import { blockTheme } from '$lib/utils/block-theme';
	import '$lib/components/templates/Promo-1/theme.css';
	import { equipmentDefaults } from '../../content';
	import { reveal } from '../../../../reveal';
	import '../../folio.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	const defaults = equipmentDefaults.EquipmentCTA;
</script>

<section class="eq-folio eq-cta" data-p1-theme={blockTheme(data, 'dark')}>
	<div class="p2-container" use:reveal={isEditable ? 'eq-edit' : 'eq-in'}>
		<div class="eq-invite">
			<h2 class="eq-title">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="EquipmentCTA"
					path={['heading']}
					fallback={defaults.heading}
					label="Заголовок"
				/>
			</h2>
			<p class="eq-copy">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="EquipmentCTA"
					path={['description']}
					fallback={defaults.description}
					label="Описание"
					multiline
				/>
			</p>
			<EquipmentConsultationButton bind:data {editContext} {isEditable} class="eq-button" />
		</div>
	</div>
</section>
