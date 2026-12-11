<script lang="ts">
	import { mobileHeaderAction } from '$lib/utils/mobile-header-actions.svelte';
	import ArticleBadge from '$lib/components/ArticleBadge.svelte';
	import SideDrawer from '$lib/components/SideDrawer.svelte';
	import { getLayoutComponentArticle, type EditContext } from '$lib/utils/page-edit';
	import { MediaQuery } from 'svelte/reactivity';
	import { stickyComponentControls } from '$lib/utils/sticky-component-controls';
	import type { Snippet } from 'svelte';

	let {
		editContext = null,
		isEditable = false,
		type,
		title,
		children
	}: {
		editContext?: EditContext | null;
		isEditable?: boolean;
		type: 'Header' | 'Footer';
		title: string;
		children?: Snippet<[EditContext]>;
	} = $props();

	const mobile = new MediaQuery('(max-width: 767px)');
	let trigger = $state<HTMLButtonElement>();
	$effect(() => {
		if (trigger && !mobile.current) return stickyComponentControls(trigger)?.destroy;
	});
	let open = $state(false);
	const article = $derived(
		editContext?.templateId != null
			? getLayoutComponentArticle(editContext.templateId, type, 1)
			: null
	);
	mobileHeaderAction('Меню', () => isEditable && !!editContext && type === 'Header', () => (open = true));
</script>

{#if isEditable && editContext}
	<button
		bind:this={trigger}
		data-field-toolbar-anchor
		type="button"
		class="flex max-md:min-h-11 cursor-pointer items-center justify-center rounded-2xl border border-on-dark/10 bg-ink-950/75 p-2.5 text-on-dark shadow-2xl backdrop-blur-xl transition-colors duration-300 hover:border-on-dark/25 active:scale-95"
		onclick={() => (open = true)}
		data-goal-ignore="Настройки компонента владельцем сайта"
		title="Настройки компонента"
		aria-label="Настройки компонента {title}"
	>
		<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
			<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
			<circle cx="9" cy="6" r="2" fill="currentColor" />
			<circle cx="15" cy="12" r="2" fill="currentColor" />
			<circle cx="8" cy="18" r="2" fill="currentColor" />
		</svg>
		{#if type === 'Footer'}<span class="ml-2 md:hidden">Подвал</span>{/if}
	</button>

	<SideDrawer bind:open {title}>
		<div class="flex flex-col gap-6">
			<div class="flex items-center gap-2">
				<span class="text-xs font-semibold tracking-[0.2em] text-on-dark/40 uppercase">
					Артикул
				</span>
				{#if article}
					<ArticleBadge {article} sectionLabel="Раздел" align="left" />
				{/if}
			</div>
			{@render children?.(editContext)}
		</div>
	</SideDrawer>
{/if}
