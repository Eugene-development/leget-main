<script lang="ts">
	const duration = 24;
	const scenes = [
		[0, '07:30 · Утро на кухне', 'Один готовит кофе, второй достаёт молоко для завтрака.'],
		[
			4,
			'Где помеха?',
			'Дверца холодильника упирается в человека у кофемашины. Ему приходится отойти.'
		],
		[10, 'Меняем план', 'Перенесём кофемашину вместе с чашками к левому краю столешницы.'],
		[14, 'Повторяем утро', 'Теперь дверца открывается полностью. Оба могут готовить одновременно.'],
		[20, 'Задание дизайнеру', '«Хочу доставать молоко из холодильника, пока рядом готовят кофе».']
	] as const;
	import Player from './animations/Player.svelte';
	import KitchenPlan from './animations/KitchenPlan.svelte';
</script>

<Player {scenes} {duration}>
	{#snippet children(time)}<KitchenPlan {time} />{/snippet}
</Player>
