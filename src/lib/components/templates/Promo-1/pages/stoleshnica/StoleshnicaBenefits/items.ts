export const defaultItems = [
	{
		title: 'Точный расчёт',
		desc: 'Замер с точностью до миллиметра для идеальной подгонки',
		icon: 'calc',
		color: 'amber'
	},
	{
		title: 'Профессиональный монтаж',
		desc: 'Установка с герметизацией стыков и вырезами под технику',
		icon: 'tools',
		color: 'sky'
	},
	{
		title: 'Гарантия 2-10 лет',
		desc: 'Гарантия на материал и работы по установке вашего изделия',
		icon: 'shield',
		color: 'emerald'
	}
];
export type Benefit = (typeof defaultItems)[number];
