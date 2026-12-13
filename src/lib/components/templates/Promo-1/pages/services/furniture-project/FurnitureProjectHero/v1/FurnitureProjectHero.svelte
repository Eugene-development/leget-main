<script lang="ts">
	// Артикул: 1.14.1.1 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ServiceHeroGlass from '../../../_shared/ServiceHeroGlass.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
</script>

<ServiceHeroGlass componentType="FurnitureProjectHero" bind:data {editContext} {isEditable} />
