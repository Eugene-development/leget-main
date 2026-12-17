<script lang="ts">
	import { onMount } from 'svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';

	let { poster, isEditable = false }: { poster?: string; isEditable?: boolean } = $props();
	const mobileMedia = '(max-width: 767.98px)';
	const storage = 'https://storage.yandexcloud.net/leget-main/templates/promo-2/';
	const previews = [
		storage + 'mobile-hero-kitchen-preview.mp4',
		storage + 'mobile-hero-second-preview.mp4'
	];
	const defaultPoster = storage + 'mobile-hero-kitchen-poster.webp';
	const VIDEO_LOAD_TIMEOUT_MS = 1000;
	type NetworkPreferences = EventTarget & { saveData?: boolean; effectiveType?: string };

	let background: HTMLDivElement;
	let visible = $state(true);
	let pageVisible = $state(true);
	let reduceMotion = $state(false);
	let reduceData = $state(false);
	let mobile = $state(false);
	let videoEls = $state<HTMLVideoElement[]>([]);
	let activeIndex = $state(0);
	let shownIndex = $state(-1);
	let videoLoaded = $state(false);
	let fallbackVisible = $state(false);
	let switching = false;

	const videoEnabled = $derived(mobile && !reduceMotion && !reduceData);
	const playbackActive = $derived(videoEnabled && visible && pageVisible);
	const showStaticImage = $derived(
		mobile && (reduceMotion || reduceData || (fallbackVisible && !videoLoaded))
	);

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
		if (!videoEnabled) {
			activeIndex = 0;
			shownIndex = -1;
			videoLoaded = false;
			fallbackVisible = false;
			switching = false;
		}
	});

	$effect(() => {
		if (!videoEnabled || videoLoaded || fallbackVisible) return;
		const timer = window.setTimeout(() => {
			fallbackVisible = true;
		}, VIDEO_LOAD_TIMEOUT_MS);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		if (!videoEnabled) return;
		const el = videoEls[activeIndex];
		if (!el) return;
		if (playbackActive) {
			el.muted = true;
			if (el.paused) {
				void el.play().catch(() => {
					if (!videoLoaded) fallbackVisible = true;
				});
			}
		} else {
			el.pause();
		}
	});

	function onVideoPlaying(index: number) {
		if (index !== activeIndex) return;
		shownIndex = index;
		videoLoaded = true;
		fallbackVisible = false;
	}

	function advanceVideo(index: number) {
		const el = videoEls[index];
		if (!el || index !== activeIndex || switching) return;
		const next = (index + 1) % previews.length;
		const nextEl = videoEls[next];
		if (!nextEl || nextEl === el || nextEl.error) {
			el.currentTime = 0;
			void el.play().catch(() => {
				if (!videoLoaded) fallbackVisible = true;
			});
			return;
		}
		switching = true;
		nextEl.muted = true;
		nextEl.currentTime = 0;
		activeIndex = next;
		void nextEl.play().then(
			() => {
				el.pause();
				switching = false;
			},
			() => {
				switching = false;
				if (videoEls[next] === nextEl) {
					activeIndex = index;
					el.currentTime = 0;
					void el.play().catch(() => {
						if (!videoLoaded) fallbackVisible = true;
					});
				}
			}
		);
	}

	function onVideoTimeUpdate(index: number) {
		const el = videoEls[index];
		if (!el || index !== activeIndex) return;
		if (el.duration && el.currentTime >= el.duration - 0.5) {
			advanceVideo(index);
		}
	}

	function onVideoError(index: number) {
		if (index !== activeIndex) return;
		const next = (index + 1) % previews.length;
		const nextEl = videoEls[next];
		if (next !== index && nextEl && !nextEl.error) {
			advanceVideo(index);
			return;
		}
		if (!videoLoaded) fallbackVisible = true;
	}
</script>

<div bind:this={background} class="absolute inset-0 overflow-hidden md:hidden">
	{#if showStaticImage || isEditable}
		<ImageFallback
			imagePath={['mobileBackgroundPoster']}
			imageLabel="Телефон · Стоп-кадр видео"
			src={poster ?? defaultPoster}
			sourceMedia={mobileMedia}
			alt=""
			width="960"
			height="720"
			loading="eager"
			decoding="async"
			draggable="false"
			class={[
				'block h-full w-full object-cover',
				!showStaticImage && 'pointer-events-none opacity-0'
			]}
		/>
	{/if}
	{#if videoEnabled}
		{#each previews as src, index (src)}
			<video
				{src}
				autoplay={index === 0}
				preload={index === 0 ? 'auto' : 'metadata'}
				muted
				playsinline
				aria-hidden="true"
				bind:this={videoEls[index]}
				class={[
					'pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-700 ease-in-out',
					shownIndex === index ? 'opacity-100' : 'opacity-0'
				]}
				onplaying={() => onVideoPlaying(index)}
				ontimeupdate={() => onVideoTimeUpdate(index)}
				onended={() => advanceVideo(index)}
				onerror={() => onVideoError(index)}
			></video>
		{/each}
	{/if}
</div>
