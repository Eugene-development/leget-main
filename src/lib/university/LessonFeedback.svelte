<script lang="ts">
	import { createFormSender } from '$lib/utils/form-submission';
	import type { Course, Lesson } from './types';
	let { course, lesson }: { course: Course; lesson: Lesson } = $props();
	const send = createFormSender('university-lesson-feedback');
	let dialog: HTMLDialogElement;
	let message = $state('');
	let phase = $state<'idle' | 'pending' | 'sent' | 'error'>('idle');

	function openFeedback() {
		if (phase === 'sent') phase = 'idle';
		dialog.showModal();
	}
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!message.trim() || phase === 'pending') return;
		phase = 'pending';
		try {
			await send(
				{ course_slug: course.slug, lesson_id: lesson.id, message: message.trim() },
				'lesson-feedback',
				event
			);
			message = '';
			phase = 'sent';
		} catch {
			phase = 'error';
		}
	}
</script>

<button
	type="button"
	class="feedback"
	aria-haspopup="dialog"
	onclick={openFeedback}
	data-metrika-goal="university_lesson_feedback_open"
	data-goal-action="open"
>
	<svg
		width="20"
		height="20"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.7"
		stroke-linejoin="round"
		aria-hidden="true"
		><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z" /><path
			d="M7 9h10M7 13h7"
		/></svg
	>
	Предложить улучшение урока
</button>
<dialog bind:this={dialog} aria-labelledby="feedback-title">
	<header>
		<h2 id="feedback-title">Как улучшить урок?</h2>
		<button
			type="button"
			class="close"
			aria-label="Закрыть форму обратной связи"
			onclick={() => dialog.close()}
			data-metrika-goal="university_lesson_feedback_close"
			data-goal-action="close">×</button
		>
	</header>
	<p>{course.title} · {lesson.title}</p>
	{#if phase === 'sent'}
		<strong role="status">Спасибо! Ваше сообщение принято.</strong>
	{:else}
		<form onsubmit={submit}>
			<label for="lesson-message">Замечание или предложение</label>
			<textarea
				id="lesson-message"
				rows="6"
				required
				maxlength="3000"
				bind:value={message}
				disabled={phase === 'pending'}
				placeholder="Укажите фрагмент урока и расскажите, что стоит исправить или добавить."
			></textarea>
			{#if phase === 'error'}<span role="alert"
					>Не удалось отправить сообщение. Попробуйте ещё раз.</span
				>{/if}
			<footer>
				<small>{message.length} / 3000</small>
				<button
					type="submit"
					disabled={!message.trim() || phase === 'pending'}
					data-metrika-goal="university_lesson_feedback_submit"
					data-goal-action="submit_click"
					data-goal-label="Отправить замечание по уроку"
					>{phase === 'pending' ? 'Отправляем…' : 'Отправить'}</button
				>
			</footer>
		</form>
	{/if}
</dialog>

<style>
	button {
		cursor: pointer;
		font-weight: 600;
	}
	.feedback {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 1.75rem;
		text-align: left;
		background: var(--study-soft);
		padding: 0.8rem 1rem;
		border-radius: 0.85rem;
		font-size: 0.95rem;
	}
	.feedback:hover,
	.close:hover {
		color: var(--study-text);
		text-decoration: underline;
	}
	dialog {
		margin: auto;
		width: min(32rem, calc(100% - 2rem));
		padding: clamp(1.25rem, 4vw, 2rem);
		border: 0;
		border-radius: 1.25rem;
		background: var(--study-bg);
		color: var(--study-text);
		overflow-wrap: anywhere;
	}
	dialog::backdrop {
		background: var(--study-scrim);
	}
	header,
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	h2 {
		font-size: 1.35rem;
		font-weight: 700;
		line-height: 1.25;
	}
	.close {
		font-size: 1.8rem;
		min-width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		background: var(--study-soft);
	}
	p,
	small,
	.close {
		color: var(--study-muted);
	}
	p {
		margin: 0.5rem 0 1.5rem;
		font-size: 0.95rem;
	}
	label {
		font-weight: 600;
	}
	textarea {
		display: block;
		width: 100%;
		margin: 0.5rem 0 0.8rem;
		border: 1px solid var(--study-line);
		border-radius: 0.75rem;
		padding: 0.85rem;
		resize: vertical;
		font-size: 1rem;
	}
	textarea:focus-visible {
		outline: 2px solid var(--study-button);
	}
	span {
		display: block;
		color: var(--study-danger);
		margin-bottom: 1rem;
	}
	footer button {
		padding: 0.75rem 1.25rem;
		border-radius: 0.75rem;
		background: var(--study-button);
		color: var(--study-on-button);
	}
	button:disabled {
		opacity: 0.55;
		cursor: default;
	}
</style>
