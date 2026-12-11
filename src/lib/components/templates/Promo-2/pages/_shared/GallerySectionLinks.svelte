<script lang="ts">
	import ContentText from '../../ContentText.svelte';
	import type { PageComponentProps } from '$lib/components/templates/types';
	import { promo2GalleryDestinations } from '$lib/yandex-direct/site-behavior';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		componentType
	}: PageComponentProps & { componentType: 'KitchensGallery' | 'WardrobesGallery' } = $props();
</script>

<nav
	aria-label="Материалы и комплектация"
	class="grid gap-3 border-t border-border-light pt-6 sm:grid-cols-3"
>
	{#each promo2GalleryDestinations as { path, page } (path)}
		<a
			href={isEditable ? undefined : path}
			data-gallery-destination
			class="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-border-light bg-surface-raised px-5 py-3 font-medium text-primary hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
		>
			<ContentText
				bind:data
				{editContext}
				{isEditable}
				{componentType}
				path={['copy', 'galleryLinks', path.slice(1)]}
				fallback={page}
				label={page}
				richText={false}
			/>
			<span aria-hidden="true">→</span>
		</a>
	{/each}
</nav>
