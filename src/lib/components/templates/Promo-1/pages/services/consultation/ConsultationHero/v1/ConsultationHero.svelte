<script lang="ts">
	// Артикул: 1.11.1.1 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ServiceHeroGlass from '../../../_shared/ServiceHeroGlass.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
</script>

<ServiceHeroGlass componentType="ConsultationHero" bind:data {editContext} {isEditable} />
