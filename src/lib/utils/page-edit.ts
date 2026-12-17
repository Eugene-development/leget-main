import { getAuthToken } from '$lib/utils/auth-session';
import { graphQLError, requestError } from './user-error.js';
/**
 * Утилита для inline-редактирования компонентов страницы.
 *
 * Вызывает мутацию upsertPageComponent через GraphQL API
 * с токеном текущей сессии редактора.
 */

import { getGraphQLUrl } from '$lib/utils/config';
import { usesDraft, saveDraftOperation, type PageDraft } from '$lib/growth/drafts';

const UPSERT_MUTATION = `
  mutation UpsertPageComponent($pageId: ID!, $licenseId: ID!, $type: String!, $data: JSON!) {
    upsertPageComponent(pageId: $pageId, licenseId: $licenseId, type: $type, data: $data) {
      id
      type
      data
      isActive
    }
  }
`;

const UPDATE_LICENSE_MUTATION = `
  mutation UpdateLicense($id: ID!, $headerData: JSON, $footerData: JSON) {
    updateLicense(id: $id, headerData: $headerData, footerData: $footerData) {
      id
      headerData
      footerData
    }
  }
`;

export interface EditContext {
	device?: import('./device-content').DeviceEditor;
	pageId: string;
	licenseId: string;
	templateId?: number | null;
	slug?: string | null;
}

export interface PageSeoVariable {
	token: string;
	label: string;
	value: string;
}

export interface PageSeoData {
	title: string | null;
	description: string | null;
	keywords: string | null;
	rawTitle: string | null;
	rawDescription: string | null;
	isDynamic: boolean;
	pattern: string;
	variables: PageSeoVariable[];
}

const UPDATE_PAGE_SEO_MUTATION = `
  mutation UpdatePageSeo(
    $id: ID!
    $licenseId: ID!
    $seoTitle: String
    $seoDescription: String
    $seoKeywords: String
  ) {
    updatePage(
      id: $id
      licenseId: $licenseId
      seoTitle: $seoTitle
      seoDescription: $seoDescription
      seoKeywords: $seoKeywords
    ) {
      id
      seoTitle
      seoDescription
      seoKeywords
    }
  }
`;

/** Save metadata for the current page; blank values remove the override. */
export async function savePageSeo(
	context: EditContext,
	values: { title: string; description: string; keywords: string }
): Promise<void> {
	if (usesDraft(context)) {
		await saveDraftOperation(context, { kind: 'seo', ...values });
		return;
	}
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const response = await fetch(getGraphQLUrl(), {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: UPDATE_PAGE_SEO_MUTATION,
			variables: {
				id: context.pageId,
				licenseId: context.licenseId,
				seoTitle: values.title.trim() || null,
				seoDescription: values.description.trim() || null,
				seoKeywords: values.keywords.trim() || null
			}
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);
}

export interface ComponentVariantArticle {
	version: number;
	article: string;
}

export interface ComponentArticle {
	article: string;
	variants: ComponentVariantArticle[];
}

/** Каталог текущей страницы из renderPage; контекст изолирован между SSR-запросами. */
export const COMPONENT_ARTICLES_CONTEXT = Symbol('component-articles');
export type ComponentArticleLookup = (type: string) => ComponentArticle | null;

// ── Артикулы layout-компонентов (полоса акций/баннер/меню/футер) ─────────────
// Эти компоненты общие для всех страниц и не привязаны к slug страницы, поэтому
// их артикул не лежит в каталожной системе (template_pages/components). Сегмент 2 —
// буквенный код раздела вместо номера страницы: П — полоса акций (над баннером),
// Б — баннер, В — верхняя панель, М — меню (хэдер), Ф — футер.
// Формат: {template}.{код}.1.{version}
// (component_number = 1 — один слот на раздел). Артикул детерминирован и
// стабилен (как и каталожные). Порядок ключей ниже — сверху вниз по странице.
export const LAYOUT_SECTION_CODES: Record<string, string> = {
	PromoStrip: 'П',
	Banner: 'Б',
	TopBar: 'В',
	Header: 'М',
	Footer: 'Ф'
};

/**
 * Артикул layout-компонента: 4 сегмента (с version) или 3 (без).
 * Возвращает null для неизвестных layout-типов.
 */
export function getLayoutComponentArticle(
	templateId: number,
	type: string,
	version?: number | null
): string | null {
	const code = LAYOUT_SECTION_CODES[type];
	if (!code) return null;
	const base = `${templateId}.${code}.1`;
	return version ? `${base}.${version}` : base;
}

/**
 * Сохраняет обновлённые данные компонента через GraphQL мутацию.
 *
 * @param context - pageId и licenseId для идентификации компонента
 * @param type - тип компонента (например, "Hero", "Text")
 * @param data - полный объект данных компонента (все поля, включая изменённое)
 * @throws Error если запрос завершился с ошибкой
 */
export async function saveComponentData(
	context: EditContext,
	type: string,
	data: Record<string, unknown>
): Promise<string | null> {
	const device = context.device;
	const content = device?.content(type, false);
	if (device && content) {
		return content.save(device.target, device.text(), data, (payload) =>
			saveComponentData({ ...context, device: undefined }, type, payload)
		);
	}
	if (usesDraft(context)) {
		const result = await saveDraftOperation<PageDraft & { componentId: string }>(context, {
			kind: 'component',
			scope: context.slug === '__global__' ? 'global' : 'page',
			type,
			data
		});
		data._componentId = result.componentId;
		return result.componentId;
	}
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const apiUrl = getGraphQLUrl();

	const response = await fetch(apiUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: UPSERT_MUTATION,
			variables: {
				pageId: context.pageId,
				licenseId: context.licenseId,
				type,
				data
			}
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);

	// Сервер генерирует ULID `id` при первой записи компонента. Раньше он попадал
	// в клиентское состояние только через invalidateAll() (полный refetch после
	// каждого сохранения — причина «зависаний» 3–5 с). Refetch убран, поэтому
	// синхронизируем id прямо в переданный blob: чинит появление кнопки «Сброс»
	// сразу после первого сохранения нового блока (без перезагрузки) и для
	// свитчер-, и для не-свитчер-компонентов.
	const saved = result.data?.upsertPageComponent;
	const version = saved?.data?._promotionVersion;
	if (typeof version === 'string') data._promotionVersion = version;
	const id = saved?.id ?? null;
	if (id && !data._componentId) {
		data._componentId = id;
	}

	return id;
}

const DELETE_COMPONENT_MUTATION = `
  mutation DeletePageComponent($id: ID!, $licenseId: ID!) {
    deletePageComponent(id: $id, licenseId: $licenseId) {
      id
    }
  }
`;

/**
 * Удаляет изменённый пользователем компонент страницы (сбрасывает к стартовому состоянию).
 *
 * @param context - pageId и licenseId
 * @param componentId - ID записи PageComponent в базе данных
 */
export async function deleteComponentData(
	context: EditContext,
	componentId: string
): Promise<void> {
	if (usesDraft(context)) {
		await saveDraftOperation(context, { kind: 'reset', componentId });
		return;
	}
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const apiUrl = getGraphQLUrl();

	const response = await fetch(apiUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: DELETE_COMPONENT_MUTATION,
			variables: {
				id: componentId,
				licenseId: context.licenseId
			}
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);
}

/**
 * Сохраняет данные хэдера или футера (глобальные для всего сайта).
 */
export async function saveLayoutData(
	context: EditContext,
	type: 'Header' | 'Footer',
	data: Record<string, unknown>
): Promise<void> {
	const device = context.device;
	const content = device?.content(type, true);
	if (device && content) {
		return content.save(device.target, device.text(), data, (payload) =>
			saveLayoutData({ ...context, device: undefined }, type, payload)
		);
	}
	if (usesDraft(context)) {
		await saveDraftOperation(context, { kind: 'layout', type, data });
		return;
	}
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const apiUrl = getGraphQLUrl();

	const response = await fetch(apiUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: UPDATE_LICENSE_MUTATION,
			variables: {
				id: context.licenseId,
				headerData: type === 'Header' ? data : undefined,
				footerData: type === 'Footer' ? data : undefined
			}
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);
}

const LIST_BUCKET_FILES_QUERY = `
  query ListBucketFiles($folder: String, $maxKeys: Int, $licenseId: ID) {
    listBucketFiles(folder: $folder, maxKeys: $maxKeys, licenseId: $licenseId) {
      key
      url
      size
      lastModified
    }
  }
`;

const TOGGLE_CATEGORY_MUTATION = `
  mutation ToggleCategory($id: ID!, $licenseId: ID!, $isEnabled: Boolean!) {
    toggleCategory(id: $id, licenseId: $licenseId, isEnabled: $isEnabled) {
      id
      is_enabled
    }
  }
`;

export interface BucketFile {
	key: string;
	url: string;
	size: number | null;
	lastModified: string | null;
}

/**
 * Загружает список файлов из бакета для текущего лицензиата.
 *
 * @param folder  - папка внутри бакета (например «bg»). По умолчанию «bg».
 * @param maxKeys - максимальное количество файлов (до 200). По умолчанию 100.
 * @param licenseId - лицензия открытого в редакторе сайта
 */
export async function listBucketFiles(
	folder = 'bg',
	maxKeys = 100,
	licenseId?: string
): Promise<BucketFile[]> {
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const apiUrl = getGraphQLUrl();

	const response = await fetch(apiUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: LIST_BUCKET_FILES_QUERY,
			variables: { folder, maxKeys, licenseId }
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);

	return (result.data?.listBucketFiles ?? []) as BucketFile[];
}

/**
 * Переключает видимость пункта каталога только на сайте из контекста правки.
 */
export async function toggleCategory(
	context: EditContext,
	id: string,
	isEnabled: boolean
): Promise<void> {
	const token = getAuthToken();

	if (!token) {
		throw requestError(401);
	}

	const apiUrl = getGraphQLUrl();

	const response = await fetch(apiUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({
			query: TOGGLE_CATEGORY_MUTATION,
			variables: { id, licenseId: context.licenseId, isEnabled }
		})
	});

	const result = await response.json().catch(() => null);
	if (!response.ok || result?.errors?.length) throw graphQLError(response.status, result?.errors);
	if (!result?.data) throw requestError(502);
}
