<script lang="ts">
	import { onMount } from 'svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';

	let { poster }: { poster?: string } = $props();
	const mobileMedia = '(max-width: 767.98px)';
	const storage = 'https://storage.yandexcloud.net/leget-main/templates/promo-2/';
	const previewVideo = storage + 'mobile-hero-kitchen-preview.mp4';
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
	const previewActive = $derived(preview === 'loading' || preview === 'playing');

	onMount(() => {
		const surface = background;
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
		const eligible = mobile && visible && pageVisible && !reduceMotion && !reduceData;
		if (previewActive) {
			if (!eligible) finishPreview();
			return;
		}
		if (preview !== 'idle' || !eligible || !posterReady) return;
		const timer = window.setTimeout(() => (preview = 'loading'), 350);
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

	function playPreview(video: HTMLVideoElement) {
		let active = true;
		video.muted = true;
		void video.play().catch(() => {
			if (active) finishPreview();
		});
		return () => {
			active = false;
			video.pause();
			video.removeAttribute('src');
			video.load();
		};
	}
</script>

<div bind:this={background} class="absolute inset-0 overflow-hidden bg-surface md:hidden">
	<ImageFallback
		imagePath={['mobileBackgroundPoster']}
		imageLabel="Телефон · Стоп-кадр видео"
		src={poster ?? defaultPoster}
		sourceMedia={mobileMedia}
		alt=""
		width="960"
		height="720"
		loading="eager"
		onload={checkPoster}
		onerror={() => (posterReady = true)}
		decoding="async"
		draggable="false"
		class="block h-full w-full object-cover"
	/>
	{#if previewActive}
		<video
			src={previewVideo}
			muted
			playsinline
			preload="none"
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 size-full object-cover"
			class:opacity-0={preview !== 'playing'}
			onplaying={() => {
				if (preview === 'loading') preview = 'playing';
			}}
			onended={finishPreview}
			onerror={finishPreview}
			{@attach playPreview}
		></video>
	{/if}
</div>
