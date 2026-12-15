const defaultStyles = [
	{
		id: 'modern',
		name: 'Современный',
		description:
			'Чистые линии, минимализм, интегрированная техника и матовые текстуры для создания идеального пространства',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-modern-20261213.webp',
		tags: ['Минимализм', 'Hi-Tech', 'Матовость']
	},
	{
		id: 'classic',
		name: 'Классика',
		description:
			'Традиционные формы, резные фасады, обилие дерева и теплые оттенки для уюта и респектабельности',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-classic-20261213.webp',
		tags: ['Дерево', 'Резьба', 'Патина']
	},
	{
		id: 'loft',
		name: 'Лофт',
		description:
			'Индустриальный шик: бетон, кирпич, металл и брутальные формы, создающие стильное современное пространство',
		image: 'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-loft-20261213.webp',
		tags: ['Бетон', 'Металл', 'Брутальность']
	},
	{
		id: 'minimalist',
		name: 'Минимализм',
		description:
			'Лаконичность, строгая геометрия форм без лишних деталей, нейтральная палитра для создания просторного интерьера',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-minimalist-20261213.webp',
		tags: ['Лаконичность', 'Геометрия', 'Пространство']
	},
	{
		id: 'modern2',
		name: 'Модерн',
		description:
			'Плавные линии, элегантная асимметрия, сочетание природных мотивов и современных материалов в каждой детали',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-modern2-20261213.webp',
		tags: ['Плавные линии', 'Элегантность', 'Природа']
	},
	{
		id: 'retro',
		name: 'Ретро',
		description:
			'Винтажный шарм, смелые цветовые акценты, стилизованная техника и эстетика, отсылающая к ярким эпохам прошлого',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-retro-20261213.webp',
		tags: ['Винтаж', 'Акценты', 'Стилизация']
	},
	{
		id: 'neoclassic',
		name: 'Неоклассика',
		description:
			'Изящное сочетание традиционных элементов с современными материалами и светлыми интерьерными тонами',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-neoclassic-20261213.webp',
		tags: ['Изящность', 'Мрамор', 'Светлые тона']
	},
	{
		id: 'scandinavian',
		name: 'Скандинавский',
		description:
			'Максимум света и пространства, натуральные материалы, светлое дерево и функциональный лаконичный дизайн',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-scandinavian-20261213.webp',
		tags: ['Свет', 'Уют', 'Функциональность']
	},
	{
		id: 'provence',
		name: 'Прованс',
		description: 'Французский кантри с пастельными тонами, винтажной фурнитурой и домашним теплом',
		image:
			'https://storage.yandexcloud.net/leget-main/templates/promo-2/styles-provence-20261213-v2.webp',
		tags: ['Кантри', 'Винтаж', 'Уют']
	}
];

export type KitchenStyle = (typeof defaultStyles)[number];

export function kitchenStyles(data?: Record<string, unknown> | null): KitchenStyle[] {
	return Array.isArray(data?.styles) && data.styles.length > 0 ? data.styles : defaultStyles;
}
