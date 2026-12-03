<script lang="ts">
	// Артикул: 1.32.4.2 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import { editableText } from '$lib/utils/editable-text';
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import ContentLoading from '$lib/components/ContentLoading.svelte';
	import type { Course } from '$lib/university/types';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { isLightBlock } from '$lib/utils/block-theme';
	import { universityProgram as defaults } from '../../content';
	import { reveal } from '../../reveal';
	import '../../../../theme.css';

	let {
		data = $bindable({}),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();
	const isLight = $derived(isLightBlock(data, 'light'));
	async function saveField(field: keyof typeof defaults, value: string) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'UniversityProgram', updated);
		data = updated;
	}

	// Тот же каталог, что у v1 (`$lib/university/Catalog.svelte`): меняется только подача.
	let courses = $state<Course[]>([]);
	let loading = $state(true);
	let problem = $state('');
	let selected = $state('Дизайн');
	const disciplines = $derived([...new Set(courses.map((c) => c.discipline))]);
	const visible = $derived(courses.filter((c) => c.discipline === selected));
	async function load() {
		loading = true;
		problem = '';
		try {
			const r = await fetch('/university/api/catalog');
			const result = await r.json();
			if (!r.ok) throw new Error(result.message);
			courses = result.courses;
			if (!courses.some((course) => course.discipline === selected)) {
				selected = courses[0]?.discipline ?? '';
			}
		} catch {
			problem = 'Программа временно недоступна. Попробуйте ещё раз.';
		} finally {
			loading = false;
		}
	}
	onMount(load);

	function plural(n: number, one: string, few: string, many: string) {
		const d = n % 10;
		const h = n % 100;
		if (d === 1 && h !== 11) return `${n} ${one}`;
		if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} ${few}`;
		return `${n} ${many}`;
	}

	const steps = [
		{ title: 'Изучите тему', text: 'Короткая статья, пример и практическое задание.' },
		{
			title: 'Проверьте понимание',
			text: 'Тест после статьи. Оценка и объяснение каждого ответа.'
		},
		{ title: 'Сдайте экзамен', text: 'От 75% верных ответов — сертификат в вашем кабинете.' }
	];
</script>

{#snippet field(key: keyof typeof defaults, label: string)}
	<EditableField
		fieldKey="UniversityProgram.{key}"
		{label}
		value={editableText(data[key], defaults[key])}
		{isEditable}
		inline
		onSave={(value) => saveField(key, value)}
	>
		{#snippet children(value)}<RichText {value} />{/snippet}
	</EditableField>
{/snippet}

<section
	id="university-program"
	class="up2 p1-surface-alt"
	data-p1-theme={isLight ? 'light' : 'dark'}
	aria-label="Учебная программа"
>
	<div class="up2-wrap">
		<!-- Смысловой блок 1: вводная и действия. -->
		<header class="up2-head up2-reveal" use:reveal={!isEditable}>
			<div class="up2-head-copy">
				<h2 class="up2-title p1-title">{@render field('title', 'Заголовок программы')}</h2>
				<p class="up2-lead p1-body">{@render field('description', 'Описание программы')}</p>
			</div>
			<div class="up2-actions">
				<a
					class="up2-button"
					href="/university/auth"
					data-metrika-goal="university_program_v2_register_open"
					data-goal-action="open">Стать студентом</a
				>
				<a class="up2-ghost" href="/university/student">Продолжить обучение</a>
			</div>
		</header>

		<!-- Смысловой блок 2: дисциплины и курсы. -->
		<div class="up2-catalog">
			{#if loading}
				<ContentLoading label="Загружаем учебную программу…" />
			{:else if problem}
				<div class="up2-panel up2-problem">
					<p role="alert" class="p1-body">{problem}</p>
					<button
						class="up2-button"
						onclick={load}
						data-goal-ignore="Повтор загрузки учебного каталога">Повторить</button
					>
				</div>
			{:else if courses.length === 0}
				<p class="up2-panel up2-empty p1-body" role="status">
					Учебная программа готовится. Курсы появятся здесь после публикации.
				</p>
			{:else}
				<nav class="up2-tabs up2-reveal" aria-label="Дисциплины" use:reveal={!isEditable}>
					{#each disciplines as discipline (discipline)}
						<button
							class="up2-tab"
							aria-pressed={selected === discipline}
							onclick={() => (selected = discipline)}
							data-goal-ignore="Выбор учебной дисциплины"
						>
							<span>{discipline}</span>
							<small
								>{plural(
									courses.filter((c) => c.discipline === discipline).length,
									'курс',
									'курса',
									'курсов'
								)}</small
							>
						</button>
					{/each}
				</nav>
				<div class="up2-courses" aria-live="polite">
					{#key selected}
						<h3 class="up2-visually-hidden">{selected}</h3>
						<div class="up2-grid">
							{#each visible as course, i (course.slug)}
								<article class="up2-course up2-reveal" style:--i={i + 1} use:reveal={!isEditable}>
									<div class="up2-course-top">
										<span class="up2-chip">Курс {i + 1}</span>
										<span class="up2-meta p1-body"
											>{plural(course.lessons.length, 'статья', 'статьи', 'статей')} · тесты · экзамен</span
										>
									</div>
									<h4 class="up2-course-title p1-title">{course.title}</h4>
									<p class="up2-course-text p1-body">{course.description}</p>
									<ol class="up2-lessons">
										{#each course.lessons as lesson (lesson.id)}<li class="p1-body">
												{lesson.title}
											</li>{/each}
									</ol>
									<a class="up2-course-link" href="/university/learn/{course.slug}">
										Открыть курс
										<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"
											><path
												d="M5 12h14M13 6l6 6-6 6"
												stroke="currentColor"
												stroke-width="1.6"
												stroke-linecap="round"
												stroke-linejoin="round"
											/></svg
										>
									</a>
								</article>
							{/each}
						</div>
					{/key}
				</div>
			{/if}
		</div>

		<!-- Смысловой блок 3: путь до сертификата. -->
		<div class="up2-method up2-reveal" use:reveal={!isEditable}>
			<h3 class="up2-method-title p1-title">От первой статьи до сертификата</h3>
			<ol class="up2-steps">
				{#each steps as step, i (step.title)}
					<li class="up2-step">
						<span class="up2-step-num" aria-hidden="true">{i + 1}</span>
						<strong class="p1-title">{step.title}</strong>
						<span class="p1-body">{step.text}</span>
					</li>
				{/each}
			</ol>
		</div>
	</div>
</section>

<style>
	/* Цвета, радиусы, тени и движение — роли темы Promo-1 и токены дизайн-системы. */
	.up2 {
		--up2-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		--up2-wash-strong: color-mix(in oklab, var(--p1-accent) 20%, transparent);
		padding: 96px 0;
		color: var(--p1-title);
		scroll-margin-top: calc(var(--header-h, 100px) + 24px);
	}
	.up2-wrap {
		width: min(100% - 96px, 1280px);
		margin-inline: auto;
		display: grid;
		gap: 40px;
	}

	/* Вводная */
	.up2-head {
		display: grid;
		grid-template-columns: 1.3fr auto;
		align-items: end;
		gap: 28px 64px;
		padding: 40px 44px;
		background: var(--p1-surface);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
	}
	h2.up2-title {
		margin: 0 0 14px;
		font-size: var(--ds-font-section-title-size);
		text-wrap: balance;
	}
	.up2-lead {
		margin: 0;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
		max-width: 52ch;
	}
	.up2-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.up2-button,
	.up2-ghost {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 48px;
		padding: 12px 24px;
		border-radius: var(--ds-radius-full);
		font-size: 14px;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.up2-button {
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
		border: 0;
	}
	.up2-ghost {
		background: var(--up2-wash);
		color: var(--p1-accent);
	}
	.up2-button:hover,
	.up2-ghost:hover {
		transform: translateY(-2px);
		box-shadow: var(--ds-shadow-soft);
	}
	.up2-button:hover {
		background: color-mix(in oklab, var(--p1-accent) 85%, var(--p1-title));
	}
	.up2-ghost:hover {
		background: var(--up2-wash-strong);
	}

	/* Дисциплины */
	.up2-catalog {
		display: grid;
		gap: 24px;
	}
	.up2-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.up2-tab {
		display: inline-flex;
		align-items: baseline;
		gap: 10px;
		padding: 12px 20px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-full);
		background: var(--p1-card);
		color: var(--p1-title);
		font-size: 15px;
		cursor: pointer;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.up2-tab small {
		font-size: 12px;
		color: var(--p1-muted);
		transition: color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.up2-tab:hover {
		transform: translateY(-2px);
		border-color: color-mix(in oklab, var(--p1-accent) 35%, var(--p1-line));
		box-shadow: var(--ds-shadow-soft);
	}
	.up2-tab[aria-pressed='true'] {
		background: var(--ds-accent-surface);
		border-color: var(--ds-accent-surface);
		color: var(--ds-on-accent);
	}
	.up2-tab[aria-pressed='true'] small {
		color: inherit;
		opacity: 0.8;
	}

	/* Курсы */
	.up2-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: 24px;
	}
	.up2-course {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 30px 30px 26px;
		background: var(--p1-card);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-3xl);
		box-shadow: var(--ds-shadow-card);
		transition:
			transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.up2-course-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
		margin-bottom: 4px;
	}
	.up2-chip {
		display: inline-flex;
		padding: 6px 14px;
		border-radius: var(--ds-radius-full);
		background: var(--up2-wash);
		color: var(--p1-accent);
		font-size: 13px;
	}
	.up2-meta {
		font-size: 13px;
	}
	h4.up2-course-title {
		margin: 0;
		font-size: var(--ds-font-card-title-size);
		text-wrap: balance;
	}
	.up2-course-text {
		margin: 0;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}
	.up2-lessons {
		display: grid;
		gap: 8px;
		margin: 6px 0 0;
		padding: 16px 0 0;
		border-top: 1px solid var(--p1-line);
		list-style: none;
		counter-reset: lesson;
	}
	.up2-lessons li {
		counter-increment: lesson;
		display: grid;
		grid-template-columns: 24px 1fr;
		gap: 8px;
		font-size: 14px;
		line-height: 1.5;
	}
	.up2-lessons li::before {
		content: counter(lesson);
		color: var(--p1-accent);
		font-variant-numeric: tabular-nums;
	}
	.up2-course-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-top: auto;
		padding: 12px 20px;
		border-radius: var(--ds-radius-full);
		background: var(--up2-wash);
		color: var(--p1-accent);
		font-size: 14px;
		text-decoration: none;
		transition:
			background-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	/* Вся карточка курса ведёт по ссылке. */
	.up2-course-link::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: var(--ds-radius-3xl);
	}
	.up2-course-link svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.up2-course:hover,
	.up2-course:focus-within {
		transform: translateY(-4px);
		box-shadow: var(--p1-shadow);
		border-color: color-mix(in oklab, var(--p1-accent) 35%, var(--p1-line));
	}
	.up2-course:hover .up2-course-link,
	.up2-course:focus-within .up2-course-link {
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
	}
	.up2-course:hover .up2-course-link svg,
	.up2-course:focus-within .up2-course-link svg {
		transform: translateX(3px);
	}

	.up2-panel {
		display: grid;
		justify-items: start;
		gap: 16px;
		padding: 28px 32px;
		margin: 0;
		background: var(--p1-card);
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-2xl);
	}

	/* Путь до сертификата */
	.up2-method {
		display: grid;
		grid-template-columns: 1fr 2.4fr;
		align-items: start;
		gap: 28px 56px;
		padding: 40px 44px;
		background: var(--up2-wash);
		border-radius: var(--ds-radius-3xl);
	}
	h3.up2-method-title {
		margin: 0;
		font-size: var(--ds-font-card-title-size);
		text-wrap: balance;
		max-width: 14ch;
	}
	.up2-steps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.up2-step {
		display: grid;
		align-content: start;
		gap: 8px;
		padding: 22px 22px 24px;
		background: var(--p1-card);
		border-radius: var(--ds-radius-2xl);
		font-size: 14px;
		line-height: 1.55;
	}
	.up2-step strong {
		font-size: 16px;
		font-weight: var(--ds-font-heading-sub-weight);
	}
	.up2-step-num {
		display: inline-grid;
		place-items: center;
		width: 32px;
		height: 32px;
		margin-bottom: 6px;
		border-radius: var(--ds-radius-full);
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	/* Фокус клавиатуры */
	.up2-button:focus-visible,
	.up2-ghost:focus-visible,
	.up2-tab:focus-visible,
	.up2-course-link:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}

	.up2-visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Появление: сдвиг снизу, карточки курсов по очереди. */
	.up2-reveal:global(.is-armed) {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 600ms var(--ds-motion-ease),
			transform 600ms var(--ds-motion-ease),
			box-shadow var(--ds-motion-duration-ui) var(--ds-motion-ease-ui),
			border-color var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
		transition-delay: calc(var(--i, 0) * 90ms);
	}
	.up2-reveal:global(.is-armed.is-shown) {
		opacity: 1;
		transform: none;
	}
	.up2-course:global(.is-armed.is-shown):hover,
	.up2-course:global(.is-armed.is-shown):focus-within {
		transform: translateY(-4px);
		transition-delay: 0s;
	}

	@media (max-width: 1279px) {
		.up2-method {
			grid-template-columns: 1fr;
		}
		h3.up2-method-title {
			max-width: none;
		}
	}
	@media (max-width: 1023px) {
		.up2-wrap {
			width: calc(100% - 48px);
		}
		.up2-head {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 700px) {
		.up2 {
			padding: 56px 0;
		}
		.up2-wrap {
			width: calc(100% - 32px);
			gap: 20px;
		}
		.up2-head,
		.up2-method {
			padding: 28px 22px;
			border-radius: var(--ds-radius-2xl);
		}
		.up2-actions > a {
			flex: 1 1 100%;
		}
		.up2-tabs {
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: -16px;
			padding: 2px 16px 6px;
			scrollbar-width: none;
		}
		.up2-tab {
			flex-shrink: 0;
		}
		.up2-grid {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.up2-course {
			padding: 24px 22px 22px;
			border-radius: var(--ds-radius-2xl);
		}
		.up2-course-link::after {
			border-radius: var(--ds-radius-2xl);
		}
		.up2-steps {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.up2-button,
		.up2-ghost,
		.up2-tab,
		.up2-course,
		.up2-course-link,
		.up2-course-link svg {
			transition: none;
		}
		.up2-button:hover,
		.up2-ghost:hover,
		.up2-tab:hover,
		.up2-course:hover,
		.up2-course:focus-within {
			transform: none;
		}
	}
</style>
