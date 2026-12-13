<script lang="ts">
	import { reportPromo2Interest } from '$lib/yandex-direct/site-behavior';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { editableText } from '$lib/utils/editable-text';
	// Артикул: 2.16.2.1 — см. docs/architecture/component-articles-map.md
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { publicMediaUrl } from '$lib/utils/public-media';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import FavoriteButton from '../../favorites/FavoriteButton.svelte';
	import Heart from '../../favorites/Heart.svelte';
	import { readFavorites, subscribeFavorites, type FavoriteVariant } from '../../favorites/storage';
	import GalleryPhotoDialog from '../_shared/GalleryPhotoDialog.svelte';
	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();
	let items = $state<FavoriteVariant[]>([]);
	let ready = $state(false);
	let filter = $state<'all' | 'kitchen' | 'wardrobe' | 'style'>('all');
	let selectedPhoto = $state<{ item: FavoriteVariant; image: string } | null>(null);
	$effect(() => {
		items = readFavorites();
		ready = true;
		return subscribeFavorites((value) => {
			items = value;
		});
	});
	const visibleItems = $derived(items.filter((item) => filter === 'all' || item.kind === filter));
	const filters = [
		{ key: 'all', label: 'Все' },
		{ key: 'kitchen', label: 'Кухни' },
		{ key: 'wardrobe', label: 'Шкафы' },
		{ key: 'style', label: 'Стили' }
	] as const;
	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'FavoritesGallery', updated);
		data = updated;
	}
</script>

<section class="min-h-[50vh] bg-surface py-12 md:py-16" aria-busy={!ready}>
	<div class="p2-container mx-auto">
		<div
			class="flex flex-wrap items-center justify-between gap-6 border-b border-border-light pb-6"
		>
			<EditableField
				fieldKey="FavoritesGallery.heading"
				label="Заголовок подборки"
				value={editableText(data?.heading, 'Ваш выбор')}
				{isEditable}
				onSave={(value) => saveField('heading', value)}
				class="block"
			>
				{#snippet children(value)}<h2
						class="text-section-title text-primary"
						style="font-family: var(--font-heading);"
					>
						<RichText {value} />
					</h2>{/snippet}
			</EditableField>
			<div class="flex flex-wrap gap-2" aria-label="Тип мебели">
				{#each filters as option}
					<button
						type="button"
						onclick={() => {
							filter = option.key;
						}}
						data-goal-ignore="Фильтр локального избранного без формы"
						aria-pressed={filter === option.key}
						class="min-h-11 rounded-full border px-5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent {filter ===
						option.key
							? 'border-primary bg-primary text-surface'
							: 'border-border-light text-primary hover:bg-surface-warm'}"
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="FavoritesGallery"
							path={['copy', 'filterLabels', option.key]}
							fallback={option.label}
							label="Текст"
							richText={false}
						/>
						<span class="ml-1 tabular-nums"
							>{items.filter((item) => option.key === 'all' || item.kind === option.key)
								.length}</span
						>
					</button>
				{/each}
			</div>
		</div>
		{#if !ready}<p role="status" class="py-12 text-secondary">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="FavoritesGallery"
					path={['copy', 'body1']}
					fallback={'Загружаем избранное…'}
					label="Загружаем избранное…"
					multiline
				/>
			</p>
		{:else if items.length === 0 || isEditable}
			<div class="py-16 text-center">
				<div class="mb-6 flex justify-center"><Heart class="h-12 w-12" /></div>
				<EditableField
					fieldKey="FavoritesGallery.emptyTitle"
					label="Заголовок пустого списка"
					value={editableText(data?.emptyTitle, 'Здесь будут ваши идеи')}
					{isEditable}
					onSave={(value) => saveField('emptyTitle', value)}
					class="block"
				>
					{#snippet children(value)}<h3
							class="text-subsection-title text-primary"
							style="font-family: var(--font-heading);"
						>
							<RichText {value} />
						</h3>{/snippet}
				</EditableField><EditableField
					fieldKey="FavoritesGallery.emptyMessage"
					label="Текст пустого списка"
					value={editableText(
						data?.emptyMessage,
						'Нажмите на сердечко на фотографии кухни или шкафа — понравившийся вариант появится здесь.'
					)}
					{isEditable}
					onSave={(value) => saveField('emptyMessage', value)}
					class="block"
				>
					{#snippet children(value)}<p
							class="mx-auto mt-4 max-w-xl text-prose text-secondary"
						>
							<RichText {value} />
						</p>{/snippet}
				</EditableField>
				<div class="mt-8 flex flex-wrap justify-center gap-4">
					<EditableField
						fieldKey="FavoritesGallery.kitchensLabel"
						label="Ссылка на кухни"
						value={editableText(data?.kitchensLabel, 'Смотреть кухни')}
						{isEditable}
						richText={false}
						onSave={(value) => saveField('kitchensLabel', value)}
					>
						{#snippet children(value)}
							<a
								href="/kitchens"
								class="inline-flex min-h-11 items-center justify-center rounded-sm border border-primary bg-primary px-6 py-3 text-sm text-surface transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
								>{value}</a
							>
						{/snippet}
					</EditableField>
					<EditableField
						fieldKey="FavoritesGallery.wardrobesLabel"
						label="Ссылка на шкафы"
						value={editableText(data?.wardrobesLabel, 'Смотреть шкафы')}
						{isEditable}
						richText={false}
						onSave={(value) => saveField('wardrobesLabel', value)}
					>
						{#snippet children(value)}
							<a
								href="/wardrobes"
								class="inline-flex min-h-11 items-center justify-center rounded-sm border border-border-medium px-6 py-3 text-sm text-primary transition-colors hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
								>{value}</a
							>
						{/snippet}
					</EditableField>
				</div>
			</div>
		{/if}
		{#if ready && visibleItems.length > 0}
			<div class="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-2 xl:grid-cols-4">
				{#each visibleItems as item (item.id)}
					<article>
						<div class="relative aspect-[4/3] overflow-hidden rounded-sm">
							<button
								type="button"
								onclick={(event) => {
									reportPromo2Interest(event, 'revisit', item.savedAt);
									selectedPhoto = {
										item,
										image: new URL(publicMediaUrl(item.image), location.origin).href
									};
								}}
								data-goal-ignore="Просмотр фотографии из избранного без формы"
								aria-label={`Открыть фото: ${item.title}`}
								class="block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent"
							>
								<ImageFallback
									src={item.image}
									imageRole="preview"
									alt={item.title}
									loading="lazy"
									class="h-full w-full object-cover"
								/>
							</button>
							<div class="absolute top-4 right-4 z-20"><FavoriteButton {item} /></div>
						</div>
						<div class="mt-4 flex flex-col gap-0.5 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2">
							<p
								class="text-xl text-primary sm:text-2xl"
								style="font-family: var(--font-heading);"
							>
								<ContentText
									bind:data
									{editContext}
									{isEditable}
									componentType="FavoritesGallery"
									path={['copy', 'kindLabels', item.kind]}
									fallback={item.kind === 'kitchen'
										? 'Кухня'
										: item.kind === 'wardrobe'
											? 'Шкаф / гардеробная'
											: 'Стиль'}
									label="Тип мебели"
									richText={false}
								/>
							</p>
							<h3
								class="min-w-0 text-card-title wrap-break-word text-primary"
								style="font-family: var(--font-heading);"
								title={item.title}
							>
								{item.title}
							</h3>
						</div>
						<p class="mt-2 text-prose text-secondary">{item.description}</p>
					</article>
				{/each}
			</div>
		{:else if ready && items.length > 0 && !isEditable}
			<p role="status" class="py-16 text-center text-secondary">
				<ContentText
					bind:data
					{editContext}
					{isEditable}
					componentType="FavoritesGallery"
					path={['copy', 'body2']}
					fallback={'В этой категории пока нет сохранённых вариантов. Выберите другую категорию или добавьте мебель из каталога.'}
					label="В этой категории пока нет сохранённых вариантов. Выберите…"
					multiline
				/>
			</p>
		{/if}
	</div>
</section>

{#if selectedPhoto}
	<GalleryPhotoDialog {...selectedPhoto} onclose={() => (selectedPhoto = null)} />
{/if}
