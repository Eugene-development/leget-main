<script lang="ts">
	import { notifyError } from '$lib/utils/notify-error';
	import { withPromoMotion } from '$lib/motion/transition';
	import { fly } from 'svelte/transition';
	// Артикул: 1.18.2.1 — см. docs/architecture/component-articles-map.md
	import { setSharedProjectVisibility } from './project-visibility';
	import MebelProjectEditModal from './MebelProjectEditModal.svelte';
	import MebelProjectDeleteDialog from './MebelProjectDeleteDialog.svelte';
	import type { SavedProject, ProjectUpdateInput } from './project-form';
	import { useImageEditing } from '$lib/utils/image-editing.svelte';
	import ImageFallback from '$lib/components/ImageFallback.svelte';
	import ProjectImageActions from '$lib/components/ProjectImageActions.svelte';
	import { invalidateAll, goto } from '$app/navigation';
	import { cubicOut } from 'svelte/easing';
	import EditableField from '$lib/components/EditableField.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { sitePhoneHref } from '$lib/utils/site-phone';
	import { serviceOrderStore } from '$lib/stores/serviceOrder.svelte';
	const imageEditing = useImageEditing();

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false,
		sitePhone = null
	}: {
		data: any;
		editContext?: EditContext | null;
		isEditable?: boolean;
		sitePhone?: string | null;
	} = $props();

	const phoneHref = $derived(sitePhoneHref(sitePhone));

	// Данные из API
	const project = $derived(data.project || {});
	const category = $derived(data.category || {});
	const images = $derived(project.images || []);
	const categories = $derived(data.categories || []);

	// Кнопка правки проекта — часть интерфейса редактора, а не отдельное право:
	// раньше она стояла на голом $auth.isAuthenticated и появлялась у любого
	// вошедшего пользователя платформы на ЧУЖОМ сайте. isEditable уже означает
	// «владелец этой лицензии в браузере» (см. PageRenderer.svelte).
	let isAdmin = $derived(isEditable);
	let selectedImageIndex = $state(0);
	let isLightboxOpen = $state(false);

	let isEditPanelOpen = $state(false);
	let refreshError = $state('');
	let isDeleteDialogOpen = $state(false);
	let deletedProjectId = $state('');
	let hiddenProjectId = $state('');
	let hiding = $state(false);
	const isHidden = $derived(!!project.id && hiddenProjectId === String(project.id));
	const isDeleted = $derived(!!project.id && deletedProjectId === String(project.id));
	const categoryHref = $derived(
		category.slug ? `/mebel/${encodeURIComponent(category.slug)}` : '/mebel'
	);

	function openEditPanel() {
		refreshError = '';
		isEditPanelOpen = true;
	}

	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.parentNode?.removeChild(node);
			}
		};
	}

	async function hideProject() {
		if (hiding || !isEditable || !editContext?.licenseId || !project.can_hide) return;
		const projectId = String(project.id);
		const licenseId = editContext.licenseId;
		const destination = categoryHref;
		const stillCurrent = () =>
			String(project.id) === projectId && editContext?.licenseId === licenseId;
		hiding = true;
		refreshError = '';
		try {
			await setSharedProjectVisibility(projectId, licenseId, false);
		} catch (cause) {
			if (stillCurrent())
				refreshError =
					notifyError(cause, 'Не удалось скрыть проект. Повторите попытку.');
			hiding = false;
			return;
		}
		if (!stillCurrent()) {
			hiding = false;
			return;
		}
		hiddenProjectId = projectId;
		isLightboxOpen = false;
		try {
			await goto(destination, { invalidateAll: true });
		} catch {
			refreshError = 'Проект скрыт. Не удалось открыть категорию — перейдите по ссылке ниже.';
		} finally {
			hiding = false;
		}
	}

	async function projectDeleted() {
		deletedProjectId = String(project.id);
		isLightboxOpen = false;
		refreshError = '';
		try {
			await goto(categoryHref, { invalidateAll: true });
		} catch {
			refreshError = 'Проект удалён. Не удалось открыть категорию — перейдите по ссылке ниже.';
		}
	}

	async function projectSaved(saved: SavedProject, input: ProjectUpdateInput) {
		const oldCategoryId = project.category_id || category.id;
		const oldSlug = project.slug;
		const newCategory = categories.find((item: any) => item.id === input.category_id);
		const { maker, tag_ids, image_urls, ...fields } = input;
		data = {
			...data,
			project: {
				...project,
				...fields,
				...saved,
				...(image_urls ? { images: image_urls.map((url) => ({ url })) } : {}),
				meta: saved.meta !== undefined ? saved.meta : { ...(project.meta ?? {}), maker },
				...(tag_ids ? { tags: tag_ids.map((id) => ({ id })) } : {})
			},
			category: newCategory ?? category
		};
		selectedImageIndex = 0;
		try {
			const catSlug =
				newCategory?.slug || (input.category_id === oldCategoryId ? category.slug : '');
			if (!input.is_active) {
				await goto(catSlug ? `/mebel/${encodeURIComponent(catSlug)}` : '/mebel');
			} else if (input.category_id !== oldCategoryId || saved.slug !== oldSlug) {
				await goto(
					catSlug
						? `/mebel/${encodeURIComponent(catSlug)}/${encodeURIComponent(saved.slug)}`
						: '/mebel'
				);
			} else {
				await invalidateAll();
			}
		} catch {
			refreshError =
				'Изменения сохранены, но страницу не удалось обновить. Обновите её в браузере.';
		}
	}

	async function saveField(field: string, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'MebelProjectHero', updated);
		data = updated;
	}

	$effect(() => {
		if (!isLightboxOpen) return;
		const handleKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') isLightboxOpen = false;
			if (event.key === 'ArrowLeft' && selectedImageIndex > 0) selectedImageIndex--;
			if (event.key === 'ArrowRight' && selectedImageIndex < images.length - 1)
				selectedImageIndex++;
		};
		window.addEventListener('keydown', handleKey);
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			window.removeEventListener('keydown', handleKey);
			document.body.style.overflow = previousOverflow;
		};
	});
	const p1_fly = withPromoMotion(fly);
</script>

{#if isDeleted || isHidden}
	<div class="mebel-container py-10">
		<p role="status" class="text-ink-800">
			{refreshError ||
				(isHidden
					? 'Проект скрыт на вашем сайте. Возвращаемся в категорию…'
					: 'Проект удалён. Возвращаемся в категорию…')}
		</p>
		<a href={categoryHref} class="mt-4 inline-flex min-h-11 items-center text-link-700 underline"
			>Вернуться в категорию</a
		>
	</div>
{:else}
	<div class="mebel-container">
		<div class="lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-12">
			<!-- Хлебные крошки -->
			<nav
				aria-label="Хлебные крошки"
				class="mb-6 flex flex-wrap items-center gap-2 text-sm text-ink-400 lg:col-start-2 lg:row-start-1"
			>
				<a href="/" class="hover:text-ink-600">Главная</a>
				<span>/</span>
				<a href="/mebel" class="hover:text-ink-600">Мебель</a>
				{#if category.slug}
					<span>/</span>
					<a href="/mebel/{category.slug}" class="hover:text-ink-600">{category.value}</a>
				{/if}
			</nav>
			<!-- Галерея -->
			<div
				data-behavior-project-gallery={isEditable ? undefined : ''}
				class="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1"
			>
				<div
					class="relative aspect-4/3 overflow-hidden rounded-2xl border border-ink-100 bg-surface-raised shadow-sm"
				>
					{#if images[selectedImageIndex]?.url || imageEditing?.editable || imageEditing?.read(['projectImages', String(project.id), String(selectedImageIndex)], '')}
						<button
							type="button"
							aria-label="Увеличить изображение проекта"
							data-goal-ignore="Просмотр фотографии проекта не является заявкой"
							data-behavior-project-photo={images[selectedImageIndex]?.url ? '' : undefined}
							class="block h-full w-full cursor-zoom-in focus-visible:ring-2 focus-visible:ring-link-500 focus-visible:outline-none focus-visible:ring-inset"
							onclick={() => (isLightboxOpen = true)}
						>
							<ImageFallback
								imagePath={['projectImages', String(project.id), String(selectedImageIndex)]}
								src={images[selectedImageIndex]?.url ?? ''}
								alt={project.value}
								class="h-full w-full object-cover transition-all duration-500"
							/>
						</button>
					{:else}
						<div class="flex h-full w-full items-center justify-center bg-ink-50">
							<svg
								class="h-20 w-20 text-ink-200"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								aria-hidden="true"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="1"
									d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
								/>
							</svg>
						</div>
					{/if}
					{#if project.is_new || project.is_featured}
						<div
							class="pointer-events-none absolute top-3 right-3 left-3 z-10 flex flex-wrap gap-2"
						>
							{#if project.is_new}<span
									class="rounded-full bg-cat-2-500 px-3 py-1 text-xs font-bold text-on-accent"
									>Новинка</span
								>{/if}
							{#if project.is_featured}<span
									class="rounded-full bg-cat-1-500 px-3 py-1 text-xs font-bold text-on-accent"
									>Хит</span
								>{/if}
						</div>
					{/if}
				</div>
				{#if images.length > 1}
					<div class="mt-4 grid grid-cols-4 gap-3">
						{#each images.slice(0, 8) as image, index}
							<button
								type="button"
								onclick={() => (selectedImageIndex = index)}
								aria-label={`Выбрать изображение ${index + 1}`}
								aria-pressed={selectedImageIndex === index}
								data-behavior-project-thumbnail={image.url ? '' : undefined}
								class="relative aspect-4/3 overflow-hidden rounded-xl border-2 transition-all {selectedImageIndex ===
								index
									? 'border-link-500'
									: 'border-transparent hover:border-ink-200'}"
							>
								<ImageFallback
									imagePath={['projectImages', String(project.id), String(index)]}
									src={image.url}
									alt=""
									class="h-full w-full object-cover"
								/>
							</button>
						{/each}
					</div>
				{/if}
			</div>
			<!-- Информация -->
			<div class="mt-8 min-w-0 lg:col-start-2 lg:row-start-2 lg:mt-0">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h1 class="min-w-0 text-page-title text-balance text-ink-900">
						{project.value}
					</h1>
					<div class="flex flex-wrap items-center gap-2">
						<ProjectImageActions
							compact
							horizontal
							projectId={String(project.id ?? '')}
							imageUrl={images[selectedImageIndex]?.url}
							projectName={String(project.value ?? '')}
						/>
						{#if isAdmin}
							<button
								type="button"
								onclick={openEditPanel}
								title="Редактировать проект"
								aria-label="Редактировать проект"
								class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-cat-1-50 text-cat-1-700 ring-1 ring-cat-1-200 transition-all hover:bg-cat-1-100 hover:ring-cat-1-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-500"
							>
								<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
									/>
								</svg>
							</button>

							{#if project.can_hide}
								<button
									type="button"
									onclick={hideProject}
									disabled={hiding || !editContext?.licenseId}
									data-goal-ignore="Редактор: скрытие общего проекта на сайте"
									title="Скрыть только на вашем сайте. Вернуть можно в списке скрытых проектов категории."
									class="min-h-11 rounded-lg border border-ink-300 bg-surface-raised px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-500 disabled:opacity-50"
								>
									{hiding ? 'Скрытие…' : 'Скрыть на сайте'}
								</button>
							{:else}
								<button
									type="button"
									onclick={() => (isDeleteDialogOpen = true)}
									disabled={!project.id || project.can_delete === false}
									aria-label="Удалить проект"
									title={project.can_delete === false
										? 'Общий проект каталога недоступен для удаления'
										: 'Удалить проект'}
									class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-cat-6-300 bg-cat-6-50 text-cat-6-600 hover:bg-cat-6-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-500 disabled:cursor-not-allowed disabled:opacity-50"
								>
									<svg
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="1.8"
										stroke-linecap="round"
										stroke-linejoin="round"
										aria-hidden="true"
										><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" /></svg
									>
								</button>
							{/if}
						{/if}
					</div>
				</div>

				{#if refreshError}<p role="status" class="mt-4 text-sm text-ink-700">{refreshError}</p>{/if}

				<!-- Кнопки -->
				<div class="mt-8 flex flex-col gap-4 sm:flex-row">
					<button
						data-metrika-goal="pages_mebel_mebelprojecthero_open_1"
						data-goal-label="Составить проект мебели — карточка проекта"
						data-goal-action="open"
						type="button"
						onclick={() => serviceOrderStore.open('furniture-project')}
						class="flex-1 rounded-xl bg-link-700 px-8 py-4 font-bold text-on-dark shadow-lg shadow-link-200 transition-all hover:shadow-xl hover:brightness-90"
					>
						Составить проект мебели
					</button>
					<button
						data-metrika-goal="pages_mebel_mebelprojecthero_open_2"
						data-goal-label="Заказать замер помещения — карточка проекта"
						data-goal-action="open"
						type="button"
						onclick={() => serviceOrderStore.open('measurement')}
						class="flex-1 rounded-xl bg-ink-100 px-8 py-4 font-bold text-ink-700 transition-all hover:bg-ink-200"
					>
						Заказать замер помещения
					</button>
					<a
						href={phoneHref}
						class="flex items-center justify-center gap-2 rounded-xl border-2 border-ink-100 px-8 py-4 font-bold text-ink-700 transition-all hover:border-link-500 hover:text-link-600 sm:hidden"
					>
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
							/>
						</svg>
						Позвонить
					</a>
				</div>

				<!-- Особенности -->
				<div class="mt-10 grid grid-cols-2 gap-4">
					<div
						class="flex items-center gap-3 rounded-2xl border border-ink-50 bg-surface-raised px-4 py-3 shadow-sm"
					>
						<div
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cat-2-50 text-cat-2-600"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M5 13l4 4L19 7"
								/>
							</svg>
						</div>
						<div class="text-sm">
							<div class="font-bold text-ink-900">Бесплатный замер</div>
						</div>
					</div>
					<div
						class="flex items-center gap-3 rounded-2xl border border-ink-50 bg-surface-raised px-4 py-3 shadow-sm"
					>
						<div
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-link-50 text-link-600"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
								/>
							</svg>
						</div>
						<div class="text-sm">
							<div class="font-bold text-ink-900">Гарантия от 2 до 15 лет</div>
						</div>
					</div>
					<div
						class="flex items-center gap-3 rounded-2xl border border-ink-50 bg-surface-raised px-4 py-3 shadow-sm"
					>
						<div
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cat-1-50 text-cat-1-600"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
								/>
							</svg>
						</div>
						<div class="text-sm">
							<div class="font-bold text-ink-900">Доставка и монтаж</div>
						</div>
					</div>
					<div
						class="flex items-center gap-3 rounded-2xl border border-ink-50 bg-surface-raised px-4 py-3 shadow-sm"
					>
						<div
							class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cat-10-50 text-cat-10-600"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
								/>
							</svg>
						</div>
						<div class="text-sm">
							<div class="font-bold text-ink-900">Рассрочка 0%</div>
						</div>
					</div>
				</div>

				{#if project.tags?.length}
					<section class="mt-6 border-t border-ink-200 pt-4" aria-label="Теги проекта">
						<h2 class="mb-2 text-section-title text-balance text-ink-800">Теги:</h2>
						<ul class="flex flex-wrap gap-x-4 gap-y-1" aria-label="Бренды и материалы проекта">
							{#each project.tags as tag (tag.id)}
								{#if tag.name}
									<li class="max-w-full min-w-0">
										{#if tag.href}
											<a
												data-catalog-link="tag" href={tag.href}
												class="inline-block py-1 text-sm wrap-anywhere text-ink-600 no-underline underline-offset-4 transition-colors hover:text-link-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-link-500"
												>{tag.name}</a
											>
										{:else}
											<span class="inline-block py-1 text-sm wrap-anywhere text-ink-500"
												>{tag.name}</span
											>
										{/if}
									</li>
								{/if}
							{/each}
						</ul>
					</section>
				{/if}
			</div>
		</div>
	</div>
{/if}

{#if isEditPanelOpen && isEditable}
	<MebelProjectEditModal
		{project}
		categoryId={category.id ?? ''}
		{categories}
		onClose={() => (isEditPanelOpen = false)}
		onSaved={projectSaved}
	/>
{/if}

{#if isDeleteDialogOpen && isEditable && !isDeleted}
	<MebelProjectDeleteDialog
		projectId={String(project.id)}
		projectName={String(project.value ?? '')}
		onClose={() => (isDeleteDialogOpen = false)}
		onDeleted={projectDeleted}
	/>
{/if}

<!-- Lightbox -->
{#if isLightboxOpen}
	<div
		use:portal
		class="fixed inset-0 z-[200] flex items-center justify-center bg-ink-950/95 backdrop-blur-xl"
		onclick={(e) => {
			if (e.target === e.currentTarget) isLightboxOpen = false;
		}}
		onkeydown={(e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				isLightboxOpen = false;
			}
		}}
		role="dialog"
		aria-modal="true"
		tabindex="-1"
	>
		<div class="relative max-h-screen max-w-screen-xl p-4">
			<ProjectImageActions
				projectId={String(project.id ?? '')}
				imageUrl={images[selectedImageIndex]?.url}
				projectName={String(project.value ?? '')}
				class="absolute top-8 left-8 z-10"
			/>
			<div
				class="relative flex h-[85vh] w-[90vw] max-w-5xl items-center justify-center overflow-hidden rounded-xl bg-ink-900/50 shadow-2xl"
			>
				<div class="h-full w-full" in:p1_fly={{ y: 20, duration: 400, easing: cubicOut }}>
					<ImageFallback
						imagePath={['projectImages', String(project.id), String(selectedImageIndex)]}
						src={images[selectedImageIndex]?.url ?? ''}
						alt=""
						class="h-full w-full object-cover"
					/>
				</div>
			</div>

			<!-- Навигация -->
			{#if selectedImageIndex > 0}
				<button
					type="button"
					onclick={() => selectedImageIndex--}
					aria-label="Предыдущее изображение"
					title="Назад"
					class="absolute top-1/2 left-8 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-on-dark/60 bg-scrim/75 text-on-dark shadow-lg shadow-scrim/25 backdrop-blur transition-colors hover:bg-scrim/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-dark"
				>
					<svg class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2.5"
							d="M15 19l-7-7 7-7"
						/>
					</svg>
				</button>
			{/if}

			{#if selectedImageIndex < images.length - 1}
				<button
					type="button"
					onclick={() => selectedImageIndex++}
					aria-label="Следующее изображение"
					title="Вперёд"
					class="absolute top-1/2 right-8 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-on-dark/60 bg-scrim/75 text-on-dark shadow-lg shadow-scrim/25 backdrop-blur transition-colors hover:bg-scrim/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-dark"
				>
					<svg class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2.5"
							d="M9 5l7 7-7 7"
						/>
					</svg>
				</button>
			{/if}

			<!-- Закрыть -->
			<button
				type="button"
				onclick={() => (isLightboxOpen = false)}
				aria-label="Закрыть галерею"
				title="Закрыть"
				class="absolute top-8 right-8 flex h-12 w-12 items-center justify-center rounded-full border border-on-dark/60 bg-scrim/75 text-on-dark shadow-lg shadow-scrim/25 backdrop-blur transition-colors hover:bg-scrim/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-dark"
			>
				<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2.5"
						d="M6 18L18 6M6 6l12 12"
					/>
				</svg>
			</button>
		</div>
	</div>
{/if}

<style>
	.mebel-container {
		max-width: 1536px;
		margin-left: auto;
		margin-right: auto;
		padding-left: 1rem;
		padding-right: 1rem;
		margin-top: 1rem;
	}

	@media (min-width: 1024px) {
		.mebel-container {
			padding-left: 360px;
			margin-top: 4rem;
		}
	}
</style>
