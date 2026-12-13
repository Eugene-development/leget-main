<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Glass from './v1/FurnitureProjectHero.svelte';
	import Studio from './v2/FurnitureProjectHero.svelte';
	import '../../../../theme.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.furnitureProjectHeroVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="FurnitureProjectHero"
			versionKey="furnitureProjectHeroVersion"
			versions={['v1', 'v2']}
			themeVersions={['v1', 'v2']}
			themeDefault="dark"
			title="Проект мебели"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<Studio bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="py-12 text-center text-ink-600">Блок «Проект мебели» отключён</div>
		{:else}
			<Glass bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
