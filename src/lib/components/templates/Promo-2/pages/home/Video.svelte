<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.1.6.1 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import RichText from '$lib/components/RichText.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Video', updated);
		data = updated;
	}

	let visible = $state(false);
	let sectionEl: HTMLElement;
	let videoEl: HTMLVideoElement;

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.1 }
		);
		if (sectionEl) observer.observe(sectionEl);

		let playbackTimer: ReturnType<typeof setTimeout> | undefined;
		let frame: number | undefined;
		let playbackEligible = false;
		let disposed = false;

		function cancelPlaybackTimer() {
			clearTimeout(playbackTimer);
			playbackTimer = undefined;
		}

		function updatePlayback() {
			const rect = videoEl.getBoundingClientRect();
			const center = rect.top + rect.height / 2;
			const inCenter = center >= window.innerHeight * 0.35 && center <= window.innerHeight * 0.65;
			const fullyVisible =
				rect.top >= 0 &&
				rect.bottom <= window.innerHeight &&
				rect.left >= 0 &&
				rect.right <= window.innerWidth;
			const canPlay = !document.hidden && (inCenter || fullyVisible);

			if (!canPlay) {
				playbackEligible = false;
				cancelPlaybackTimer();
				videoEl.pause();
			} else if (!playbackEligible) {
				playbackEligible = true;
				playbackTimer = setTimeout(() => {
					playbackTimer = undefined;
					updatePlayback();
					if (!playbackEligible || disposed) return;
					void videoEl
						.play()
						.then(() => {
							if (!playbackEligible || disposed || document.hidden) videoEl.pause();
						})
						.catch(() => {
							// Browser autoplay restrictions leave the native controls available.
						});
				}, 1000);
			}
		}

		function schedulePlaybackUpdate() {
			if (frame !== undefined) return;
			frame = requestAnimationFrame(() => {
				frame = undefined;
				updatePlayback();
			});
		}

		window.addEventListener('scroll', schedulePlaybackUpdate, { passive: true, capture: true });
		window.addEventListener('resize', schedulePlaybackUpdate);
		document.addEventListener('visibilitychange', updatePlayback);
		updatePlayback();

		return () => {
			disposed = true;
			observer.disconnect();
			cancelPlaybackTimer();
			if (frame !== undefined) cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedulePlaybackUpdate, true);
			window.removeEventListener('resize', schedulePlaybackUpdate);
			document.removeEventListener('visibilitychange', updatePlayback);
			videoEl.pause();
		};
	});
</script>

<section class="relative z-10 mt-10 pb-12 sm:mt-16 sm:pb-20 lg:mt-24 lg:pb-32" bind:this={sectionEl}>
	<div class="p2-container mx-auto">
		<!-- Section Header -->
		<div class="mb-8 opacity-0 transition-all duration-700 sm:mb-12" use:reveal={'animate-fade-up'}>
			<EditableField
				fieldKey="Video.label"
				label="Лейбл"
				value={editableText(data?.label, 'Производство')}
				{isEditable}
				onSave={(v) => saveField('label', v)}
			>
				{#snippet children(displayValue)}
					<span class="text-[11px] tracking-[0.3em] text-secondary uppercase"
						><RichText value={displayValue} /></span
					>
				{/snippet}
			</EditableField>

			<EditableField
				fieldKey="Video.heading"
				label="Заголовок"
				value={editableText(data?.heading, 'Как создаётся наша мебель')}
				{isEditable}
				onSave={(v) => saveField('heading', v)}
				class="block"
			>
				{#snippet children(displayValue)}
					<h2
						class="mt-3 text-section-title text-primary"
						style="font-family: var(--font-heading);"
					>
						<RichText value={displayValue} />
					</h2>
				{/snippet}
			</EditableField>
		</div>

		<div
			class="relative overflow-hidden rounded-xl opacity-0 shadow-[0_28px_60px_-12px] shadow-primary/40 sm:rounded-2xl lg:rounded-3xl"
			use:reveal={"animate-scale-in"}
		>
			<video
				bind:this={videoEl}
				class="aspect-[16/10] w-full bg-black object-cover lg:aspect-auto lg:h-[720px]"
				controls
				muted
				playsinline
				preload="metadata"
			>
				<source
					src="{String(
						data?.src ?? 'https://storage.yandexcloud.net/leget-main/templates/promo-2/zov.mp4'
					)}#t=3"
					type="video/mp4"
				/>
			</video>
			<!-- Video overlay gradient -->
			<div
				class="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/30 via-transparent to-primary/10"
			></div>
		</div>
	</div>
</section>
