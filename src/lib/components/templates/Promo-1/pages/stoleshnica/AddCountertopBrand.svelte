<script lang="ts">
	import { onDestroy } from 'svelte';
	import { uploadSiteFile } from '$lib/utils/site-file-upload';
	import { userErrorMessage } from '$lib/utils/user-error.js';
	import { invalidateAll } from '$app/navigation';
	import { toast } from '$lib/stores/toast.svelte';
	import { projectRequest, ProjectRequestError } from '../mebel/project-request';

	type Material = { id: string; slug: string; value: string; is_enabled?: boolean };
	let {
		licenseId,
		materials,
		initialSlug = '',
		compact = false,
		onAdded
	}: {
		licenseId: string;
		materials: Material[];
		initialSlug?: string;
		compact?: boolean;
		onAdded?: (ids: string[]) => void;
	} = $props();
	const titleId = $props.id();
	const initial = $derived(materials.find((m) => m.slug === initialSlug));
	let dialog = $state<HTMLDialogElement>();
	let opened = $state(false);
	let selected = $state<string[]>([]);
	let name = $state('');
	let description = $state('');
	let busy = $state(false);
	let logoFile = $state<File | null>(null);
	let preview = $state('');
	let uploaded = '';
	let logoError = $state('');
	let progress = $state<number | null>(null);

	function clearLogo() {
		if (preview) URL.revokeObjectURL(preview);
		preview = '';
		logoFile = null;
		uploaded = '';
		logoError = '';
	}
	onDestroy(clearLogo);

	function selectLogo(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || busy) return;
		clearLogo();
		if (
			!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
			!file.size ||
			file.size > 10 * 1024 * 1024
		) {
			logoError = 'Выберите JPEG, PNG или WebP до 10 МБ.';
			return;
		}
		logoFile = file;
		preview = URL.createObjectURL(file);
	}
	let error = $state('');
	const mutation = `
 mutation CreateCountertopBrand($licenseId: ID!, $materialIds: [ID!]!, $value: String!, $description: String, $logo: String) {
 createCountertopBrand(licenseId:$licenseId, materialIds:$materialIds, value:$value, description:$description, logo:$logo)
 }`;

	function show(node: HTMLDialogElement) {
		node.showModal();
	}
	function open() {
		selected = initial ? [initial.id] : [];
		name = '';
		description = '';
		error = '';
		opened = true;
	}
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || logoError) return;
		if (!name.trim() || !selected.length) {
			error = 'Введите название и выберите хотя бы один материал.';
			return;
		}
		busy = true;
		error = '';
		try {
			if (logoFile && !uploaded) {
				progress = 0;
				uploaded = await uploadSiteFile(
					logoFile,
					licenseId,
					'brand-logos',
					(percent) => (progress = percent)
				);
				progress = null;
			}
			const result = await projectRequest<{ createCountertopBrand: string[] }>(
				mutation,
				{
					licenseId,
					materialIds: selected,
					value: name.trim(),
					description: description.trim() || null,
					logo: uploaded || null
				},
				'Не удалось добавить бренд. Проверьте права доступа и повторите попытку.'
			);
			if (result.createCountertopBrand?.length !== selected.length) throw new Error();
			dialog?.close();
			try {
				await invalidateAll();
				onAdded?.(result.createCountertopBrand);
				toast.success('Бренд добавлен');
			} catch {
				toast.error('Бренд сохранён. Обновите страницу для загрузки каталога.');
			}
		} catch (e) {
			if (progress !== null) {
				error = userErrorMessage(e, 'Не удалось загрузить логотип.');
				return;
			}
			if (e instanceof ProjectRequestError && e.fields.logo) uploaded = '';
			error =
				e instanceof ProjectRequestError
					? (Object.values(e.fields)[0] ?? e.message)
					: 'Не удалось подтвердить добавление бренда. Обновите каталог.';
		} finally {
			progress = null;
			busy = false;
		}
	}
</script>

<button
	type="button"
	class="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-surface-raised text-link-700 shadow-sm hover:bg-link-50 focus-visible:outline-2 {compact
		? 'size-8'
		: 'min-h-11 border border-link-200 px-4 text-sm font-medium'}"
	aria-label={compact ? 'Добавить бренд в раздел «' + initial?.value + '»' : 'Добавить бренд'}
	title="Добавить бренд"
	data-goal-ignore="Создание записи справочника в редакторе"
	onclick={open}
	disabled={busy || !materials.length}
>
	<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"
		><path d="M8 1v14M1 8h14" fill="none" stroke="currentColor" stroke-width="2" /></svg
	>
	{#if !compact}Добавить бренд{/if}
</button>
{#if opened}
	<dialog
		use:show
		onclose={() => {
			clearLogo();
			opened = false;
		}}
		bind:this={dialog}
		aria-labelledby={titleId}
		class="m-auto max-h-[90dvh] w-[min(30rem,92vw)] overflow-auto rounded-2xl bg-surface-raised p-6 text-left text-ink-900 shadow-xl backdrop:bg-scrim/60"
		oncancel={(event) => {
			if (busy) event.preventDefault();
		}}
	>
		<form
			class="grid gap-5 text-sm"
			onsubmit={submit}
			data-goal-ignore="Сохранение бренда в справочнике сайта"
		>
			<h2 id={titleId} class="text-xl font-semibold">Добавить бренд столешниц</h2>
			<label class="grid gap-2"
				>Название бренда
				<input
					class="rounded-lg border border-ink-300 p-3"
					required
					maxlength="120"
					bind:value={name}
					disabled={busy}
				/></label
			>
			<div class="grid gap-2">
				<span>Логотип бренда (необязательно)</span>
				<div
					class="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-ink-300 p-3"
				>
					{#if preview}
						<img
							class="h-14 w-28 object-contain"
							src={preview}
							alt="Предпросмотр логотипа"
							onerror={() => (logoError = 'Не удалось открыть изображение. Выберите другой файл.')}
						/>
					{/if}
					<label
						class="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-ink-100 px-3 font-medium focus-within:outline-2 focus-within:outline-link-500"
					>
						{preview ? 'Заменить' : 'Выбрать логотип'}
						<input
							type="file"
							class="sr-only"
							accept="image/jpeg,image/png,image/webp"
							onchange={selectLogo}
							disabled={busy}
						/>
					</label>
					{#if preview || logoError}
						<button
							type="button"
							class="min-h-11 text-ink-600 underline"
							onclick={clearLogo}
							disabled={busy}
							data-goal-ignore="Сброс файла логотипа в редакторе">Убрать</button
						>
					{/if}
				</div>
				<span class="text-xs text-ink-600">JPEG, PNG или WebP до 10 МБ</span>
				{#if logoError}<p role="alert" class="text-brand-700">{logoError}</p>{/if}
			</div>
			<fieldset class="grid gap-2" disabled={busy}>
				<legend class="mb-2 font-semibold">Материалы</legend>
				{#each materials as material (material.id)}
					<label class="flex items-center gap-3 py-1"
						><input
							type="checkbox"
							class="size-4 accent-link-600"
							value={material.id}
							bind:group={selected}
						/>{material.value}{material.is_enabled === false ? ' (скрыт)' : ''}</label
					>
				{/each}
			</fieldset>
			<label class="grid gap-2"
				>Описание бренда (необязательно)
				<textarea
					class="rounded-lg border border-ink-300 p-3"
					rows="3"
					maxlength="2000"
					bind:value={description}
					disabled={busy}
				></textarea></label
			>
			<p class="text-ink-600">
				Для каждого выбранного материала появится отдельная страница бренда. Изменение сразу попадёт
				в каталог сайта.
			</p>
			{#if error}<p role="alert" class="font-medium text-brand-700">{error}</p>{/if}
			<div class="flex flex-wrap justify-end gap-3">
				<button
					type="button"
					class="min-h-11 px-4"
					disabled={busy}
					onclick={() => dialog?.close()}
					data-goal-ignore="Отмена создания бренда в редакторе">Отмена</button
				>
				<button
					type="submit"
					class="min-h-11 rounded-xl bg-link-700 px-5 font-semibold text-on-accent disabled:opacity-60"
					disabled={busy || !!logoError}
					data-goal-ignore="Создание бренда в справочнике сайта"
					>{progress !== null ? `Загрузка ${progress}%` : busy ? 'Сохраняем…' : 'Добавить'}</button
				>
			</div>
		</form>
	</dialog>
{/if}
