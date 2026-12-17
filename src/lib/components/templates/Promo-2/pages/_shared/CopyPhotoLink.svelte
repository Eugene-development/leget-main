<script lang="ts">
	import { reportPromo2Interest } from '$lib/yandex-direct/site-behavior';
	import { writeToClipboard } from '$lib/utils/clipboard';

	let { url }: { url: string } = $props();
	let status = $state('');

	async function copyLink(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const dialog = event.currentTarget.closest('dialog');
		const copied = await writeToClipboard(url, dialog ?? undefined);
		if (copied && dialog?.dataset.projectPhoto)
			reportPromo2Interest(event, 'copy', dialog.dataset.projectPhoto);
		status = copied ? 'Ссылка скопирована' : 'Не удалось скопировать ссылку';
	}
</script>

<button
	type="button"
	onclick={copyLink}
	data-goal-ignore="Копирование ссылки на фотографию без формы"
	aria-label="Копировать ссылку на фото"
	title="Копировать ссылку"
	class="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-light text-primary transition-colors hover:bg-primary hover:text-on-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
>
	<svg
		class="size-5"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path
			d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71m2.25 5.82a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
		/>
	</svg>
</button>
<p
	role="status"
	class={['order-last w-full text-center text-sm text-secondary', { 'sr-only': !status }]}
>
	{status}
</p>
