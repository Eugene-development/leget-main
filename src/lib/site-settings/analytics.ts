const YANDEX_COUNTER_ID = /^\d{1,20}$/;
const GOOGLE_TAG_ID = /^(?:G|GT|AW|DC)-[A-Z0-9-]{4,32}$/;

// Accept the Webmaster snippet on paste, but only persist and render its token.
const WEBMASTER_TAG =
	/^<meta\s+name\s*=\s*["']yandex-verification["']\s+content\s*=\s*["']([a-f0-9]{16})["']\s*\/?\s*>$/i;

export function normalizeYandexVerification(value: unknown): string {
	if (typeof value !== 'string') return '';
	const input = value.trim();
	return /^[a-f0-9]{16}$/i.test(input) ? input : WEBMASTER_TAG.exec(input)?.[1] ?? '';
}

/** One headerDataPatch field per event keeps simultaneous changes independent. */
export function goalPauseKey(counterId: string, eventName: string) {
	return `metrikaPaused_${counterId}_${eventName}`;
}

export function normalizeYandexCounterId(value: unknown): string {
	if (typeof value !== 'string') return '';
	const normalized = value.trim();
	return YANDEX_COUNTER_ID.test(normalized) ? normalized : '';
}

export function normalizeGoogleTagId(value: unknown): string {
	if (typeof value !== 'string') return '';
	const normalized = value.trim().toUpperCase();
	return GOOGLE_TAG_ID.test(normalized) ? normalized : '';
}

export function isValidYandexCounterId(value: string): boolean {
	return value === '' || YANDEX_COUNTER_ID.test(value);
}

export function isValidGoogleTagId(value: string): boolean {
	return value === '' || GOOGLE_TAG_ID.test(value);
}

/** Compares the form draft with persisted settings, without claiming delivery of analytics events. */
export function analyticsSettingsStatus(
	value: string,
	savedValue: string,
	provider: 'yandex' | 'google'
): string {
	const current = value.trim();
	const normalize = provider === 'yandex' ? normalizeYandexCounterId : normalizeGoogleTagId;
	const normalized = normalize(current);
	if (current && !normalized) return 'Некорректный ID';
	if (normalized === normalize(savedValue)) {
		if (normalized) return provider === 'yandex' ? 'Подключена' : 'Подключён';
		return provider === 'yandex' ? 'Отключена' : 'Отключён';
	}
	if (!normalized) {
		return provider === 'yandex'
			? 'Будет отключена после сохранения'
			: 'Будет отключён после сохранения';
	}
	return provider === 'yandex'
		? 'Будет подключена после сохранения'
		: 'Будет подключён после сохранения';
}
