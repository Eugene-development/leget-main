<script lang="ts">
	import { reportPromo2Interest } from '$lib/yandex-direct/site-behavior';
	import { galleryImageDownloadUrl, publicMediaUrl } from '$lib/utils/public-media';
	import Heart from '../../favorites/Heart.svelte';
	import {
		favoriteVariant,
		readFavorites,
		sameFavorite,
		subscribeFavorites,
		toggleFavorite,
		type FavoriteVariant
	} from '../../favorites/storage';

	const SAVED_STYLES_KEY = 'leget:promo2:saved-styles:v1';
	const SAVED_STYLES_EVENT = 'leget:promo2:saved-styles-changed';

	let {
		id,
		title,
		description,
		image
	}: {
		id?: string;
		title: string;
		description: string;
		image: string;
	} = $props();

	const saveKey = $derived(id || image);
	const favoriteItem = $derived(favoriteVariant('style', { id, title, description, image }));

	let expanded = $state(false);
	let saved = $state(false);
	let favorited = $state(false);
	let downloading = $state(false);
	let downloadController: AbortController | null = null;

	function readSavedIds(): string[] {
		if (typeof window === 'undefined') return [];
		try {
			const parsed = JSON.parse(window.localStorage.getItem(SAVED_STYLES_KEY) ?? '[]');
			return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
		} catch {
			return [];
		}
	}

	function toggleSaved(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		if (typeof window === 'undefined') return;
		const ids = readSavedIds();
		const exists = ids.includes(saveKey);
		const next = exists ? ids.filter((entry) => entry !== saveKey) : [...ids, saveKey];
		try {
			window.localStorage.setItem(SAVED_STYLES_KEY, JSON.stringify(next));
			saved = !exists;
			window.dispatchEvent(new Event(SAVED_STYLES_EVENT));
		} catch {
			// Игнорируем отказ localStorage в приватном режиме
		}
	}

	async function downloadImage(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		if (downloading || typeof window === 'undefined' || !image) return;
		const controller = new AbortController();
		downloadController = controller;
		downloading = true;
		try {
			const resolved = new URL(publicMediaUrl(image), window.location.origin).href;
			const response = await fetch(galleryImageDownloadUrl(resolved, window.location.origin), {
				signal: controller.signal
			});
			if (!response.ok) throw new Error('Download failed');
			const blob = await response.blob();
			if (!blob.type.startsWith('image/')) throw new Error('Invalid image');
			if (controller.signal.aborted) return;
			const extension = blob.type.split('/')[1].split('+')[0].replace('jpeg', 'jpg');
			const filename = title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Стиль';
			const blobUrl = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = blobUrl;
			link.download = `${filename}.${extension}`;
			document.body.appendChild(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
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

		const syncSaved = () => {
			saved = readSavedIds().includes(saveKey);
		};
		syncSaved();
		const onStorage = (event: StorageEvent) => {
			if (event.key === SAVED_STYLES_KEY || event.key === null) syncSaved();
		};
		if (typeof window !== 'undefined') {
			window.addEventListener(SAVED_STYLES_EVENT, syncSaved);
			window.addEventListener('storage', onStorage);
		}

		return () => {
			unsubscribeFavorites();
			if (typeof window !== 'undefined') {
				window.removeEventListener(SAVED_STYLES_EVENT, syncSaved);
				window.removeEventListener('storage', onStorage);
			}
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
			<!-- Сохранить -->
			<button
				type="button"
				onclick={toggleSaved}
				data-goal-ignore="Локальное сохранение стиля без формы"
				aria-label={saved ? `Убрать из сохранённых: ${title}` : `Сохранить: ${title}`}
				aria-pressed={saved}
				title={saved ? 'Сохранено' : 'Сохранить'}
				class="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<svg
					class="size-[18px]"
					viewBox="0 0 24 24"
					fill={saved ? 'currentColor' : 'none'}
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1Z" />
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
