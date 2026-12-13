<script lang="ts">
	import type { Lesson } from '../types';
	import { richTextToPlainText } from '$lib/utils/rich-text';
	import KitchenMorning from '../KitchenMorning.svelte';
	import Player from './Player.svelte';
	import Illustration from './Illustration.svelte';
	import DiagramMotion from './DiagramMotion.svelte';
	import { stories } from './illustrations';
	import { diagrams } from './diagrams';

	let { lesson, courseSlug }: { lesson: Lesson; courseSlug: string } = $props();
	const id = $derived(courseSlug + '/' + lesson.id);
	const story = $derived(stories[id]);
	const task = $derived(diagrams[id]);
	const rows = $derived(lesson.sections?.find((s) => s.diagram?.length)?.diagram);
	const cards = $derived.by(() => {
		const sections = (lesson.sections ?? []).map((s) => ({
			title: s.title,
			body: richTextToPlainText(s.text).trim(),
			diagram: s.diagram
		}));
		if (lesson.practice)
			sections.push({
				title: 'Практика',
				body: richTextToPlainText(lesson.practice).trim(),
				diagram: undefined
			});
		const usable = sections.filter((s) => s.title || s.body);
		return usable.length
			? usable
			: [
					{
						title: lesson.title,
						body: lesson.video_id ? 'Видео урока' : (lesson.questions?.[0]?.text ?? ''),
						diagram: undefined
					}
				];
	});
</script>

{#key id}
	{#if id === 'design-planning/lesson-1' && lesson.title === 'Как превратить привычки семьи в задание для дизайнера'}
		<KitchenMorning />
	{:else if story?.title === lesson.title}
		<Player
			duration={18}
			scenes={story.captions.map((caption, i) => [
				6 * i,
				['Исходные условия', 'Проверка', 'Результат'][i],
				caption
			])}
		>
			{#snippet children(time)}<Illustration {story} {time} />{/snippet}
		</Player>
	{:else if task?.title === lesson.title && rows && rows.every((row) => row.length === rows[0].length) && task.steps.every( ([cells]) => cells.every((n) => n < rows.length * rows[0].length) )}
		<Player
			duration={task.steps.length * 6}
			scenes={task.steps.map((step, i) => [
				i * 6,
				'Разбор схемы · ' + (i + 1) + ' из ' + task.steps.length,
				step[1]
			])}
		>
			{#snippet children(time)}<DiagramMotion {rows} steps={task.steps} {time} />{/snippet}
		</Player>
	{:else}
		<Player
			duration={cards.length * 8}
			scenes={cards.map((card, i) => [
				8 * i,
				'Шаг ' + (i + 1) + ' из ' + cards.length,
				card.body.length > 170 ? card.body.slice(0, 167).replace(/\s+\S*$/, '') + '…' : card.body
			])}
		>
			{#snippet children(time)}
				{@const current = Math.min(cards.length - 1, Math.floor(time / 8))}
				{@const card = cards[current]}
				{@const progress = Math.min(1, (time - current * 8) / 8)}
				{#if card.diagram?.length && card.diagram.flat().length}
					<DiagramMotion
						rows={card.diagram}
						steps={[
							[
								card.diagram.flatMap((row, r) =>
									row.map(
										(_, c) => r * Math.max(...(card.diagram ?? []).map((line) => line.length)) + c
									)
								),
								card.title
							]
						]}
						time={progress * 6}
					/>
				{:else}
					<div class="roadmap">
						<strong style:transform="translateY({12 * (1 - Math.min(1, progress * 4))}px)"
							>{card.title || lesson.title}</strong
						>
						<svg viewBox="0 0 600 60" aria-hidden="true">
							<path d="M24 30H576" stroke="var(--study-line)" stroke-width="6" />
							<path
								d="M24 30H{24 + (552 * (current + progress)) / cards.length}"
								stroke="currentColor"
								stroke-width="6"
							/>
							{#each cards as _, i (i)}
								<circle
									cx={24 + (552 * i) / cards.length}
									cy="30"
									r="10"
									fill={i <= current ? 'currentColor' : 'var(--study-muted)'}
								/>
							{/each}
							<circle
								cx={24 + (552 * (current + progress)) / cards.length}
								cy="30"
								r="13"
								fill="var(--ds-university-accent-deep,currentColor)"
							/>
						</svg>
					</div>
				{/if}
			{/snippet}
		</Player>
	{/if}
{/key}

<style>
	.roadmap {
		padding: 8% 6% 3%;
		background: var(--study-soft);
		text-align: center;
		overflow-wrap: anywhere;
	}
	.roadmap strong {
		display: block;
		font-size: 1.35rem;
	}
	.roadmap svg {
		width: 100%;
		margin-top: 5%;
	}
</style>
