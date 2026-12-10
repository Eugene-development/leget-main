import type { SmartCaptchaApi } from './smartcaptcha.js';

/**
 * Невидимая SmartCaptcha как тихая оценка для цели «Форма отправлена».
 *
 * Посетитель капчу не решает: если Яндекс хочет показать задание, виджет
 * уничтожается и токен остаётся пустым. Заявка всё равно отправляется и
 * сохраняется, сервер лишь не засчитывает цель. Так модальное окно формы
 * не перекрывает задание и не блокирует обращение.
 */
export function createInvisibleCaptcha(options: {
	container: HTMLElement;
	sitekey: string;
	load: () => Promise<SmartCaptchaApi | undefined>;
	timeout?: number;
}) {
	let disposed = false;
	let widget: { api: SmartCaptchaApi; id: number } | undefined;
	let subscriptions: Array<() => void> = [];
	let waiter: ((token: string) => void) | undefined;
	let ready: Promise<boolean> | undefined;

	function settle(token: string) {
		const resolve = waiter;
		waiter = undefined;
		resolve?.(token);
	}

	function clear() {
		for (const unsubscribe of subscriptions.splice(0)) {
			try {
				unsubscribe();
			} catch {
				/* Continue cleanup. */
			}
		}
		const previous = widget;
		widget = undefined;
		ready = undefined;
		try {
			if (previous) previous.api.destroy(previous.id);
		} catch {
			/* A broken SDK must not block the form. */
		}
		options.container.replaceChildren();
	}

	function prepare(): Promise<boolean> {
		if (!options.sitekey || disposed) return Promise.resolve(false);
		ready ??= (async () => {
			try {
				const api = await options.load();
				if (!api || disposed || typeof api.execute !== 'function') return false;
				const id = api.render(options.container, {
					sitekey: options.sitekey,
					hl: 'ru',
					invisible: true,
					shieldPosition: 'bottom-left',
					callback: (token) => settle(token || '')
				});
				widget = { api, id };
				subscriptions.push(
					api.subscribe(id, 'challenge-visible', () => {
						// Задание не показываем поверх модального окна: цель просто не засчитается.
						settle('');
						clear();
					})
				);
				for (const event of ['network-error', 'javascript-error', 'token-expired'] as const)
					subscriptions.push(api.subscribe(id, event, () => settle('')));
				return true;
			} catch {
				clear();
				return false;
			}
		})();
		return ready;
	}

	return {
		prepare,
		/** Всегда завершается: токен или пустая строка. */
		async token(): Promise<string> {
			if (!(await prepare()) || !widget || disposed) return '';
			const current = widget;
			settle('');
			const result = new Promise<string>((resolve) => {
				waiter = resolve;
			});
			const timer = setTimeout(() => settle(''), options.timeout ?? 8000);
			try {
				current.api.execute!(current.id);
			} catch {
				settle('');
			}
			const token = await result;
			clearTimeout(timer);
			try {
				// Токен одноразовый: следующая отправка получит новый.
				if (widget === current) current.api.reset(current.id);
			} catch {
				/* Ignore reset failures. */
			}
			return token;
		},
		destroy() {
			disposed = true;
			settle('');
			clear();
		}
	};
}
