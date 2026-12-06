<script lang="ts">
	import { withPromoMotion } from '$lib/motion/transition';
	import { fly } from 'svelte/transition';
	import IncentivesV1 from './v1/Incentives.svelte';
	import IncentivesV2 from './v2/Incentives.svelte';
	import IncentivesV3 from './v3/Incentives.svelte';
	import IncentivesV4 from './v4/Incentives.svelte';
	import IncentivesV5 from './v5/Incentives.svelte';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: any;
		isEditable?: boolean;
	} = $props();

	// Версию читаем сразу при инициализации, а не только в $effect: на сервере
	// эффекты не выполняются, и SSR отдавал бы v1 независимо от данных —
	// на живых сайтах это давало подмену версии после гидратации, а каталог
	// /_ds (пререндер) вообще не смог бы показать ничего, кроме v1.
	type IncentivesVersion = 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'disabled';
	let selectedVersion = $state<IncentivesVersion>(
		(data?.incentivesVersion as IncentivesVersion) ?? 'v1'
	);
	const p1_fly = withPromoMotion(fly);
</script>

{#if selectedVersion !== 'disabled' || isEditable}
	<div
		class="relative w-full overflow-hidden {selectedVersion === 'disabled'
			? 'opacity-40 grayscale'
			: ''}"
	>
		<!-- Встраиваемый переключатель версий -->
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="Incentives"
			versionKey="incentivesVersion"
			versions={['v1', 'v2', 'v3', 'v4', 'v5']}
			themeVersions={['v1', 'v2', 'v3', 'v4', 'v5']}
			themeDefault="light"
			title="Выгоды"
			bind:selectedVersion
		/>

		{#if selectedVersion === 'disabled'}
			<!-- Информационная плашка "Компонент отключен" -->
			<div
				class="absolute inset-0 z-40 flex items-center justify-center bg-ink-950/20 backdrop-blur-[2px]"
			>
				<div
					class="mx-4 flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-brand-500/30 bg-ink-900/90 px-6 py-4 text-center shadow-2xl select-none"
				>
					<div
						class="flex items-center gap-2 text-xs font-bold tracking-wider text-brand-400 uppercase"
					>
						<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-brand-500"></span>
						Блок отключен
					</div>
					<p class="text-[11px] font-medium text-ink-400">
						Этот блок не будет отображаться для обычных (не авторизованных) пользователей.
					</p>
				</div>
			</div>
		{/if}

		<!-- Динамический рендеринг выбранного компонента с эффектом слайдера -->
		{#if selectedVersion === 'v5'}
			<div
				class="w-full"
				in:p1_fly={{ x: 1200, duration: 600 }}
				out:p1_fly={{ x: 1200, duration: 600 }}
			>
				<IncentivesV5 bind:data {editContext} {isEditable} />
			</div>
		{:else if selectedVersion === 'v4'}
			<div
				class="w-full"
				in:p1_fly={{ x: 1200, duration: 600 }}
				out:p1_fly={{ x: 1200, duration: 600 }}
			>
				<IncentivesV4 bind:data {editContext} {isEditable} />
			</div>
		{:else if selectedVersion === 'v3'}
			<div
				class="w-full"
				in:p1_fly={{ x: 1200, duration: 600 }}
				out:p1_fly={{ x: 1200, duration: 600 }}
			>
				<IncentivesV3 bind:data {editContext} {isEditable} />
			</div>
		{:else if selectedVersion === 'v2'}
			<div
				class="w-full"
				in:p1_fly={{ x: 1200, duration: 600 }}
				out:p1_fly={{ x: 1200, duration: 600 }}
			>
				<IncentivesV2 bind:data {editContext} {isEditable} />
			</div>
		{:else}
			<div
				class="w-full"
				in:p1_fly={{ x: -1200, duration: 600 }}
				out:p1_fly={{ x: -1200, duration: 600 }}
			>
				<IncentivesV1 bind:data {editContext} {isEditable} />
			</div>
		{/if}
	</div>
{/if}
