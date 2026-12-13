<script lang="ts">
	import { publicMediaUrl } from '$lib/utils/public-media';

	// Название выводится текстом рядом, даже если сеть недоступна.
	let { src, size = 'card' }: { src?: string | null; size?: 'card' | 'menu' | 'hero' } = $props();
	const sizes = {
		card: 'h-14 w-32 p-2',
		menu: 'h-8 w-12 p-1',
		hero: 'mb-5 h-20 w-48 p-3'
	};
	let failed = $state<string | null>(null);
</script>

{#if src && src !== failed}
	{#key src}
		<img
			src={publicMediaUrl(src)}
			alt=""
			class="max-w-full shrink-0 rounded-lg bg-surface-raised object-contain {sizes[size]}"
			loading={size === 'hero' ? 'eager' : 'lazy'}
			onerror={() => (failed = src ?? null)}
		/>
	{/key}
{/if}
