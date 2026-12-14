<script lang="ts">
	import ImageFallback, { IMAGE_REVEAL_DURATION_MS } from '$lib/components/ImageFallback.svelte';

	let {
		poster,
		stopClass = 'right-3 bottom-6',
		imageOnly = false
	}: { poster?: string; stopClass?: string; imageOnly?: boolean } = $props();
	const mobileMedia = '(max-width: 767.98px)';
	const storage = 'https://storage.yandexcloud.net/leget-main/templates/promo-2/';
	const previews = [
		storage + 'mobile-hero-kitchen-preview.mp4',
		storage + 'mobile-hero-second-preview.mp4'
	];
	const defaultPoster = storage + 'mobile-hero-kitchen-poster.webp';
	type PreviewState = 'idle' | 'loading' | 'playing' | 'finished';
	type NetworkPreferences = EventTarget & { saveData?: boolean; effectiveType?: string };

	let background: HTMLDivElement;
	let visible = $state(false);
	let pageVisible = $state(true);
	let reduceMotion = $state(false);
	let reduceData = $state(false);
	let mobile = $state(false);
	let posterReady = $state(false);
	let preview = $state<PreviewState>('idle');
	let loadingIndex = $state(0);
	let shownIndex = $state(-1);
	const previewActive = $derived(preview === 'loading' || preview === 'playing');

	$effect(() => {
		if (imageOnly) return;
		const surface = background;
		if (!surface) return;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const mobileWidth = window.matchMedia(mobileMedia);
		const dataPreference = window.matchMedia('(prefers-reduced-data: reduce)');
		const connection = (navigator as Navigator & { connection?: NetworkPreferences }).connection;
		const syncMotion = () => (reduceMotion = motion.matches);
		const syncPage = () => (pageVisible = !document.hidden);
		const syncMobile = () => {
			mobile = mobileWidth.matches;
			if (mobile) checkPoster();
		};
		const syncData = () =>
			(reduceData =
				dataPreference.matches ||
				connection?.saveData === true ||
				connection?.effectiveType === 'slow-2g' ||
				connection?.effectiveType === '2g');
		syncMotion();
		syncPage();
		syncMobile();
		syncData();
		motion.addEventListener('change', syncMotion);
		mobileWidth.addEventListener('change', syncMobile);
		dataPreference.addEventListener('change', syncData);
		connection?.addEventListener('change', syncData);
		document.addEventListener('visibilitychange', syncPage);
		const observer =
			'IntersectionObserver' in window
				? new IntersectionObserver(([entry]) => (visible = entry.intersectionRatio >= 0.2), {
						threshold: 0.2
					})
				: undefined;
		observer?.observe(surface);
		return () => {
			observer?.disconnect();
			motion.removeEventListener('change', syncMotion);
			mobileWidth.removeEventListener('change', syncMobile);
			dataPreference.removeEventListener('change', syncData);
			connection?.removeEventListener('change', syncData);
			document.removeEventListener('visibilitychange', syncPage);
		};
	});

	$effect(() => {
		const eligible = !imageOnly && mobile && visible && pageVisible && !reduceMotion && !reduceData;
		if (previewActive) {
			if (!eligible) finishPreview();
			return;
		}
		if (preview !== 'idle' || !eligible || !posterReady) return;
		const timer = window.setTimeout(() => (preview = 'loading'), IMAGE_REVEAL_DURATION_MS);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		if (preview !== 'loading') return;
		const timer = window.setTimeout(finishPreview, 5000);
		return () => window.clearTimeout(timer);
	});

	function checkPoster() {
		const poster = background.querySelector<HTMLImageElement>('img');
		// Cached images may load before hydration. The desktop picture fallback is an inline pixel.
		posterReady =
			!poster ||
			(poster.complete && poster.naturalWidth > 1 && !poster.currentSrc.startsWith('data:'));
	}

	function finishPreview() {
		preview = 'finished';
	}

	function onPreviewPlaying(index: number) {
		if (preview !== 'loading' || index !== loadingIndex) return;
		shownIndex = index;
		preview = 'playing';
	}

	function onPreviewEnded(index: number) {
		if (preview !== 'playing' || index !== loadingIndex) return;
		if (index + 1 === previews.length) {
			finishPreview();
			return;
		}
		// Leave the previous frame visible while the next source starts.
		loadingIndex = index + 1;
		preview = 'loading';
	}

	function onPreviewError(index: number) {
		if (previewActive && index === loadingIndex) finishPreview();
	}

	function playPreview(video: HTMLVideoElement, index: number) {
		let active = true;
		video.muted = true;
		void video.play().catch(() => {
			if (active) onPreviewError(index);
		});
		return () => {
			active = false;
			video.pause();
			video.removeAttribute('src');
			video.load();
		};
	}
</script>

<div bind:this={background} class="absolute inset-0 overflow-hidden md:hidden">
	<ImageFallback
		imagePath={['mobileBackgroundPoster']}
		imageLabel={imageOnly ? 'Телефон · Фоновое изображение' : 'Телефон · Стоп-кадр видео'}
		src={poster ?? defaultPoster}
		sourceMedia={mobileMedia}
		alt=""
		width="960"
		height="720"
		loading="eager"
		onload={imageOnly ? undefined : checkPoster}
		onerror={imageOnly ? undefined : () => (posterReady = true)}
		decoding="async"
		draggable="false"
		class="block h-full w-full object-cover"
	/>
	{#if !imageOnly && previewActive}
		{#each previews.slice(0, loadingIndex + 1) as src, index (src)}
			<video
				{src}
				muted
				playsinline
				preload="none"
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 size-full object-cover"
				class:opacity-0={shownIndex !== index}
				onplaying={() => onPreviewPlaying(index)}
				onended={() => onPreviewEnded(index)}
				onerror={() => onPreviewError(index)}
				{@attach (video: HTMLVideoElement) => playPreview(video, index)}
			></video>
		{/each}
		<button
			type="button"
			class={`absolute z-20 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${stopClass}`}
			aria-label="Остановить фоновое видео"
			data-goal-ignore="Остановка декоративного видео"
			onclick={finishPreview}
		>
			<span class="grid size-8 place-items-center rounded-full bg-ink-950/85">
				<span class="size-2.5 rounded-xs bg-white" aria-hidden="true"></span>
			</span>
		</button>
	{/if}
</div>
