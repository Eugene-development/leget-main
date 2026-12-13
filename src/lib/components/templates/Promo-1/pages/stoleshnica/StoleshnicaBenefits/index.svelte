<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Cards from './v1/StoleshnicaBenefits.svelte';
	import Panorama from './v3/StoleshnicaBenefits.svelte';
	import Drawings from './v2/StoleshnicaBenefits.svelte';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.stoleshnicaBenefitsVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="StoleshnicaBenefits"
			versionKey="stoleshnicaBenefitsVersion"
			versions={['v1', 'v2', 'v3']}
			themeVersions={['v2', 'v3']}
			title="Преимущества"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v3'}
			<Panorama bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'v2'}
			<Drawings bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="p1-catalog-container py-12 text-center text-ink-600">
				Блок преимуществ отключён
			</div>
		{:else}
			<Cards bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
