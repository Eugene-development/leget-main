<script lang="ts">
	import { version } from '$app/environment';
	import {
		siteAppearanceStylesheet,
		siteAppearanceStylesheetHref
	} from '$lib/site-settings/appearance';

	let {
		value,
		designSystem = 'base',
		inline = false
	}: { value: unknown; designSystem?: string; inline?: boolean } = $props();
	// Only validated hex colors and fixed font/radius presets enter this CSS.
	// Svelte owns the head node in SSR and on navigation, including its removal.
	//
	// Сайты подключают таблицу внешним файлом: ~1,1 МБ не идут в каждую страницу,
	// браузер берёт её из кэша и не пересчитывает контраст при гидрации.
	// `inline` — только для автономных превью (пререндер `/_ds`), где сервера нет.
	const href = $derived(inline ? '' : siteAppearanceStylesheetHref(value, designSystem, version));
	const stylesheet = $derived(inline ? siteAppearanceStylesheet(value, designSystem) : '');
</script>

<svelte:head>
	{#if href}
		<link rel="stylesheet" {href} data-site-appearance />
	{:else if stylesheet}
		<svelte:element this={'style'} data-site-appearance>{stylesheet}</svelte:element>
	{/if}
</svelte:head>
