<script lang="ts">
	import { CONTENT_DEVICE, type Device, type DevicePicker } from '$lib/utils/device-content';
	import { setContext, type Component as SvelteComponent } from 'svelte';
	import SingleVersionSettings from './SingleVersionSettings.svelte';
	import { provideImageEditing } from '$lib/utils/image-editing.svelte';
	import type { EditContext } from '$lib/utils/page-edit';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import PromoMotion from '$lib/motion/PromoMotion.svelte';
	import {
		animationsEnabled,
		PROMO_MOTION_CONTEXT,
		type PromoMotionContext
	} from '$lib/motion/promo';
	import {
		createEditableVisibility,
		EDITABLE_VISIBILITY_CONTEXT
	} from '$lib/utils/editable-visibility.svelte';

	let {
		component: Component,
		componentType,
		data = $bindable({}),
		editContext: sourceContext = null,
		viewport = 'desktop',
		isEditable = false,
		componentId = null,
		sitePhone = null,
		showSettings = false,
		settingsThemeDefault = null,
		promoMotion = false
	}: {
		component: SvelteComponent<PageComponentProps>;
		componentType: string;
		data: Record<string, unknown>;
		editContext: EditContext | null;
		viewport?: Device;
		isEditable: boolean;
		componentId?: string | null;
		sitePhone?: string | null;
		showSettings?: boolean;
		settingsThemeDefault?: 'light' | 'dark' | null;
		/** Only the page body of Promo-1 opts into motion. */
		promoMotion?: boolean;
	} = $props();

	// Only the selected component changes when the pencil opens a device editor.
	let target = $derived(viewport);
	const editContext = $derived(
		sourceContext?.device
			? { ...sourceContext, device: { ...sourceContext.device, target } }
			: sourceContext
	);
	setContext<DevicePicker>(CONTENT_DEVICE, {
		get current() {
			return target;
		},
		select(device) {
			const content = sourceContext?.device?.content(componentType, false);
			if (!content || target === device) return;
			target = device;
			data = content.read(device);
		}
	});

	const visibility = createEditableVisibility({
		getComponentType: () => componentType,
		getData: () => data,
		setData: (next) => (data = next),
		getEditContext: () => editContext
	});

	setContext(EDITABLE_VISIBILITY_CONTEXT, visibility);
	setContext<PromoMotionContext>(PROMO_MOTION_CONTEXT, {
		get supported() {
			return promoMotion;
		},
		get enabled() {
			return animationsEnabled(data);
		},
		get editable() {
			return isEditable;
		}
	});
	provideImageEditing({
		getData: () => data,
		setData: (next) => (data = next),
		getContext: () => editContext,
		isEditable: () => isEditable,
		getType: () => componentType
	});
</script>

{#snippet content()}
	{#if showSettings}
		<SingleVersionSettings
			bind:data
			{editContext}
			{isEditable}
			{componentType}
			resetId={componentId}
			themeToggle={settingsThemeDefault !== null}
			themeDefault={settingsThemeDefault ?? 'light'}
		/>
	{/if}

	<Component bind:data {editContext} {isEditable} {componentId} {sitePhone} />
{/snippet}

{#if promoMotion}
	<PromoMotion {data} {componentType} {isEditable}>{@render content()}</PromoMotion>
{:else}
	{@render content()}
{/if}
