<script lang="ts">
	import type { PageComponentProps } from '$lib/components/templates/types';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { blockTheme } from '$lib/utils/block-theme';
	import Content from './ServiceHeroContent.svelte';
	import { serviceHeroes, type HeroType } from './serviceHeroes';
	import ServiceHeroScrollCue from './ServiceHeroScrollCue.svelte';
	let {
		componentType,
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: PageComponentProps & { componentType: HeroType } = $props();
</script>

<section
	class="p1-surface relative flex min-h-hero-fold items-center overflow-hidden"
	data-p1-theme={blockTheme(data, 'dark')}
>
	<div class="absolute inset-0 z-0">
		<ImageFallback
			imagePath={['hero_image']}
			src={String(
				data?.hero_image ??
					`https://storage.yandexcloud.net/leget-main/templates/promo-1/${serviceHeroes[componentType].image}`
			)}
			alt=""
			class="h-full w-full object-cover"
		/>
		<!-- Вуаль: приводит кадр к поверхности блока. Порог контраста держит не она, а плита. -->
		<div class="p1-veil absolute inset-0"></div>
	</div>

	<div class="relative z-10 mx-auto w-full max-w-7xl px-6 py-12 lg:px-8">
		<!--
			Плита под текстом: `p1-overlay` — единственная роль, непрозрачная во всех
			десяти сочетаниях систем и тем, поэтому только на ней текст поверх
			произвольного фото тенанта держит порог по построению, а не по удаче.
		-->
		<div
			class="p1-liquid-glass p1-border max-w-2xl rounded-4xl border px-6 py-10 sm:px-10 sm:py-12"
		>
			<Content {componentType} bind:data {editContext} {isEditable} />
		</div>
	</div>
	<ServiceHeroScrollCue />
</section>
