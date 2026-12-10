import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { loadRenderPage } from '$lib/server/render-page';
import { templatePageStyles } from '$lib/server/template-page-styles';
import { plansWithNoFirstPaymentForTwelveMonths } from '$lib/components/templates/Promo-1/pages/installment/installment-plans';

export const load: PageServerLoad = async (event) => {
	const slug = '/' + (event.params.slug ?? '');
	const result = await loadRenderPage(event, slug);
	const hostname = event.url.hostname.toLowerCase();
	if (
		(slug === '/contacts' || slug === '/installment') &&
		result.pageData.page.slug === slug &&
		result.pageData.site.templateId === 1 &&
		(hostname === 'novostroy.org' || hostname === 'www.novostroy.org')
	) {
		result.pageData.page = {
			...result.pageData.page,
			componentsData: result.pageData.page.componentsData.map((component) => {
				const block = component as { type?: string; data?: Record<string, unknown> } | null;
				if (slug === '/installment') {
					if (block?.type !== 'InstallmentPlans') return component;
					const plans = plansWithNoFirstPaymentForTwelveMonths(block.data?.plans);
					return { ...block, data: { ...block.data, plans } };
				}
				if (block?.type !== 'ContactCTA') return component;
				const url = String(block.data?.telegramUrl ?? '').trim();
				if (url && !/^https:\/\/t\.me\/?$/i.test(url)) return component;
				return { ...block, data: { ...block.data, telegramUrl: 'https://t.me/novo08' } };
			})
		};
	}
	if (slug === '/404' && result.pageData.site.templateId === 2) {
		error(404, { message: 'Not found', pageData: result.pageData });
	}
	if (!event.isDataRequest)
		event.locals.pageStylesheets = templatePageStyles(
			result.pageData.site.templateId,
			result.pageData.page.slug
		);
	return result;
};
