<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Checklist from './v1/StoleshnicaServices.svelte';
	import Breakdown from './v2/StoleshnicaServices.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.stoleshnicaServicesVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="StoleshnicaServices"
			versionKey="stoleshnicaServicesVersion"
			versions={['v1', 'v2']}
			themeVersions={['v2']}
			title="Что входит в стоимость"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<Breakdown bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="p1-catalog-container py-12 text-center text-ink-600">Блок услуг отключён</div>
		{:else}
			<Checklist bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
