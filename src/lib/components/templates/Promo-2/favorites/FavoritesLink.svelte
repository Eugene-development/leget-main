<script lang="ts">
	import Heart from './Heart.svelte';
	import { readFavorites, subscribeFavorites } from './storage';
	let { onclick }: { onclick?: () => void } = $props();
	let count = $state(0);
	$effect(() => {
		count = readFavorites().length;
		return subscribeFavorites((items) => {
			count = items.length;
		});
	});
</script>

<a
	href="/favorites"
	{onclick}
	data-goal-ignore="Переход в избранное без формы"
	aria-label={`Избранное${count ? `, сохранено: ${count}` : ''}`}
	title="Избранное"
	class="group/favorite relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a84444]"
>
	<Heart
		filled={count > 0}
		colorClass="text-[#a84444] group-hover/favorite:text-[#8f3838] group-focus-visible/favorite:text-[#8f3838]"
	/>
	{#if count > 0}<span
			data-ds-contrast-ignore
			class="absolute -top-0.5 -right-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#a84444] px-1 text-[10px] leading-none font-medium text-white tabular-nums"
			aria-hidden="true">{count}</span
		>{/if}
</a>
