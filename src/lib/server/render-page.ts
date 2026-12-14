import { error, type RequestEvent } from '@sveltejs/kit';
import { ClientError, type GraphQLClient } from 'graphql-request';
import { createGraphQLClient } from '$lib/utils/graphql-client';
import { readDesignSystem } from '$lib/design-systems/registry';
import {
	loadOfflinePage,
	savePublicPage,
	removePublicPage,
	removePublicSite
} from '$lib/server/offline-pages';

/** Слаг страницы 404 в шаблоне — см. config/templates.php в leget-api. */
const NOT_FOUND_SLUG = '/404';

const RENDER_PAGE_QUERY = `
	query RenderPage($slug: String!) {
		renderPage(slug: $slug) {
			site {
				name
				metaDescription
				templateId
				faviconUrl
				ownerId
				header { data }
				footer { data }
				actionCards
			}
			page {
				id
				licenseId
				slug
				requestedSlug
				componentsData
				seo {
					title
					description
					keywords
					rawTitle
					rawDescription
					isDynamic
					pattern
					variables { token label value }
				}
			}
		}
	}
`;

export interface PageSeoData {
	title: string | null;
	description: string | null;
	keywords: string | null;
	rawTitle: string | null;
	rawDescription: string | null;
	isDynamic: boolean;
	pattern: string;
	variables: Array<{
		token: string;
		label: string;
		value: string;
	}>;
}

export interface RenderPageResponse {
	renderPage: {
		site: {
			name: string | null;
			metaDescription: string | null;
			templateId: number | null;
			faviconUrl: string | null;
			/**
			 * id владельца лицензии. Ответ renderPage кэшируется в API одним куском
			 * на всех посетителей сайта и запрашивается без токена — поэтому сервер
			 * не может сказать «это ты», он говорит «владелец — вот этот». Сверку с
			 * текущей сессией делает клиент (см. PageRenderer.svelte).
			 */
			ownerId: string | null;
			header: { data: Record<string, unknown> } | null;
			footer: { data: Record<string, unknown> } | null;
			/**
			 * Сохранённые карточки акций страницы `/actions` — их читает полоса
			 * акций в шапке, которая стоит на каждой странице. `null` означает
			 * «блок акций тенант не правил», и это НЕ то же, что пустой список;
			 * разбор — в `templates/Promo-1/pages/actions/actionCards.ts`.
			 */
			actionCards: unknown;
			/** Логотип сайта (приоритетно из Hero 2.1.1.1 для Promo-2, иначе header/footer) для водяного знака при скачивании. */
			watermarkLogoUrl?: string | null;
		};
		page: {
			id: string;
			licenseId: string;
			slug: string;
			requestedSlug: string;
			componentsData: unknown[];
			seo: PageSeoData;
		};
	};
}

/**
 * Запрос renderPage к leget-api. Сайт определяется по hostname, который уходит
 * в X-Forwarded-Host — на нём leget-api резолвит лицензию и шаблон.
 *
 * Общий для catch-all маршрута и маршрутов отдельных страниц (src/routes/about
 * и т.п.), чтобы обработка кодов ошибок жила в одном месте.
 */
export async function loadRenderPage(event: RequestEvent, slug: string, token?: string) {
	const hostname = new URL(event.request.url).hostname;
	const saveSnapshot = slug !== '/b2b' && !slug.startsWith('/b2b/');
	const draftToken = event.url.searchParams.get('draft');
	if (draftToken !== null || !saveSnapshot)
		event.setHeaders({
			'cache-control': 'private, no-store',
			'x-robots-tag': 'noindex, nofollow',
			...(draftToken !== null ? { 'referrer-policy': 'no-referrer' } : {})
		});
	if (draftToken !== null && !/^[a-f0-9]{64}$/.test(draftToken))
		error(404, 'Предпросмотр не найден.');
	const client = createGraphQLClient(
		{
			'X-Forwarded-Host': hostname,
			...(token ? { Authorization: `Bearer ${token}` } : {}),
			...(draftToken ? { 'X-Leget-Draft': draftToken } : {})
		},
		3500
	);

	try {
		const data = await client.request<RenderPageResponse>(RENDER_PAGE_QUERY, { slug });

		event.locals.designSystem = readDesignSystem(data.renderPage.site.header?.data);
		event.locals.templateId = data.renderPage.site.templateId;
		const watermarkLogoUrl = await resolvePageWatermarkLogo(client, data.renderPage, slug, draftToken);
		const siteWithLogo = watermarkLogoUrl
			? { ...data.renderPage.site, watermarkLogoUrl }
			: data.renderPage.site;
		const pagePayload = { site: siteWithLogo, page: data.renderPage.page };
		if (!draftToken && saveSnapshot) await savePublicPage(hostname, slug, pagePayload);

		return {
			pageData: pagePayload
		};
	} catch (err) {
		if (err instanceof ClientError) {
			const code = err.response.errors?.[0]?.extensions?.['code'] as string | undefined;

			if (code === 'B2B_ACCESS_DENIED') {
				error(403, 'У вашей роли нет доступа к каталогу B2B.');
			}

			if (code === 'PAGE_PREVIEW_NOT_FOUND') {
				error(410, 'Предпросмотр завершён. Попросите владельца сайта создать новую ссылку.');
			}

			if (code === 'PAGE_NOT_FOUND') {
				if (!draftToken) await removePublicPage(hostname, slug);
				const notFound = await loadNotFoundPage(client, slug);

				// 404 сайта рисуется его же системой: страница обязана выглядеть страницей
				// шаблона, а не заглушкой в чужой палитре. Выбор берём из шапки той же
				// лицензии — она приходит в ответе на '/404'.
				if (notFound) {
					event.locals.designSystem = readDesignSystem(notFound.site.header?.data);
					event.locals.templateId = notFound.site.templateId;
				}

				error(404, { message: 'Not found', pageData: notFound });
			}

			if (code === 'SITE_NOT_FOUND') {
				if (!draftToken) await removePublicSite(hostname);
				// Сайт не резолвится по домену — шаблона нет, показать нечего,
				// кроме нейтральной заглушки из +error.svelte.
				error(404, 'Not found');
			}

			if (code === 'SITE_SUSPENDED') {
				if (!draftToken) await removePublicSite(hostname);
				error(403, 'Site suspended');
			}

			// Business/validation errors must not be hidden behind stale content.
			const errors = err.response.errors ?? [];
			const unavailable =
				err.response.status >= 500 ||
				errors.some(
					(item) =>
						item.message === 'Internal server error' ||
						item.extensions?.code === 'INTERNAL_SERVER_ERROR'
				);
			if (!unavailable) error(502, 'Bad gateway');
		}

		if (!draftToken && saveSnapshot) {
			const offline = await loadOfflinePage(hostname, slug);
			if (offline) {
				event.locals.designSystem = readDesignSystem(offline.site.header?.data);
				event.locals.templateId = offline.site.templateId;
				event.setHeaders({ 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' });
				return { pageData: offline, backendUnavailable: true };
			}
		}
		console.error('[leget-main] Public page backend unavailable');
		error(503, 'Сайт временно недоступен. Попробуйте зайти позже.');
	}
}

/**
 * Данные страницы 404 сайта — тем же запросом renderPage по слагу '/404'.
 *
 * Зачем отдельный запрос, а не рендер ошибки «как есть»: страница 404 обязана
 * выглядеть страницей шаблона (свой хэдер, футер, палитра), а +error.svelte о
 * сайте не знает ничего — layout его не загружает. Ответ уходит в теле ошибки,
 * поэтому статус остаётся честным 404, а не soft-404 с кодом 200.
 *
 * Шаблон без страницы '/404' (и любой сбой при её загрузке) — не повод падать:
 * возвращаем null, +error.svelte покажет нейтральную заглушку.
 */
const PROMO2_DOWNLOAD_SLUGS = new Set(['/styles', '/kitchens', '/wardrobes', '/favorites']);

function readLogoString(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

function findHeroLogo(componentsData: unknown[]): string {
	for (const item of componentsData) {
		const block = item as { type?: string; data?: Record<string, unknown> } | null;
		if (block?.type === 'Hero') {
			const url = readLogoString(block.data?.logoUrl);
			if (url) return url;
		}
		if (block?.type === 'StylesGrid') {
			const url = readLogoString(block.data?._heroLogoUrl);
			if (url) return url;
		}
	}
	return '';
}

async function resolvePageWatermarkLogo(
	client: GraphQLClient,
	renderPage: RenderPageResponse['renderPage'],
	slug: string,
	draftToken: string | null
): Promise<string | null> {
	const inlineLogo = findHeroLogo(renderPage.page.componentsData);
	if (inlineLogo) return inlineLogo;

	if (
		renderPage.site.templateId === 2 &&
		slug !== '/' &&
		!draftToken &&
		PROMO2_DOWNLOAD_SLUGS.has(renderPage.page.slug)
	) {
		try {
			const home = await client.request<RenderPageResponse>(RENDER_PAGE_QUERY, { slug: '/' });
			const homeHeroLogo = findHeroLogo(home.renderPage.page.componentsData);
			if (homeHeroLogo) return homeHeroLogo;
		} catch {
			// Если главная недоступна, переходим к логотипу шапки/подвала
		}
	}

	const headerLogo = readLogoString(renderPage.site.header?.data?.logoUrl);
	if (headerLogo) return headerLogo;

	const footerLogo = readLogoString(renderPage.site.footer?.data?.logoUrl);
	return footerLogo || null;
}

async function loadNotFoundPage(client: GraphQLClient, slug: string) {
	// Сам '/404' не существует в шаблоне — второй такой же запрос вернёт ту же
	// ошибку, поэтому за ним не идём.
	if (slug === NOT_FOUND_SLUG) return null;

	try {
		const data = await client.request<RenderPageResponse>(RENDER_PAGE_QUERY, {
			slug: NOT_FOUND_SLUG
		});

		return { site: data.renderPage.site, page: data.renderPage.page };
	} catch {
		return null;
	}
}
