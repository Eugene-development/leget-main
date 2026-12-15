<script lang="ts">
	import '$lib/components/templates/Promo-2/glass.css';
	// Артикул: 2.1.1.2 — см. docs/architecture/component-articles-map.md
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
	import {
		resolveHeroBackgroundImage,
		resolveHeroBackgroundMedia,
		resolveHeroLogoPlateOpacity,
		resolveHeroLogoWidth,
		resolveHeroMobileLogoWidth,
		resolveHeroVideos
	} from '../media';
	import '../hero.css';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		logoWidthPreview = undefined,
		mobileLogoWidthPreview = undefined,
		logoPlateOpacityPreview = undefined
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
		logoWidthPreview?: number;
		mobileLogoWidthPreview?: number;
		logoPlateOpacityPreview?: number;
	} = $props();

	const label = $derived(String(data?.label ?? ''));
	const hasLabel = $derived(richTextToPlainText(label).trim().length > 0);
	const desktopTitle = $derived(editableText(data?.title));
	const mobileTitle = $derived(editableText(data?.mobileTitle));
	const hasMobileTitle = $derived(richTextToPlainText(mobileTitle).trim().length > 0);
	const phoneTitle = $derived(hasMobileTitle ? mobileTitle : desktopTitle);
	const description = $derived(String(data?.description ?? ''));
	const hasDescription = $derived(richTextToPlainText(description).trim().length > 0);
	const desktopTitleKey = 'HomeHero.title';
	const mobileTitleKey = 'HomeHero.mobileTitle';
	const desktopTitleLabel = 'Заголовок для компьютера';
	const mobileTitleLabel = 'Заголовок для телефона';

	const logoUrl = $derived(typeof data?.logoUrl === 'string' ? data.logoUrl.trim() : '');
	const logoWidth = $derived(logoWidthPreview ?? resolveHeroLogoWidth(data));
	const mobileLogoWidth = $derived(mobileLogoWidthPreview ?? resolveHeroMobileLogoWidth(data));
	const logoPlate = $derived(data?.logoPlate !== false);
	const logoPlateOpacity = $derived(logoPlateOpacityPreview ?? resolveHeroLogoPlateOpacity(data));
	const logoPlateBorder = $derived(Math.round(14 + logoPlateOpacity * 0.55));
	const logoPlateRim = $derived(Math.round(18 + logoPlateOpacity * 0.7));
	const logoPlateRatio = $derived((logoPlateOpacity / 100).toFixed(2));

	const backgroundMedia = $derived(resolveHeroBackgroundMedia(data));
	const backgroundImage = $derived(resolveHeroBackgroundImage(data));
	const mobilePoster = $derived(
		typeof data?.mobileBackgroundPoster === 'string' && data.mobileBackgroundPoster.trim()
			? data.mobileBackgroundPoster.trim()
			: backgroundImage
	);

	const heroVideos = $derived(resolveHeroVideos(data));
	const videoSourceKey = $derived(JSON.stringify(heroVideos));
	let activeVideo = $derived.by(() => {
		videoSourceKey;
		return 0;
	});
	let videoEls = $state<HTMLVideoElement[]>([]);
	let isDesktop = $state(false);
	let reduceMotion = $state(false);
	let videoPaused = $state(false);
	let titleElement = $state<HTMLHeadingElement | null>(null);

	const activeTitleKey = $derived(editStore.activeField?.key);
	const editingMobileTitle = $derived(
		isEditable &&
			(activeTitleKey === mobileTitleKey || (!isDesktop && activeTitleKey !== desktopTitleKey))
	);
	const desktopVideoActive = $derived(backgroundMedia === 'video' && isDesktop && !reduceMotion);
	let videoPlaying = $derived.by(() => {
		videoSourceKey;
		desktopVideoActive;
		return false;
	});

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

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

	function onVideoTimeUpdate(i: number) {
		if (videoPaused) return;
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

	function toggleDesktopVideo() {
		const current = videoEls[activeVideo];
		if (!current) return;
		if (videoPaused) {
			videoPaused = false;
			void current.play().catch(() => {
				videoPaused = true;
			});
		} else {
			current.pause();
			videoPaused = true;
		}
	}

	onMount(() => {
		const desktop = window.matchMedia('(min-width: 768px)');
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const syncDesktop = () => {
			activeVideo = 0;
			videoPaused = false;
			isDesktop = desktop.matches;
		};
		const syncMotion = () => {
			reduceMotion = motion.matches;
		};
		syncDesktop();
		syncMotion();
		desktop.addEventListener('change', syncDesktop);
		motion.addEventListener('change', syncMotion);
		return () => {
			desktop.removeEventListener('change', syncDesktop);
			motion.removeEventListener('change', syncMotion);
		};
	});
</script>

<section
	class="home-hero-v2"
	class:h2-editable={isEditable}
	class:h2-video-mode={backgroundMedia === 'video'}
	id="hero"
>
	<!-- Background Media -->
	{#if backgroundMedia === 'video'}
		<HeroMobileBackground poster={mobilePoster} stopClass="top-4 right-4" />
		<div class="h2-media hidden md:block">
			{#if reduceMotion}
				<ImageFallback
					imagePath={['backgroundImage']}
					imageLabel="Фоновое изображение"
					src={backgroundImage}
					alt=""
					loading="eager"
					fetchpriority="high"
					class="h2-media-img"
				/>
			{/if}
			{#if desktopVideoActive}
				{#key videoSourceKey}
					{#each heroVideos as src, i (i)}
						<video
							{src}
							autoplay={i === 0 && !videoPaused}
							preload={i === 0 ? 'auto' : 'metadata'}
							muted
							playsinline
							aria-hidden="true"
							bind:this={videoEls[i]}
							onplaying={() => {
								if (i === activeVideo) videoPlaying = true;
							}}
							ontimeupdate={() => onVideoTimeUpdate(i)}
							class={[
								'h2-media-video',
								activeVideo === i && videoPlaying ? 'opacity-100' : 'opacity-0'
							]}
						></video>
					{/each}
				{/key}
			{/if}
		</div>
	{:else}
		<div class="h2-media">
			<ImageFallback
				imagePath={['backgroundImage']}
				imageLabel="Фоновое изображение"
				src={backgroundImage}
				alt=""
				loading="eager"
				fetchpriority="high"
				class="h2-media-img"
			/>
		</div>
	{/if}

	<!-- Cinematic Dark Scrim -->
	<div class="h2-scrim" aria-hidden="true"></div>

	<!-- Editorial Frame -->
	<div class="h2-frame p2-container">
		<!-- Top Band: Logo -->
		{#if logoUrl}
			<div class="h2-top">
				<div
					class="h2-logo-slot"
					class:h2-logo-plate={logoPlate}
					class:p2-glass-enter={logoPlate && !isEditable}
					style:--h2-logo-plate-fill={logoPlate ? `${logoPlateOpacity}%` : undefined}
					style:--h2-logo-plate-border={logoPlate ? `${logoPlateBorder}%` : undefined}
					style:--h2-logo-plate-rim={logoPlate ? `${logoPlateRim}%` : undefined}
					style:--h2-logo-plate-ratio={logoPlate ? logoPlateRatio : undefined}
				>
					<span
						class="h2-logo-frame p2-glass-copy"
						style:--h2-logo-width={`${logoWidth}px`}
						style:--h2-logo-width-mobile={`${mobileLogoWidth}px`}
					>
						<ImageFallback
							imagePath={['logoUrl']}
							src={logoUrl}
							alt="Логотип компании"
							class="h2-logo-img"
						/>
					</span>
				</div>
			</div>
		{/if}

		<!-- Open Showcase Space -->
		<div class="h2-stage-spacer" aria-hidden="true"></div>

		<!-- Bottom Editorial Stage -->
		<div>
			<div class="h2-stage">
				<!-- Left: Showroom Badge + Commanding Heading -->
				<div class="h2-heading-col">
					{#if isEditable || hasLabel}
						<div class="h2-label-wrap">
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
										class="h2-label-link"
									>
										<RichText value={displayValue} />
										{#if !isEditable}
											<svg
												class="h2-label-arrow"
												fill="none"
												viewBox="0 0 24 24"
												stroke="currentColor"
												stroke-width="1.5"
												aria-hidden="true"
											>
												<path
													stroke-linecap="round"
													stroke-linejoin="round"
													d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25"
												/>
											</svg>
										{/if}
									</svelte:element>
								{/snippet}
							</EditableField>
						</div>
					{/if}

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
							<h1 bind:this={titleElement} class="h2-title text-page-title">
								{#if !isEditable && hasMobileTitle}
									<span class="md:hidden"><RichText value={mobileTitle} /></span>
									<span class="hidden md:inline"><RichText value={displayValue} /></span>
								{:else}
									<RichText value={displayValue} />
								{/if}
							</h1>
						{/snippet}
					</EditableField>
				</div>

				<!-- Right: Description + CTA Buttons -->
				<div class="h2-details-col">
					{#if isEditable || hasDescription}
						<EditableField
							fieldKey="HomeHero.description"
							label="Описание"
							value={description}
							{isEditable}
							multiline
							onSave={(v) => saveField('description', v)}
						>
							{#snippet children(displayValue)}
								<p class="h2-description">
									<RichText value={displayValue} />
								</p>
							{/snippet}
						</EditableField>
					{/if}

					<div class="h2-actions">
						<EditableField
							fieldKey="HomeHero.ctaPrimary"
							label="Кнопка «Выездной дизайнер»"
							value={editableText(data?.ctaPrimary, 'Выездной дизайнер')}
							{isEditable}
							onSave={(v) => saveField('ctaPrimary', v)}
						>
							{#snippet children(displayValue)}
								<button
									type="button"
									class="h2-btn h2-btn--primary"
									data-metrika-goal="pages_home_hero_v2_open"
									data-goal-action="open"
									data-goal-label="Выездной дизайнер (вариант 2)"
									onclick={() => {
										if (!isEditable) openPromo2Form('home-designer', '');
									}}
								>
									<span class="min-w-0 wrap-anywhere"><RichText value={displayValue} /></span>
									<svg
										class="h2-btn-arrow"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										stroke-width="1.5"
										aria-hidden="true"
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
									class="h2-btn h2-btn--secondary"
									data-metrika-goal="pages_home_hero_v2_showroom_open"
									data-goal-action="open"
									data-goal-label="Запись в салон (вариант 2)"
									onclick={() => {
										if (!isEditable) openPromo2Form('showroom', '');
									}}
								>
									<span class="min-w-0 wrap-anywhere"><RichText value={displayValue} /></span>
								</button>
							{/snippet}
						</EditableField>
					</div>
				</div>
			</div>

			{#if desktopVideoActive}
				<div class="h2-footer-bar">
					<button
						type="button"
						class="h2-video-toggle"
						onclick={toggleDesktopVideo}
						aria-label={videoPaused
							? 'Воспроизвести фоновое видео'
							: 'Поставить фоновое видео на паузу'}
						aria-pressed={videoPaused}
						data-goal-ignore="Пауза фонового видео первого экрана"
					>
						{#if videoPaused}
							<svg class="size-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5.14v14l11-7-11-7z" />
							</svg>
						{:else}
							<svg class="size-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
							</svg>
						{/if}
					</button>
				</div>
			{/if}
		</div>
	</div>
</section>
