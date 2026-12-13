<script lang="ts">
	// Артикул: 1.11.1.2 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ServiceHeroStudio from '../../../_shared/ServiceHeroStudio.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
</script>

<ServiceHeroStudio componentType="ConsultationHero" bind:data {editContext} {isEditable} />
