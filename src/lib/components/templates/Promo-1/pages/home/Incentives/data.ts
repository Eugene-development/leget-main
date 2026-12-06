import { editableText } from '$lib/utils/editable-text';

export type IncentiveGalleryItem = {
	src: string;
	alt: string;
	label: string;
	description: string;
};

export const INCENTIVES_DEFAULT_TITLE = 'С нами выгодно';

export const INCENTIVES_DEFAULT_TEXT =
	'<p>Помогаем выбрать фурнитуру, материалы, цветовые сочетания и производителя мебели — чтобы вы получили честную цену, соблюдение сроков, высокое качество и внимательный сервис без лишних затрат времени и бюджета.</p>';

export const INCENTIVES_DEFAULT_GALLERY: readonly IncentiveGalleryItem[] = [
	{
		src: 'https://storage.yandexcloud.net/leget-main/templates/promo-1/incentives/price.webp',
		alt: 'Образцы материалов и расчёт стоимости мебели',
		label: 'Цена',
		description:
			'Подбираем материалы и фурнитуру под ваш бюджет и фиксируем итоговую стоимость спецификации в договоре — без скрытых доплат в процессе работ.'
	},
	{
		src: 'https://storage.yandexcloud.net/leget-main/templates/promo-1/incentives/timelines.webp',
		alt: 'Монтаж мебели точно в срок',
		label: 'Сроки',
		description:
			'Согласовываем график изготовления, доставки и сборки до старта производства, чтобы монтаж прошёл в назначенный день без простоев ремонта.'
	},
	{
		src: 'https://storage.yandexcloud.net/leget-main/templates/promo-1/incentives/quality-v2.webp',
		alt: 'Ровные фасады и точная подгонка деталей мебели',
		label: 'Качество',
		description:
			'Работаем с проверенными плитными материалами и надёжными механизмами выдвижения: ровная геометрия фасадов, точная присадка и аккуратные стыки.'
	},
	{
		src: 'https://storage.yandexcloud.net/leget-main/templates/promo-1/incentives/service.webp',
		alt: 'Консультация дизайнера с клиентом',
		label: 'Сервис',
		description:
			'Ведём проект от замера и расстановки розеток до финальной регулировки петель — вам не приходится координировать фабрику и сборщиков самим.'
	}
];

function isGalleryItem(value: unknown): value is Partial<IncentiveGalleryItem> {
	return typeof value === 'object' && value !== null;
}

/**
 * Один контракт галереи для всех версий Incentives. Сохранённые значения тенанта
 * имеют приоритет, а отсутствующие поля и пустые URL дополняются стартовыми данными.
 */
export function resolveIncentivesGallery(value: unknown): IncentiveGalleryItem[] {
	const saved = Array.isArray(value) ? value : [];

	return INCENTIVES_DEFAULT_GALLERY.map((fallback, index) => {
		const item = saved[index];
		if (!isGalleryItem(item)) return { ...fallback };

		return {
			src: typeof item.src === 'string' && item.src.trim() ? item.src : fallback.src,
			alt: typeof item.alt === 'string' && item.alt.trim() ? item.alt : fallback.alt,
			label: editableText(item.label, fallback.label),
			description: editableText(item.description, fallback.description)
		};
	});
}
