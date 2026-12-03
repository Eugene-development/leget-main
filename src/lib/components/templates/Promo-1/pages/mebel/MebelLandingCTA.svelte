<script lang="ts">
	// Артикул: 1.16.6.1 — см. docs/architecture/component-articles-map.md
	import type { PageComponentProps } from '$lib/components/templates/types';
	import MebelCTA from './MebelCTA.svelte';

	let { data = $bindable(), editContext, isEditable, sitePhone }: PageComponentProps = $props();
</script>

<MebelCTA bind:data {editContext} {isEditable} {sitePhone} featured />
