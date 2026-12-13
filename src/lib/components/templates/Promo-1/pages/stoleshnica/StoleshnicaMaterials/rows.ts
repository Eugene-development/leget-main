export const defaultRows = [
	{
		material: 'Кварцевый агломерат',
		price: 'Высокая',
		strength: 'Высокая',
		care: 'Простой',
		strengthColor: 'emerald',
		careColor: 'emerald'
	},
	{
		material: 'Акриловый камень',
		price: 'Средняя',
		strength: 'Средняя',
		care: 'Простой',
		strengthColor: 'amber',
		careColor: 'emerald'
	},
	{
		material: 'Компакт плита',
		price: 'Средняя',
		strength: 'Высокая',
		care: 'Простой',
		strengthColor: 'emerald',
		careColor: 'emerald'
	},
	{
		material: 'ДСП / Постформинг',
		price: 'Низкая',
		strength: 'Средняя',
		care: 'Простой',
		strengthColor: 'amber',
		careColor: 'emerald'
	},
	{
		material: 'Массив дерева',
		price: 'Высокая',
		strength: 'Низкая',
		care: 'Требует ухода',
		strengthColor: 'sky',
		careColor: 'amber'
	},
	{
		material: 'Керамика',
		price: 'Высокая',
		strength: 'Высокая',
		care: 'Простой',
		strengthColor: 'emerald',
		careColor: 'emerald'
	}
];
export type MaterialRow = (typeof defaultRows)[number];
