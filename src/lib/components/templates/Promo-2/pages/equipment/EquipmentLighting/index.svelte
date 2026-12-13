<script lang="ts">
	import { untrack } from 'svelte';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import V1 from './v1/EquipmentLighting.svelte';
	import V2 from './v2/EquipmentLighting.svelte';
	import V3 from './v3/EquipmentLighting.svelte';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		componentId = null
	}: PageComponentProps = $props();

	// VersionSwitcher синхронизирует последующие изменения данных.
	let selectedVersion = $state(untrack(() => data?.equipmentLightingVersion) ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class={['relative', { 'opacity-40': selectedVersion === 'disabled' }]}>
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="EquipmentLighting"
			resetId={componentId}
			versions={['v1', 'v2', 'v3']}
			themeVersions={['v2', 'v3']}
			themeDefault="dark"
			title="Освещение"
			imageManagerExcludePaths={selectedVersion === 'v2' ? ['image'] : []}
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v3'}
			<V3 bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'v2'}
			<V2 bind:data {editContext} {isEditable} />
		{:else}
			<V1 bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
