<script lang="ts">
	import ContentText from '../../ContentText.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import { promo2GalleryDestinations } from '$lib/yandex-direct/site-behavior';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		componentType,
		labels = {}
	}: PageComponentProps & {
		componentType: 'KitchensGallery' | 'WardrobesGallery';
		labels?: Partial<Record<string, string>>;
	} = $props();
</script>

<nav
	aria-label="Материалы и комплектация"
	class="grid gap-3 border-t border-border-light pt-6 sm:grid-cols-3"
>
	{#each promo2GalleryDestinations as { path, page } (path)}
		{@const slug = path.slice(1)}
		{@const text = labels[slug] ?? page}
		<a
			href={isEditable ? undefined : path}
			data-gallery-destination
			class="flex min-h-12 min-w-0 items-center justify-between gap-3 rounded-xl border border-border-light bg-surface-raised px-4 py-3 font-medium wrap-break-word text-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent md:gap-4 md:px-5"
		>
			<ContentText
				bind:data
				{editContext}
				{isEditable}
				{componentType}
				path={['copy', 'galleryLinks', slug]}
				fallback={text}
				label={text}
				richText={false}
			/>
			<span class="shrink-0" aria-hidden="true">→</span>
		</a>
	{/each}
</nav>
