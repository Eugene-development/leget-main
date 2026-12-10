export const defaultPlans = [
	{
		months: '6',
		unit: 'месяцев',
		rate: '0%',
		rateLabel: 'переплата',
		badge: 'Популярно',
		badgeColor: 'emerald',
		featured: false,
		downPayment: 'от 0%',
		features: ['Первый взнос от 0%', 'Без скрытых комиссий', 'Быстрое одобрение']
	},
	{
		months: '10',
		unit: 'месяцев',
		rate: '0%',
		rateLabel: 'переплата',
		badge: 'Оптимально',
		badgeColor: 'sky',
		featured: false,
		downPayment: 'от 0%',
		features: ['Первый взнос от 0%', 'Без скрытых комиссий', 'Комфортный платёж']
	},
	{
		months: '12',
		unit: 'месяцев',
		rate: '0%',
		rateLabel: 'переплата',
		badge: 'Рекомендуем',
		badgeColor: 'white',
		featured: true,
		downPayment: 'от 0%',
		features: ['Первый взнос от 0%', 'Минимальный платёж', 'Лучшие условия']
	},
	{
		months: '24',
		unit: 'месяца',
		rate: '~5%',
		rateLabel: 'годовых',
		badge: 'Кредит',
		badgeColor: 'amber',
		featured: false,
		downPayment: 'от 20%',
		features: ['Первый взнос от 20%', 'Низкая ставка', 'Досрочное погашение']
	}
];

export function plansWithNoFirstPaymentForTwelveMonths(configured: unknown): unknown[] {
	const plans = Array.isArray(configured) && configured.length > 0 ? configured : defaultPlans;
	return plans.map((plan) => {
		if (!plan || String(plan.months).trim() !== '12') return plan;
		const features: unknown[] = Array.isArray(plan.features) ? plan.features : [];
		const withoutPayment = features.filter(
			(feature) =>
				typeof feature !== 'string' ||
				!/^\s*(первый взнос|первоначальный взнос|без первого взноса)(?=\s|[:.,;]|$)/iu.test(feature)
		);
		return { ...plan, downPayment: '0%', features: ['Без первого взноса', ...withoutPayment] };
	});
}
