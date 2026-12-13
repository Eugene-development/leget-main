<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Table from './v1/StoleshnicaMaterials.svelte';
	import Samples from './v2/StoleshnicaMaterials.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.stoleshnicaMaterialsVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="StoleshnicaMaterials"
			versionKey="stoleshnicaMaterialsVersion"
			versions={['v1', 'v2']}
			themeVersions={['v2']}
			title="Сравнение материалов"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<Samples bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="p1-catalog-container py-12 text-center text-ink-600">
				Сравнение материалов отключено
			</div>
		{:else}
			<Table bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
