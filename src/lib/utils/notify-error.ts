import { toast } from '$lib/stores/toast.svelte';
import { SITE_PHONE_FALLBACK, sitePhoneHref } from './site-phone';
import { isCancelled, userErrorMessage } from './user-error.js';

const reportedFormErrors = new WeakSet<object>();

export function notifyFormError(error: unknown, phone: unknown) {
	if (isCancelled(error)) return;
	if (error && typeof error === 'object') reportedFormErrors.add(error);

	const number = typeof phone === 'string' ? phone.trim() : '';
	const href = sitePhoneHref(number);
	toast.error(
		'Не удалось отправить заявку',
		/^tel:\+?\d{6,15}$/.test(href) && href !== sitePhoneHref(SITE_PHONE_FALLBACK)
			? {
					description: 'Позвоните нам по контактному телефону.',
					action: {
						label: number,
						onClick: () => {
							window.location.href = href;
						}
					}
				}
			: { description: 'Позвоните по номеру из контактов сайта или повторите попытку.' }
	);
}

export function notifyError(error: unknown, action?: string): string {
	if (isCancelled(error)) return '';
	const message = userErrorMessage(error, action);
	const alreadyReported = error && typeof error === 'object' && reportedFormErrors.has(error);
	if (typeof window !== 'undefined' && !alreadyReported) toast.error(message);
	return message;
}
