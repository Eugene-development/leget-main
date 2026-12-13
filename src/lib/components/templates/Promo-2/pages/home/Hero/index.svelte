<script lang="ts">
	import { notifyError } from '$lib/utils/notify-error';
	import VersionSwitcher from '$lib/components/VersionSwitcher.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { uploadSiteFile } from '$lib/utils/site-file-upload';
	import HeroV1 from './v1/Hero.svelte';
	import HeroV2 from './v2/Hero.svelte';
	import {
		DEFAULT_LOGO_PLATE_OPACITY,
		HERO_VIDEO_SLOTS,
		MAX_LOGO_PLATE_OPACITY,
		MAX_LOGO_WIDTH,
		MIN_LOGO_PLATE_OPACITY,
		MIN_LOGO_WIDTH,
		resolveHeroBackgroundMedia,
		resolveHeroLogoPlateOpacity,
		resolveHeroLogoWidth,
		resolveHeroMobileLogoWidth,
		resolveHeroVideos,
		type HeroBackgroundMedia,
		type HeroVideoField
	} from './media';

	let {
		data = $bindable(),
		editContext = null,
		componentId = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		componentId?: string | null;
		isEditable?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally — дальнейшие изменения синхронизирует VersionSwitcher.
	let selectedVersion = $state<'v1' | 'v2' | 'disabled'>(
		data?.heroVersion === 'v2' || data?.heroVersion === 'disabled' ? data.heroVersion : 'v1'
	);

	const logoWidth = $derived(resolveHeroLogoWidth(data));
	const mobileLogoWidth = $derived(resolveHeroMobileLogoWidth(data));
	const backgroundMedia = $derived(resolveHeroBackgroundMedia(data));
	const logoPlate = $derived(data?.logoPlate !== false);
	const logoPlateOpacity = $derived(resolveHeroLogoPlateOpacity(data));
	const heroVideos = $derived(resolveHeroVideos(data));

	let widthDraft = $state<number | undefined>(80);
	let mobileWidthDraft = $state<number | undefined>(80);
	let savingLogoSize = $state(false);
	let logoSizeError = $state('');
	let savingBackgroundMedia = $state(false);
	let backgroundMediaError = $state('');
	let savingLogoPlate = $state(false);
	let logoPlateError = $state('');
	let plateOpacityDraft = $state<number | undefined>(DEFAULT_LOGO_PLATE_OPACITY);
	let savingPlateOpacity = $state(false);
	let plateOpacityError = $state('');

	let busyVideo = $state<HeroVideoField | null>(null);
	let videoStatus = $state('');
	let videoError = $state('');
	let pendingVideos = $state<Partial<Record<HeroVideoField, string>>>({});

	$effect(() => {
		widthDraft = logoWidth;
	});

	$effect(() => {
		mobileWidthDraft = mobileLogoWidth;
	});

	$effect(() => {
		plateOpacityDraft = logoPlateOpacity;
	});

	const logoWidthPreview = $derived(
		isEditable && widthDraft !== undefined && Number.isFinite(widthDraft)
			? Math.min(MAX_LOGO_WIDTH, Math.max(MIN_LOGO_WIDTH, Math.round(widthDraft)))
			: logoWidth
	);

	const mobileLogoWidthPreview = $derived(
		isEditable && mobileWidthDraft !== undefined && Number.isFinite(mobileWidthDraft)
			? Math.min(MAX_LOGO_WIDTH, Math.max(MIN_LOGO_WIDTH, Math.round(mobileWidthDraft)))
			: mobileLogoWidth
	);

	const logoPlateOpacityPreview = $derived(
		isEditable && plateOpacityDraft !== undefined && Number.isFinite(plateOpacityDraft)
			? Math.min(
					MAX_LOGO_PLATE_OPACITY,
					Math.max(MIN_LOGO_PLATE_OPACITY, Math.round(plateOpacityDraft))
				)
			: logoPlateOpacity
	);

	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'Hero', updated);
		data = updated;
	}

	async function selectBackgroundMedia(mode: HeroBackgroundMedia) {
		if (!editContext || savingBackgroundMedia || mode === backgroundMedia) return;
		backgroundMediaError = '';
		const previous = data;
		const next = { ...data, backgroundMedia: mode };
		data = next;
		savingBackgroundMedia = true;
		try {
			await saveComponentData(editContext, 'Hero', next);
		} catch (error) {
			data = previous;
			backgroundMediaError = notifyError(
				error,
				'Не удалось переключить тип фона. Повторите попытку.'
			);
		} finally {
			savingBackgroundMedia = false;
		}
	}

	async function toggleLogoPlate() {
		if (!editContext || savingLogoPlate) return;
		logoPlateError = '';
		const previous = data;
		const next = { ...data, logoPlate: !logoPlate };
		data = next;
		savingLogoPlate = true;
		try {
			await saveComponentData(editContext, 'Hero', next);
		} catch (error) {
			data = previous;
			logoPlateError = notifyError(
				error,
				'Не удалось сохранить подложку логотипа. Повторите попытку.'
			);
		} finally {
			savingLogoPlate = false;
		}
	}

	async function saveLogoPlateOpacity() {
		if (!editContext || savingPlateOpacity) return;
		plateOpacityError = '';
		if (
			plateOpacityDraft === undefined ||
			!Number.isFinite(plateOpacityDraft) ||
			plateOpacityDraft < MIN_LOGO_PLATE_OPACITY ||
			plateOpacityDraft > MAX_LOGO_PLATE_OPACITY
		) {
			plateOpacityError = `Укажите значение от ${MIN_LOGO_PLATE_OPACITY} до ${MAX_LOGO_PLATE_OPACITY}%.`;
			return;
		}
		savingPlateOpacity = true;
		try {
			const opacity = Math.round(plateOpacityDraft);
			await saveField('logoPlateOpacity', opacity);
			plateOpacityDraft = opacity;
		} catch {
			plateOpacityError = 'Не удалось сохранить прозрачность подложки. Повторите попытку.';
		} finally {
			savingPlateOpacity = false;
		}
	}

	async function saveLogoSize() {
		if (!editContext || savingLogoSize) return;
		logoSizeError = '';
		const validWidth = (value: number | undefined): value is number =>
			value !== undefined &&
			Number.isFinite(value) &&
			value >= MIN_LOGO_WIDTH &&
			value <= MAX_LOGO_WIDTH;
		if (!validWidth(widthDraft) || !validWidth(mobileWidthDraft)) {
			logoSizeError = `Укажите ширину от ${MIN_LOGO_WIDTH} до ${MAX_LOGO_WIDTH} пикселей.`;
			return;
		}
		savingLogoSize = true;
		try {
			const desktop = Math.round(widthDraft);
			const mobile = Math.round(mobileWidthDraft);
			const updated = { ...data, logoWidth: desktop, mobileLogoWidth: mobile };
			await saveComponentData(editContext, 'Hero', updated);
			data = updated;
			widthDraft = desktop;
			mobileWidthDraft = mobile;
		} catch {
			logoSizeError = 'Не удалось сохранить размеры. Повторите попытку.';
		} finally {
			savingLogoSize = false;
		}
	}

	async function replaceVideo(field: HeroVideoField, input?: HTMLInputElement) {
		const context = editContext;
		if (!context || !isEditable || busyVideo) return;
		const file = input?.files?.[0];
		if (input) {
			input.value = '';
			if (!file) return;
		}
		videoError = '';
		videoStatus = '';
		if (file && (!/\.mp4$/i.test(file.name) || file.size === 0)) {
			videoError = 'Выберите непустой файл MP4.';
			return;
		}
		if (!file && !pendingVideos[field]) return;

		busyVideo = field;
		let saving = false;
		try {
			if (file) {
				videoStatus = 'Загрузка видео…';
				const mp4 =
					file.type === 'video/mp4' ? file : new File([file], file.name, { type: 'video/mp4' });
				pendingVideos[field] = await uploadSiteFile(mp4, context.licenseId, 'video', (progress) => {
					videoStatus = `Загрузка видео… ${progress}%`;
				});
			}
			const url = pendingVideos[field];
			if (
				!url ||
				editContext?.licenseId !== context.licenseId ||
				editContext.pageId !== context.pageId
			)
				return;
			saving = true;
			videoStatus = 'Сохранение видео…';
			await saveField(field, url);
			delete pendingVideos[field];
			videoStatus = 'Видео заменено.';
		} catch (error) {
			videoStatus = '';
			videoError = saving
				? notifyError(error, 'Видео загружено. Повторите сохранение, чтобы применить его.')
				: notifyError(error, 'Не удалось загрузить видео. Повторите попытку.');
		} finally {
			busyVideo = null;
		}
	}
</script>

{#snippet heroSettings()}
	{#if selectedVersion === 'v2'}
		<section class="flex flex-col gap-3 text-on-dark" aria-label="Тип фона первого экрана">
			<h4 class="text-sm">Фон первого экрана</h4>
			<p class="text-sm leading-relaxed text-ink-300">
				Выберите статичное изображение или фоновое видео.
			</p>
			<div
				role="group"
				aria-label="Тип фона"
				class="grid grid-cols-2 gap-1.5 rounded-xl border border-on-dark/15 bg-on-dark/5 p-1"
			>
				<button
					type="button"
					disabled={savingBackgroundMedia}
					aria-pressed={backgroundMedia === 'image'}
					onclick={() => selectBackgroundMedia('image')}
					data-goal-ignore="Выбор фонового изображения первого экрана владельцем сайта"
					class={[
						'min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 disabled:opacity-60',
						backgroundMedia === 'image'
							? 'bg-link-600 text-on-dark'
							: 'text-ink-300 hover:bg-on-dark/10 hover:text-on-dark'
					]}
				>
					Изображение
				</button>
				<button
					type="button"
					disabled={savingBackgroundMedia}
					aria-pressed={backgroundMedia === 'video'}
					onclick={() => selectBackgroundMedia('video')}
					data-goal-ignore="Выбор фонового видео первого экрана владельцем сайта"
					class={[
						'min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 disabled:opacity-60',
						backgroundMedia === 'video'
							? 'bg-link-600 text-on-dark'
							: 'text-ink-300 hover:bg-on-dark/10 hover:text-on-dark'
					]}
				>
					Видео
				</button>
			</div>
			{#if backgroundMedia === 'image'}
				<p class="text-xs leading-relaxed text-ink-400">
					Загрузить или заменить фотографию можно в разделе «Изображения → Фоновое изображение»
					ниже.
				</p>
			{/if}
			{#if backgroundMediaError}<p role="alert" class="text-sm">{backgroundMediaError}</p>{/if}
		</section>
	{/if}

	{#if selectedVersion !== 'v2' || backgroundMedia === 'video'}
		<section class="flex flex-col gap-3 text-on-dark" aria-label="Фоновое видео для компьютера">
			<h4 class="text-sm">Фоновое видео для компьютера</h4>
			<p class="text-sm leading-relaxed text-ink-300">
				Два ролика MP4 воспроизводятся по очереди. На телефоне используются два облегчённых ролика.
				Стоп-кадр можно заменить в разделе «Изображения».
			</p>
			{#each HERO_VIDEO_SLOTS as { field, label, fallback }, index (field)}
				<div class="flex flex-col gap-2">
					<label class="flex flex-col gap-2 text-sm">
						<span>
							{label}
							<span class="ml-2 text-xs text-ink-300"
								>{heroVideos[index] === fallback ? 'Стандартное' : 'Заменено'}</span
							>
						</span>
						<input
							type="file"
							aria-label={label}
							accept=".mp4,video/mp4"
							disabled={busyVideo !== null}
							onchange={(event) => replaceVideo(field, event.currentTarget)}
							data-goal-ignore="Загрузка фонового видео владельцем сайта"
							class="w-full min-w-0 cursor-pointer rounded-xl border border-on-dark/20 p-2 text-sm file:mr-2 file:min-h-9 file:cursor-pointer file:rounded-lg file:border-0 file:bg-on-dark/10 file:px-2 file:text-on-dark focus-visible:outline-2 focus-visible:outline-link-400 disabled:cursor-wait disabled:opacity-50"
						/>
					</label>
					{#if pendingVideos[field] && !busyVideo}
						<button
							type="button"
							onclick={() => replaceVideo(field)}
							data-goal-ignore="Повтор сохранения фонового видео владельцем сайта"
							class="min-h-11 cursor-pointer self-start rounded-xl bg-link-600 px-4 py-2 text-sm text-on-dark hover:bg-link-500 focus-visible:outline-2 focus-visible:outline-link-400"
						>
							Повторить сохранение
						</button>
					{/if}
				</div>
			{/each}
			{#if videoStatus}<p role="status" class="text-sm text-ink-300">{videoStatus}</p>{/if}
			{#if videoError}<p role="alert" class="text-sm">{videoError}</p>{/if}
		</section>
	{/if}

	<section class="flex flex-col gap-4 text-on-dark">
		<h4 class="text-sm">
			{selectedVersion === 'v2' ? 'Логотип в верхней части экрана' : 'Логотип перед заголовком'}
		</h4>
		<p class="text-sm leading-relaxed text-ink-300">
			Добавьте логотип в разделе «Изображения» ниже. Высота подстраивается под его пропорции.
		</p>
		<label class="flex flex-col gap-2 text-sm">
			Ширина логотипа для компьютера, px
			<input
				type="number"
				min={MIN_LOGO_WIDTH}
				max={MAX_LOGO_WIDTH}
				step="1"
				bind:value={widthDraft}
				oninput={() => (logoSizeError = '')}
				disabled={savingLogoSize}
				class="min-h-11 w-full rounded-xl border border-on-dark/20 bg-transparent p-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 sm:text-sm"
			/>
		</label>
		<input
			type="range"
			min={MIN_LOGO_WIDTH}
			max={MAX_LOGO_WIDTH}
			step="1"
			bind:value={widthDraft}
			oninput={() => (logoSizeError = '')}
			disabled={savingLogoSize}
			aria-label="Ширина логотипа для компьютера"
			class="min-h-11 w-full cursor-pointer accent-link-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400"
		/>
		<label class="flex flex-col gap-2 text-sm">
			Ширина логотипа для телефона, px
			<input
				type="number"
				min={MIN_LOGO_WIDTH}
				max={MAX_LOGO_WIDTH}
				step="1"
				bind:value={mobileWidthDraft}
				oninput={() => (logoSizeError = '')}
				disabled={savingLogoSize}
				class="min-h-11 w-full rounded-xl border border-on-dark/20 bg-transparent p-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 sm:text-sm"
			/>
		</label>
		<input
			type="range"
			min={MIN_LOGO_WIDTH}
			max={MAX_LOGO_WIDTH}
			step="1"
			bind:value={mobileWidthDraft}
			oninput={() => (logoSizeError = '')}
			disabled={savingLogoSize}
			aria-label="Ширина логотипа для телефона"
			class="min-h-11 w-full cursor-pointer accent-link-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400"
		/>
		{#if logoSizeError}<p role="alert" class="text-sm">{logoSizeError}</p>{/if}
		<button
			type="button"
			onclick={saveLogoSize}
			disabled={savingLogoSize ||
				(widthDraft === logoWidth && mobileWidthDraft === mobileLogoWidth)}
			data-goal-ignore="Сохранение размеров логотипа владельцем сайта"
			class="min-h-11 cursor-pointer rounded-xl bg-link-600 px-4 py-3 text-sm font-medium text-on-dark hover:bg-link-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 disabled:cursor-default disabled:opacity-50"
		>
			{savingLogoSize ? 'Сохранение…' : 'Сохранить размеры'}
		</button>

		{#if selectedVersion === 'v2'}
			<div class="flex flex-col gap-2 border-t border-on-dark/10 pt-4">
				<button
					type="button"
					role="switch"
					aria-checked={logoPlate}
					disabled={savingLogoPlate}
					onclick={toggleLogoPlate}
					data-goal-ignore="Переключение светлой подложки логотипа владельцем сайта"
					class="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-on-dark/15 bg-on-dark/5 px-3.5 py-2.5 text-left text-sm text-on-dark transition-colors hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 disabled:opacity-60"
				>
					<span>Светлая подложка (жидкое стекло)</span>
					<span
						class={[
							'inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
							logoPlate ? 'bg-link-600' : 'bg-on-dark/20'
						]}
					>
						<span
							class={[
								'size-5 rounded-full bg-surface-raised transition-transform',
								logoPlate ? 'translate-x-5' : 'translate-x-0'
							]}
						></span>
					</span>
				</button>
				<p class="text-xs leading-relaxed text-ink-400">
					Включена по умолчанию для читаемости тёмных логотипов поверх фото и видео.
				</p>
				{#if logoPlateError}<p role="alert" class="text-sm">{logoPlateError}</p>{/if}

				{#if logoPlate}
					<div class="mt-2 flex flex-col gap-3">
						<label class="flex flex-col gap-2 text-sm">
							<span>Непрозрачность подложки, %</span>
							<input
								type="number"
								min={MIN_LOGO_PLATE_OPACITY}
								max={MAX_LOGO_PLATE_OPACITY}
								step="1"
								bind:value={plateOpacityDraft}
								oninput={() => (plateOpacityError = '')}
								disabled={savingPlateOpacity}
								class="min-h-11 w-full rounded-xl border border-on-dark/20 bg-transparent p-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 sm:text-sm"
							/>
						</label>
						<div class="flex flex-col gap-1">
							<input
								type="range"
								min={MIN_LOGO_PLATE_OPACITY}
								max={MAX_LOGO_PLATE_OPACITY}
								step="1"
								bind:value={plateOpacityDraft}
								oninput={() => (plateOpacityError = '')}
								disabled={savingPlateOpacity}
								aria-label="Непрозрачность подложки логотипа"
								class="min-h-11 w-full cursor-pointer accent-link-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400"
							/>
							<div class="flex justify-between text-xs text-ink-400">
								<span>Прозрачнее</span>
								<span>Плотнее</span>
							</div>
						</div>
						{#if plateOpacityError}<p role="alert" class="text-sm">{plateOpacityError}</p>{/if}
						<button
							type="button"
							onclick={saveLogoPlateOpacity}
							disabled={savingPlateOpacity || plateOpacityDraft === logoPlateOpacity}
							data-goal-ignore="Сохранение прозрачности подложки логотипа владельцем сайта"
							class="min-h-11 cursor-pointer rounded-xl bg-link-600 px-4 py-3 text-sm font-medium text-on-dark hover:bg-link-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-400 disabled:cursor-default disabled:opacity-50"
						>
							{savingPlateOpacity ? 'Сохранение…' : 'Сохранить прозрачность'}
						</button>
					</div>
				{/if}
			</div>
		{/if}
	</section>
{/snippet}

{#if selectedVersion !== 'disabled' || isEditable}
	<div class="relative w-full" class:opacity-40={selectedVersion === 'disabled'}>
		<VersionSwitcher
			bind:data
			{editContext}
			{isEditable}
			componentType="Hero"
			resetId={componentId}
			versions={['v1', 'v2']}
			bind:selectedVersion
			title="Первый экран"
			settings={heroSettings}
			settingsButtonLabel="Видео и фото"
			imageManagerExcludePaths={['mobileImage', 'mobileGalleryImages']}
		/>
		{#if selectedVersion === 'v2'}
			<HeroV2
				bind:data
				{editContext}
				{isEditable}
				{logoWidthPreview}
				{mobileLogoWidthPreview}
				{logoPlateOpacityPreview}
			/>
		{:else}
			<HeroV1 bind:data {editContext} {isEditable} {logoWidthPreview} {mobileLogoWidthPreview} />
		{/if}
	</div>
{/if}
