<script lang="ts">
	// Артикул: 1.12.1.1 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ServiceHeroGlass from '../../../_shared/ServiceHeroGlass.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
</script>

<ServiceHeroGlass componentType="DesignProjectHero" bind:data {editContext} {isEditable} />
