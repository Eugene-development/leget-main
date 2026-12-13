<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Grid from '../StoleshnicaBrands.svelte';
	import Directory from './v2/StoleshnicaBrands.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.stoleshnicaBrandsVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="StoleshnicaBrands"
			versionKey="stoleshnicaBrandsVersion"
			versions={['v1', 'v2']}
			themeVersions={['v2']}
			title="Бренды столешниц"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<Directory bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="p1-catalog-container py-12 text-center text-ink-600">
				Каталог брендов отключён
			</div>
		{:else}
			<Grid bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
