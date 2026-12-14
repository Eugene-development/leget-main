<script lang="ts">
	// Артикул: 2.1.1.1 — см. docs/architecture/component-articles-map.md
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import HeroMobileBackground from '../../_parts/HeroMobileBackground.svelte';
	import { editableText } from '$lib/utils/editable-text';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { editStore } from '$lib/stores/edit.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { richTextToPlainText } from '$lib/utils/rich-text';
	import { resolveHeroLogoWidth, resolveHeroMobileLogoWidth, resolveHeroVideos } from '../media';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		logoWidthPreview = undefined,
		mobileLogoWidthPreview = undefined
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
		logoWidthPreview?: number;
		mobileLogoWidthPreview?: number;
	} = $props();

	const label = $derived(String(data?.label ?? ''));
	const hasLabel = $derived(richTextToPlainText(label).trim().length > 0);
	const desktopTitle = $derived(editableText(data?.title));
	const mobileTitle = $derived(editableText(data?.mobileTitle));
	const hasMobileTitle = $derived(richTextToPlainText(mobileTitle).trim().length > 0);
	const phoneTitle = $derived(hasMobileTitle ? mobileTitle : desktopTitle);
	const desktopTitleKey = 'HomeHero.title';
	const mobileTitleKey = 'HomeHero.mobileTitle';
	const desktopTitleLabel = 'Заголовок для компьютера';
	const mobileTitleLabel = 'Заголовок для телефона';

	const logoUrl = $derived(typeof data?.logoUrl === 'string' ? data.logoUrl.trim() : '');
	const logoWidth = $derived(logoWidthPreview ?? resolveHeroLogoWidth(data));
	const mobileLogoWidth = $derived(mobileLogoWidthPreview ?? resolveHeroMobileLogoWidth(data));

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	let heroVisible = $state(false);
	let videoEls = $state<HTMLVideoElement[]>([]);
	let isDesktop = $state(false);
	let titleElement = $state<HTMLHeadingElement | null>(null);
	const activeTitleKey = $derived(editStore.activeField?.key);
	const editingMobileTitle = $derived(
		isEditable &&
			(activeTitleKey === mobileTitleKey || (!isDesktop && activeTitleKey !== desktopTitleKey))
	);

	function saveDesktopTitle(value: string) {
		return saveField('title', value);
	}

	function saveMobileTitle(value: string) {
		return saveField('mobileTitle', value);
	}

	function openTitleEditor(field: 'title' | 'mobileTitle') {
		const forPhone = field === 'mobileTitle';
		editStore.open({
			key: forPhone ? mobileTitleKey : desktopTitleKey,
			kind: 'text',
			label: forPhone ? mobileTitleLabel : desktopTitleLabel,
			value: forPhone ? phoneTitle : desktopTitle,
			multiline: false,
			richText: true,
			defaultFontSize: titleElement ? getComputedStyle(titleElement).fontSize : undefined,
			onSave: forPhone ? saveMobileTitle : saveDesktopTitle
		});
	}

	const heroVideos = $derived(resolveHeroVideos(data));
	const videoSourceKey = $derived(JSON.stringify(heroVideos));
	let activeVideo = $derived.by(() => {
		videoSourceKey;
		return 0;
	});
	let videoPlaying = $derived.by(() => {
		videoSourceKey;
		isDesktop;
		return false;
	});

	function onVideoTimeUpdate(i: number) {
		const el = videoEls[i];
		if (!el || i !== activeVideo) return;
		if (el.duration && el.currentTime >= el.duration - 0.5) {
			const next = (i + 1) % heroVideos.length;
			const nextEl = videoEls[next];
			if (!nextEl || nextEl.error) return;
			el.pause();
			nextEl.currentTime = 0;
			activeVideo = next;
			void nextEl.play().catch(() => {
				if (videoEls[next] === nextEl) activeVideo = i;
			});
		}
	}

	onMount(() => {
		heroVisible = true;
		const desktop = window.matchMedia('(min-width: 768px)');
		const syncDesktop = () => {
			activeVideo = 0;
			isDesktop = desktop.matches;
		};
		syncDesktop();
		desktop.addEventListener('change', syncDesktop);
		return () => desktop.removeEventListener('change', syncDesktop);
	});
</script>

<section class="home-hero relative overflow-hidden bg-surface" id="hero">
	<HeroMobileBackground
		poster={typeof data.mobileBackgroundPoster === 'string'
			? data.mobileBackgroundPoster
			: undefined}
		imageOnly
	/>
	<div class="absolute inset-0 hidden md:block">
		<!-- Desktop: crossfade videos -->
		{#if isDesktop}
			{#key videoSourceKey}
				{#each heroVideos as src, i (i)}
					<video
						{src}
						autoplay={i === 0}
						preload={i === 0 ? 'auto' : 'metadata'}
						muted
						playsinline
						bind:this={videoEls[i]}
						onplaying={() => {
							if (i === activeVideo) videoPlaying = true;
						}}
						ontimeupdate={() => onVideoTimeUpdate(i)}
						class={[
							'absolute inset-0 hidden h-full w-full object-cover transition-opacity duration-[1500ms] ease-in-out md:block',
							activeVideo === i && videoPlaying ? 'opacity-100' : 'opacity-0'
						]}
					></video>
				{/each}
			{/key}
		{/if}
		<div
			class="absolute inset-0 hidden bg-linear-to-r from-white/85 via-white/50 to-transparent md:block"
		></div>
		<div
			class="absolute inset-0 hidden bg-gradient-to-t from-white/40 to-transparent md:block"
		></div>
	</div>

	<!-- Content -->
	<div
		class="home-hero-content relative z-10 flex items-start pt-7 pb-20 md:items-center md:py-0"
	>
		<div class="p2-container mx-auto w-full">
			<div class="max-w-2xl">
				<!-- Label -->
				{#if isEditable || hasLabel}
					<div
						class="mb-2 opacity-0 md:mb-6"
						class:animate-fade-up={heroVisible}
						style="animation-delay: 0.3s"
					>
						<EditableField
							fieldKey="HomeHero.label"
							label="Лейбл"
							value={label}
							{isEditable}
							inline
							onSave={(v) => saveField('label', v)}
						>
							{#snippet children(displayValue)}
								<svelte:element
									this={isEditable ? 'span' : 'a'}
									href={isEditable ? undefined : '/showrooms'}
									class="inline-flex min-h-11 max-w-full items-center justify-center gap-2 border border-secondary/30 bg-white/60 px-3 py-2 text-[11px] leading-normal tracking-[0.14em] wrap-break-word text-secondary uppercase backdrop-blur-sm md:min-h-0 md:px-4 md:py-2 md:tracking-[0.25em] {isEditable
										? ''
										: 'transition-colors hover:border-secondary hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary'}"
								>
									<RichText value={displayValue} />
								</svelte:element>
							{/snippet}
						</EditableField>
					</div>
				{/if}

				<!-- Heading -->
				<EditableField
					fieldKey={editingMobileTitle ? mobileTitleKey : desktopTitleKey}
					label="Заголовок"
					value={editingMobileTitle ? phoneTitle : desktopTitle}
					{isEditable}
					onSave={editingMobileTitle ? saveMobileTitle : saveDesktopTitle}
					visibilityKey="title"
					visibilityLabel="заголовок"
					class="block"
				>
					{#snippet editActions()}
						<div class="grid min-w-0 gap-1">
							<button
								type="button"
								onclick={() => openTitleEditor('mobileTitle')}
								data-goal-ignore="Редактирование мобильного заголовка владельцем сайта"
								class="cursor-pointer rounded-lg px-2 py-3.5 text-left text-sm leading-snug hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-link-400"
							>
								{mobileTitleLabel}
							</button>
							<button
								type="button"
								onclick={() => openTitleEditor('title')}
								data-goal-ignore="Редактирование заголовка для компьютера владельцем сайта"
								class="cursor-pointer rounded-lg px-2 py-3.5 text-left text-sm leading-snug hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-link-400"
							>
								{desktopTitleLabel}
							</button>
						</div>
					{/snippet}
					{#snippet children(displayValue)}
						<h1
							bind:this={titleElement}
							class="home-hero-title text-page-title text-primary opacity-0"
							class:has-logo={logoUrl}
							style="font-family: var(--font-heading); animation-delay: 0.5s"
							class:animate-fade-up={heroVisible}
						>
							{#if logoUrl}
								<span
									class="home-hero-logo mr-[0.25em] inline-block max-w-[40%] align-text-bottom md:max-w-none"
									style:--home-hero-logo-width={`${logoWidth}px`}
									style:--home-hero-logo-width-mobile={`${mobileLogoWidth}px`}
								>
									<ImageFallback
										imagePath={['logoUrl']}
										src={logoUrl}
										alt="Логотип компании"
										class="h-auto w-full object-contain"
									/>
								</span>
							{/if}
							{#if !isEditable && hasMobileTitle}
								<span class="md:hidden"><RichText value={mobileTitle} /></span>
								<span class="hidden md:inline"><RichText value={displayValue} /></span>
							{:else}
								<RichText value={displayValue} />
							{/if}
						</h1>
					{/snippet}
				</EditableField>

				<!-- Description -->
				<div
					class="mt-3 max-w-2xl py-2 opacity-0 md:mt-8 md:bg-white/10 md:py-4 md:pr-4 md:backdrop-blur-sm"
					class:animate-fade-up={heroVisible}
					style="animation-delay: 0.7s"
				>
					<EditableField
						fieldKey="HomeHero.description"
						label="Описание"
						value={String(data?.description ?? '')}
						{isEditable}
						multiline
						onSave={(v) => saveField('description', v)}
					>
						{#snippet children(displayValue)}
							<p
								class="text-prose font-light text-primary max-md:[@media(max-height:700px)]:text-base max-md:[@media(max-height:700px)]:leading-snug"
							>
								<RichText value={displayValue} />
							</p>
						{/snippet}
					</EditableField>
				</div>

				<!-- CTA Buttons -->
				<div
					class="mt-4 grid max-w-sm grid-cols-1 gap-2.5 opacity-0 min-[440px]:grid-cols-2 md:mt-8 md:flex md:max-w-none md:flex-wrap md:items-center md:gap-4"
					class:animate-fade-up={heroVisible}
					style="animation-delay: 0.9s"
				>
					<EditableField
						fieldKey="HomeHero.ctaPrimary"
						label="Кнопка «Выездной дизайнер»"
						value={editableText(data?.ctaPrimary, 'Выездной дизайнер')}
						{isEditable}
						onSave={(v) => saveField('ctaPrimary', v)}
					>
						{#snippet children(displayValue)}
							<button
								class="group inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-primary bg-primary px-4 py-3 text-center text-xs tracking-[0.08em] text-inverse uppercase transition-all duration-500 hover:border-secondary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary max-md:h-full max-md:w-full md:min-h-0 md:gap-3 md:px-8 md:py-4 md:tracking-[0.15em]"
								type="button"
								data-metrika-goal="pages_home_hero_open"
								data-goal-action="open"
								onclick={() => {
									if (!isEditable) openPromo2Form('home-designer', '');
								}}
							>
								<span class="min-w-0 wrap-anywhere"><RichText value={displayValue} /></span>
								<svg
									class="size-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 md:size-4"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									stroke-width="1.5"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
									/>
								</svg>
							</button>
						{/snippet}
					</EditableField>

					<EditableField
						fieldKey="HomeHero.ctaSecondary"
						label="Кнопка «Запись в салон»"
						value={editableText(data?.ctaSecondary, 'Запись в салон')}
						{isEditable}
						onSave={(v) => saveField('ctaSecondary', v)}
					>
						{#snippet children(displayValue)}
							<button
								type="button"
								data-metrika-goal="pages_home_hero_showroom_open"
								data-goal-action="open"
								onclick={() => {
									if (!isEditable) openPromo2Form('showroom', '');
								}}
								class="group inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-border-medium bg-white/60 px-4 py-3 text-center text-xs tracking-[0.08em] text-primary uppercase backdrop-blur-sm transition-all duration-500 hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary max-md:h-full max-md:w-full md:min-h-0 md:gap-3 md:px-8 md:py-4 md:tracking-[0.15em]"
							>
								<span class="min-w-0 wrap-anywhere"><RichText value={displayValue} /></span>
							</button>
						{/snippet}
					</EditableField>
				</div>
			</div>
		</div>
	</div>

	<!-- Scroll Indicator -->
	<div
		class="absolute bottom-10 left-1/2 hidden -translate-x-1/2 opacity-0 md:block"
		class:animate-fade-in={heroVisible}
		style="animation-delay: 1.3s"
	>
		<div class="flex flex-col items-center gap-2">
			<span class="text-[10px] tracking-[0.3em] text-muted uppercase"
				><ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="Hero"
					path={['copy', 'scrollHint']}
					fallback={'Листайте'}
					label="Листайте"
				/></span
			>
			<div class="h-10 w-px bg-gradient-to-b from-text-muted to-transparent"></div>
		</div>
	</div>
</section>

<style>
	/* Let the first paragraph flow beside the logo. */
	.home-hero-title.has-logo :global(.rich-text > .rt-paragraph:first-child) {
		display: inline;
	}

	.home-hero {
		min-height: calc(100svh - var(--header-h, 72px));
	}

	.home-hero-logo {
		width: var(--home-hero-logo-width, 80px);
	}

	@media (width >= 768px) {
		.home-hero-content {
			min-height: calc(100svh - var(--header-h, 72px));
		}
	}

	@media (width < 768px) {
		.home-hero-logo {
			width: var(--home-hero-logo-width-mobile, var(--home-hero-logo-width, 80px));
		}

		.home-hero-content::before {
			position: absolute;
			z-index: -1;
			inset: 0 0 -6rem;
			pointer-events: none;
			content: '';
			background: linear-gradient(
				to bottom,
				rgb(255 255 255 / 88%),
				rgb(255 255 255 / 69%) calc(100% - 6rem),
				transparent
			);
		}

		.home-hero-title {
			--home-hero-title-size-limit: max(1rem, 10.5vw);
			font-size: min(var(--ds-font-page-title-size), var(--home-hero-title-size-limit));
			overflow-wrap: anywhere;
		}
	}

	@media (width < 768px) and (height <= 700px) {
		.home-hero-title {
			font-size: min(
				calc(var(--ds-font-page-title-size) * 0.74),
				var(--home-hero-title-size-limit)
			);
		}
	}
</style>
