import buttons from './button-goals.json';
import { serviceOrderFormId } from '../utils/service-order-form-id';
import { templateGoalName } from './tracking';

const formsByButton: Partial<Record<string, { formId: string; label: string }>> = {
	layout_footer_v1_footer_submit_click_1: {
		formId: 'promo1-footer-subscription',
		label: 'Подписка в подвале'
	},
	b2b_partner_registration_submit: {
		formId: 'promo1-b2b-partner-registration',
		label: 'Регистрация партнёра на странице B2B'
	},
	contacts_site_consultation_submit: {
		formId: 'promo1-contacts-site-consultation',
		label: 'Консультация на странице контактов'
	},
	pages_guarantees_warrantyrequestdrawer_submit_click_1: {
		formId: 'promo1-warranty',
		label: 'Гарантийное обращение'
	},
	pages_installment_installmentplans_submit_click_1: {
		formId: 'promo1-installment',
		label: 'Заявка на рассрочку'
	},
	pages_partnership_partnershipdrawer_submit_click_1: {
		formId: 'promo1-partnership',
		label: 'Заявка на партнёрство'
	},
	glass_mirrors_submit: { formId: 'promo1-glass-mirrors', label: 'Заявка на стекло или зеркало' },
	pages_vacancy_vacancyform_submit_click_1: {
		formId: 'promo1-vacancy',
		label: 'Отклик на вакансию'
	},
	pages_careers_careersform_submit_click_1: {
		formId: 'promo2-careers',
		label: 'Отклик на странице карьеры'
	},
	pages_designers_designersform_submit_click_1: {
		formId: 'promo2-designers',
		label: 'Анкета дизайнера'
	},
	pages_contacts_form_submit_click_1: { formId: 'promo3-contact', label: 'Обратная связь' },
	pages_vacancies_form_submit_click_1: { formId: 'promo3-vacancy', label: 'Отклик на вакансию' },
	kitchen_estimate_submit: { formId: 'kitchen-estimate', label: 'Заявка из калькулятора кухни' }
};

function formForButton(button: (typeof buttons)[number], template: string) {
	const prefix = template.toLowerCase().replace('-', '');
	if (button.id === 'lead_catcher_submit') {
		return { formId: `${prefix}-lead-catcher`, label: 'Всплывающая форма консультации' };
	}
	if (button.id === 'pages_contact_contactform_submit_click_1') {
		return { formId: `${prefix}-contact`, label: 'Обратная связь' };
	}
	if ('variant' in button && button.variant) {
		const label = button.label.split(' — ').at(-1) ?? button.label;
		switch (button.baseId) {
			case 'request_modal_submit':
				return { formId: `promo2-modal-${button.variant}`, label: `Окно «${label}»` };
			case 'serviceorderisland_submit_click_1':
				return { formId: serviceOrderFormId(button.variant), label: `Окно «${label}»` };
			case 'pages_services_shared_serviceheroform_submit_click_1':
				return { formId: `service-hero-${button.variant}`, label: `Форма услуги «${label}»` };
		}
	}
	return formsByButton[button.id];
}

export const formGoals = buttons.flatMap((button) => {
	if (button.action !== 'submit_click' || button.mock) return [];
	return button.templates.flatMap((template) => {
		const form = formForButton(button, template);
		if (!form) return [];
		const slug = form.formId.replace(/^promo[123]-/, '').replaceAll('-', '_');
		return [
			{ ...form, button, template, eventName: templateGoalName(template, `form_accepted_${slug}`) }
		];
	});
});

export function formGoalForReceipt(template: string, formId: string): string | undefined {
	return formGoals.find((goal) => goal.template === template && goal.formId === formId)?.eventName;
}
