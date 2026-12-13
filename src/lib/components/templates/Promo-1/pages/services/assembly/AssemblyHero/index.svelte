<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import Glass from './v1/AssemblyHero.svelte';
	import Studio from './v2/AssemblyHero.svelte';
	import '../../../../theme.css';

	let { data = $bindable(), editContext = null, isEditable = false }: PageComponentProps = $props();
	let selectedVersion = $derived(data.assemblyHeroVersion ?? 'v1');
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full">
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="AssemblyHero"
			versionKey="assemblyHeroVersion"
			versions={['v1', 'v2']}
			themeVersions={['v1', 'v2']}
			themeDefault="dark"
			title="Сборка и установка"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<Studio bind:data {editContext} {isEditable} />
		{:else if selectedVersion === 'disabled'}
			<div class="py-12 text-center text-ink-600">Блок «Сборка и установка» отключён</div>
		{:else}
			<Glass bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
