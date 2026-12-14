import { gzipSync } from 'node:zlib';
import type { RequestHandler } from './$types';
import { siteAppearanceFromSearch, siteAppearanceStylesheet } from '$lib/site-settings/appearance';

/**
 * Таблица настроек сайта отдельным файлом (см. `siteAppearanceStylesheetHref`).
 *
 * Адрес содержит все значения и версию сборки, поэтому ответ неизменяем и кэшируется
 * браузером на год. Лицензия здесь не читается: из запроса берутся только
 * нормализованные цвета, пресеты и slug системы, чужие данные сюда не попадают.
 *
 * Сжимаем сами: внешний NGINX по умолчанию жмёт только `text/html`, а ~1,1 МБ
 * без сжатия на мобильной сети — именно то, от чего уходим. Готовый gzip
 * храним рядом с текстом, чтобы не жать заново на каждый запрос.
 */
const GZIP_CACHE_LIMIT = 64;
const gzipCache = new Map<string, Uint8Array<ArrayBuffer>>();

function gzipped(css: string, key: string): Uint8Array<ArrayBuffer> {
	let body = gzipCache.get(key);
	if (!body) {
		body = new Uint8Array(gzipSync(css, { level: 6 }));
		if (gzipCache.size >= GZIP_CACHE_LIMIT) gzipCache.delete(gzipCache.keys().next().value!);
		gzipCache.set(key, body);
	}
	return body;
}

export const GET: RequestHandler = ({ url, request }) => {
	const { value, designSystem, scope } = siteAppearanceFromSearch(url.searchParams);
	const css = siteAppearanceStylesheet(value, designSystem, scope);
	const headers: Record<string, string> = {
		'Content-Type': 'text/css; charset=utf-8',
		'Cache-Control': 'public, max-age=31536000, immutable',
		Vary: 'Accept-Encoding'
	};

	if (/\bgzip\b/.test(request.headers.get('accept-encoding') ?? '')) {
		const body = gzipped(css, JSON.stringify([designSystem, scope, value]));
		return new Response(body, { headers: { ...headers, 'Content-Encoding': 'gzip' } });
	}
	return new Response(css, { headers });
};
