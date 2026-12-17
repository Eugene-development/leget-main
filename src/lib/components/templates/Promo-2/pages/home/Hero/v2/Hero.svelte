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
	const description = $derived(String(data?.description ?? ''));
	const hasDescription = $derived(richTextToPlainText(description).trim().length > 0);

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

	const VIDEO_LOAD_TIMEOUT_MS = 1000;
	const desktopVideoActive = $derived(backgroundMedia === 'video' && isDesktop && !reduceMotion);
	let videoPlaying = $derived.by(() => {
		videoSourceKey;
		desktopVideoActive;
		return false;
	});
	let videoFallback = $derived.by(() => {
		videoSourceKey;
		desktopVideoActive;
		return false;
	});
	let switchingVideo = false;

	$effect(() => {
		videoSourceKey;
		desktopVideoActive;
		switchingVideo = false;
	});

	$effect(() => {
		if (!desktopVideoActive || videoPlaying || videoFallback) return;
		const timer = window.setTimeout(() => {
			videoFallback = true;
		}, VIDEO_LOAD_TIMEOUT_MS);
		return () => window.clearTimeout(timer);
	});

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	function advanceVideo(i: number) {
		const el = videoEls[i];
		if (!el || i !== activeVideo || switchingVideo) return;
		const next = (i + 1) % heroVideos.length;
		const nextEl = videoEls[next];
		if (!nextEl || nextEl === el || nextEl.error) {
			el.currentTime = 0;
			void el.play().catch(() => {
				if (!videoPlaying) videoFallback = true;
			});
			return;
		}
		switchingVideo = true;
		nextEl.muted = true;
		nextEl.currentTime = 0;
		activeVideo = next;
		void nextEl.play().then(
			() => {
				el.pause();
				switchingVideo = false;
			},
			() => {
				switchingVideo = false;
				if (videoEls[next] === nextEl) {
					activeVideo = i;
					el.currentTime = 0;
					void el.play().catch(() => {
						if (!videoPlaying) videoFallback = true;
					});
				}
			}
		);
	}

	function onVideoTimeUpdate(i: number) {
		const el = videoEls[i];
		if (!el || i !== activeVideo) return;
		if (el.duration && el.currentTime >= el.duration - 0.5) {
			advanceVideo(i);
		}
	}

	function onVideoError(i: number) {
		if (i !== activeVideo) return;
		const next = (i + 1) % heroVideos.length;
		const nextEl = videoEls[next];
		if (next !== i && nextEl && !nextEl.error) {
			advanceVideo(i);
			return;
		}
		if (!videoPlaying) videoFallback = true;
	}

	onMount(() => {
		const desktop = window.matchMedia('(min-width: 768px)');
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const syncDesktop = () => {
			activeVideo = 0;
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

<section class="home-hero-v2" class:h2-editable={isEditable} id="hero">
	<!-- Background Media -->
	{#if backgroundMedia === 'video'}
		<HeroMobileBackground poster={mobilePoster} {isEditable} />
		<div class="h2-media hidden md:block">
			{#if reduceMotion || (desktopVideoActive && videoFallback && !videoPlaying)}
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
							autoplay={i === 0}
							preload={i === 0 ? 'auto' : 'metadata'}
							muted
							playsinline
							aria-hidden="true"
							bind:this={videoEls[i]}
							onplaying={() => {
								if (i === activeVideo) {
									videoPlaying = true;
									videoFallback = false;
								}
							}}
							ontimeupdate={() => onVideoTimeUpdate(i)}
							onended={() => advanceVideo(i)}
							onerror={() => onVideoError(i)}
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
						fieldKey="HomeHero.title"
						label="Заголовок"
						value={desktopTitle}
						{isEditable}
						onSave={(value) => saveField('title', value)}
						visibilityKey="title"
						visibilityLabel="заголовок"
						class="block"
					>
						{#snippet children(displayValue)}
							<h1 class="h2-title text-page-title">
								<RichText value={displayValue} />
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
		</div>
	</div>
</section>
