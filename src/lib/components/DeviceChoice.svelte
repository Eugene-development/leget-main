<script lang="ts">
	import { getContext } from 'svelte';
	import {
		CONTENT_DEVICE,
		devices,
		deviceKeys,
		type DevicePicker
	} from '$lib/utils/device-content';
	const picker = getContext<DevicePicker | undefined>(CONTENT_DEVICE);
</script>

{#if picker}
	<div
		role="group"
		aria-label="Устройство для редактирования блока"
		class="mt-3 flex flex-wrap gap-1"
	>
		{#each deviceKeys as target}
			<button
				type="button"
				aria-pressed={picker.current === target}
				class="rounded-lg px-2 py-2 text-xs text-on-dark hover:bg-on-dark/10 aria-pressed:bg-on-dark/20"
				data-goal-ignore="Выбор устройства для видимости блока"
				onclick={() => picker.select(target)}>{devices[target]}</button
			>
		{/each}
	</div>
{/if}
