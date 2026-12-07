import { browser } from '$app/environment';
import { toast as ding } from '@yusufceng1z/ding-svelte';
import { writeToClipboard } from '$lib/utils/clipboard';

export const toast = {
	success(message: string) {
		if (browser) ding.success(message, { duration: 7000 });
	},
	info(message: string) {
		if (browser) ding.info(message, { duration: 7000 });
	},
	error(
		message: string,
		options?: { description?: string; action?: { label: string; onClick: () => void } }
	) {
		if (!browser) return;

		const current = ding.getState().toasts.at(-1);
		if (
			current?.type === 'error' &&
			current.title === message &&
			(current.phase === 'enter' || current.phase === 'open')
		)
			return;

		const duration = 12000;
		const action = {
			label: 'Скопировать',
			onClick() {
				const modal = document.activeElement?.closest<HTMLDialogElement>('dialog:modal');
				void writeToClipboard(message, modal ?? document.body).then((copied) => {
					ding.update(id, {
						description: copied ? 'Уведомление скопировано' : 'Не удалось скопировать уведомление'
					});
				});
				return { action, secondary, duration };
			}
		};
		const secondary = { label: 'Закрыть', onClick() {} };
		const id = ding.error(message, { action, secondary, duration, ...options });
	}
};
