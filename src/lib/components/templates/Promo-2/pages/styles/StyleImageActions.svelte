<script lang="ts">
	import { reportPromo2Interest } from '$lib/yandex-direct/site-behavior';
	import { writeToClipboard } from '$lib/utils/clipboard';
	import { publicMediaUrl } from '$lib/utils/public-media';
	import { downloadImageWithLogo, resolveSiteLogoUrl } from '$lib/utils/watermark-download';
	import { page } from '$app/state';
	import Heart from '../../favorites/Heart.svelte';
	import {
		favoriteVariant,
		readFavorites,
		sameFavorite,
		subscribeFavorites,
		toggleFavorite,
		type FavoriteVariant
	} from '../../favorites/storage';

	let {
		id,
		title,
		description,
		image,
		logoUrl = ''
	}: {
		id?: string;
		title: string;
		description: string;
		image: string;
		logoUrl?: string;
	} = $props();

	const favoriteItem = $derived(favoriteVariant('style', { id, title, description, image }));

	let expanded = $state(false);
	let copied = $state(false);
	let favorited = $state(false);
	let downloading = $state(false);
	let downloadController: AbortController | null = null;
	let copyTimer: ReturnType<typeof setTimeout> | null = null;

	async function copyLink(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		if (typeof window === 'undefined' || !image) return;
		const resolved = new URL(publicMediaUrl(image), window.location.origin).href;
		const ok = await writeToClipboard(resolved);
		if (!ok) return;
		reportPromo2Interest(event, 'copy');
		copied = true;
		if (copyTimer) clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copied = false;
			copyTimer = null;
		}, 2000);
	}

	async function downloadImage(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		if (downloading || typeof window === 'undefined' || !image) return;
		const controller = new AbortController();
		downloadController = controller;
		downloading = true;
		try {
			await downloadImageWithLogo({
				imageUrl: image,
				filename: title || 'Стиль',
				logoUrl: resolveSiteLogoUrl(page.data, logoUrl),
				signal: controller.signal
			});
		} catch {
			if (!controller.signal.aborted) {
				window.open(publicMediaUrl(image), '_blank', 'noopener,noreferrer');
			}
		} finally {
			if (downloadController === controller) {
				downloading = false;
				downloadController = null;
			}
		}
	}

	function handleFavorite(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		const result = toggleFavorite(favoriteItem);
		favorited = result.selected;
		if (result.saved && result.selected) reportPromo2Interest(event, 'favorite');
	}

	function toggleExpanded(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		expanded = !expanded;
	}

	$effect(() => {
		const syncFavorites = (items: FavoriteVariant[]) => {
			favorited = items.some((entry) => sameFavorite(entry, favoriteItem));
		};
		syncFavorites(readFavorites());
		const unsubscribeFavorites = subscribeFavorites(syncFavorites);

		return () => {
			unsubscribeFavorites();
			if (copyTimer) clearTimeout(copyTimer);
			downloadController?.abort();
		};
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="group/actions absolute right-3 bottom-3 z-20 flex items-center rounded-full border border-border-light bg-surface/95 p-1 shadow-soft backdrop-blur-sm transition-shadow duration-300"
	onmouseleave={() => (expanded = false)}
>
	<div
		class={[
			'grid overflow-hidden transition-[grid-template-columns,opacity,margin] duration-300 ease-out motion-reduce:transition-none',
			expanded
				? 'mr-1 grid-cols-[1fr] opacity-100'
				: 'grid-cols-[0fr] opacity-0 group-focus-within/actions:mr-1 group-focus-within/actions:grid-cols-[1fr] group-focus-within/actions:opacity-100 group-hover/actions:mr-1 group-hover/actions:grid-cols-[1fr] group-hover/actions:opacity-100'
		]}
	>
		<div class="flex min-w-0 items-center gap-1">
			<!-- Скопировать ссылку -->
			<button
				type="button"
				onclick={copyLink}
				data-goal-ignore="Копирование ссылки на изображение стиля без формы"
				aria-label={copied ? `Ссылка скопирована: ${title}` : `Скопировать ссылку: ${title}`}
				title={copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
				class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<svg
					class="size-[18px]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					{#if copied}
						<path d="M20 6 9 17l-5-5" />
					{:else}
						<path
							d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71m2.25 5.82a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
						/>
					{/if}
				</svg>
			</button>

			<!-- Скачать -->
			<button
				type="button"
				onclick={downloadImage}
				disabled={downloading}
				data-goal-ignore="Скачивание изображения стиля без формы"
				aria-label={downloading ? `Скачивание: ${title}` : `Скачать: ${title}`}
				title="Скачать"
				class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60"
			>
				<svg
					class="size-[18px]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
				</svg>
			</button>

			<!-- В избранное -->
			<button
				type="button"
				onclick={handleFavorite}
				data-goal-ignore="Локальное избранное посетителя без отправки заявки"
				aria-label={favorited ? `Удалить из избранного: ${title}` : `В избранное: ${title}`}
				aria-pressed={favorited}
				title={favorited ? 'Удалить из избранного' : 'В избранное'}
				class="group/favorite flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-header-action-outline"
			>
				<Heart filled={favorited} class="size-[18px]" />
			</button>
		</div>
	</div>

	<!-- Кнопка-триггер -->
	<button
		type="button"
		onclick={toggleExpanded}
		data-goal-ignore="Раскрытие меню действий на изображении стиля"
		aria-label={`Действия с изображением: ${title}`}
		aria-expanded={expanded}
		title="Действия"
		class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary transition-colors hover:bg-surface-warm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
	>
		<svg
			class="size-[18px]"
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
		>
			<circle cx="5" cy="12" r="1.75" />
			<circle cx="12" cy="12" r="1.75" />
			<circle cx="19" cy="12" r="1.75" />
		</svg>
	</button>
</div>
