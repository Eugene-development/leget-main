import type { ServiceType } from '$lib/stores/serviceOrder.svelte';

export const serviceHeroes = {
	ConsultationHero: {
		serviceType: 'consultation',
		image: 'consultation_hero.png',
		title1: 'Консультация',
		title2: 'дизайнера',
		description:
			'На бесплатной консультации поможем выбрать материалы, цвета и технику, предложим разные варианты проекта, сориентируем по условиям работы и по ценам',
		cta: 'Заказать консультацию',
		legacyTitle: null
	},
	DesignProjectHero: {
		serviceType: 'design-project',
		image: 'design_project_hero.png',
		title1: 'Дизайн',
		title2: 'вашего интерьера',
		description:
			'Создаем не просто красивые картинки, а детально проработанные технические решения для безупречной реализации вашего интерьера.',
		cta: 'Начать проект',
		legacyTitle: ['Проект', 'дизайна']
	},
	MeasurementHero: {
		serviceType: 'measurement',
		image: 'measurement_hero.png',
		title1: 'Проектный замер',
		title2: 'помещения',
		description:
			'Точные обмеры — основа качественного дизайн-проекта. Профессиональный замер с фиксацией всех коммуникаций и особенностей помещения.',
		cta: 'Заказать замер',
		legacyTitle: null
	},
	FurnitureProjectHero: {
		serviceType: 'furniture-project',
		image: 'wardrobe_project_no_text.png',
		title1: 'Создание проекта',
		title2: 'мебели',
		description:
			'Индивидуальная мебель, спроектированная под ваше пространство с учётом ваших пожеланий. От стартового эскиза до рабочих чертежей для производства.',
		cta: 'Заказать проект мебели',
		legacyTitle: ['Проектирование', 'мебели']
	},
	AssemblyHero: {
		serviceType: 'assembly',
		image: 'kitchen_assembly_modern.png',
		title1: 'Сборка мебели',
		title2: 'с подключением техники',
		description:
			'Профессиональная сборка и установка мебели любой сложности профессиональным инструментом. Быстро, чисто, аккуратно и с гарантией качества.',
		cta: 'Заказать сборку',
		legacyTitle: ['Сборка и', 'установка']
	}
} as const satisfies Record<
	string,
	{
		serviceType: ServiceType;
		image: string;
		title1: string;
		title2: string;
		description: string;
		cta: string;
		legacyTitle: readonly [string, string] | null;
	}
>;

export type HeroType = keyof typeof serviceHeroes;
