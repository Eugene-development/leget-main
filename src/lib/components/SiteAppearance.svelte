<script lang="ts">
	import { version } from '$app/environment';
	import {
		contrastScopeForTemplate,
		siteAppearanceStylesheet,
		siteAppearanceStylesheetHref
	} from '$lib/site-settings/appearance';

	let {
		value,
		designSystem = 'base',
		templateId = null,
		inline = false
	}: {
		value: unknown;
		designSystem?: string;
		templateId?: number | null;
		inline?: boolean;
	} = $props();
	// Only validated hex colors and fixed font/radius presets enter this CSS.
	// Svelte owns the head node in SSR and on navigation, including its removal.
	//
	// Сайты подключают таблицу внешним файлом: таблица не идёт в HTML каждой
	// страницы, браузер берёт её из кэша и не пересчитывает контраст при гидрации.
	// Для Promo-2 (`templateId === 2`) запрашивается компактный набор переменных.
	// `inline` — только для автономных превью (пререндер `/_ds`), где сервера нет.
	const href = $derived(
		inline ? '' : siteAppearanceStylesheetHref(value, designSystem, version, templateId)
	);
	const stylesheet = $derived(
		inline
			? siteAppearanceStylesheet(value, designSystem, contrastScopeForTemplate(templateId))
			: ''
	);
</script>

<svelte:head>
	{#if href}
		<link rel="stylesheet" {href} data-site-appearance />
	{:else if stylesheet}
		<svelte:element this={'style'} data-site-appearance>{stylesheet}</svelte:element>
	{/if}
</svelte:head>
