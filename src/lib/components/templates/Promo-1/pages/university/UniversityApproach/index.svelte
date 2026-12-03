<script lang="ts">
	import UniversityApproachV1 from './v1/UniversityApproach.svelte';
	import UniversityApproachV2 from './v2/UniversityApproach.svelte';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import type { EditContext } from '$lib/utils/page-edit';
	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();
	// Начальное значение нужно и SSR; VersionSwitcher синхронизирует дальнейшие изменения.
	// svelte-ignore state_referenced_locally
	let selectedVersion = $state<'v1' | 'v2' | 'disabled'>(
		(data?.universityApproachVersion as 'v1' | 'v2' | 'disabled') ?? 'v1'
	);
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative" class:opacity-40={selectedVersion === 'disabled'}>
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="UniversityApproach"
			versionKey="universityApproachVersion"
			versions={['v1', 'v2']}
			themeVersions={['v1', 'v2']}
			themeDefault="light"
			title="Об Университете"
			bind:selectedVersion
		/>
		{#if selectedVersion === 'v2'}
			<UniversityApproachV2 bind:data {editContext} {isEditable} />
		{:else}
			<UniversityApproachV1 bind:data {editContext} {isEditable} />
		{/if}
	</div>
{/if}
