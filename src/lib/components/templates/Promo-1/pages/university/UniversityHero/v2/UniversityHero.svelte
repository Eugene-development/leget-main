<script lang="ts">
	// Артикул: 1.32.1.2 — см. docs/architecture/component-articles-map.md
	import { editableText } from '$lib/utils/editable-text';
	import EditableField from '$lib/components/EditableField.svelte';
	import RichText from '$lib/components/RichText.svelte';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';
	import { isLightBlock } from '$lib/utils/block-theme';
	import UniversityMark from '../../UniversityMark.svelte';
	import CertificateVerifier from '$lib/university/CertificateVerifier.svelte';
	import BookFan from './BookFan.svelte';
	import { universityHero as defaults } from '../../content';
	import { reveal } from '../../reveal';
	import '../../../../theme.css';
	import '../../university.css';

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
	// Семь дисциплин + «Материалы»: восьмая книга делает веер шире.
	const bookTitles = [...defaults.disciplines.map((d) => d.title), 'Материалы'];
	let verifier: ReturnType<typeof CertificateVerifier>;
	function fieldValue(key: keyof typeof defaults) {
		const value = editableText(data[key], String(defaults[key]));
		if (key === 'brandName' && value === 'Универ') return defaults.brandName;
		if (key === 'title' && value === 'Хороший дом начинается с понимания.') return defaults.title;
		return String(value);
	}
	// Первый экран: отступ под промо-полосу и шапку меряется по факту, как в v1.
	function fitFirstScreen(node: HTMLElement) {
		const measure = () => {
			const top = Math.max(0, node.getBoundingClientRect().top + window.scrollY);
			node.style.setProperty('--uh2-viewport-offset', `${top}px`);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(document.body);
		window.addEventListener('resize', measure);
		return {
			destroy() {
				observer.disconnect();
				window.removeEventListener('resize', measure);
			}
		};
	}
	async function saveField(field: string, value: unknown) {
		if (!editContext) return;
		const updated = { ...data, [field]: value };
		await saveComponentData(editContext, 'UniversityHero', updated);
		data = updated;
	}
</script>

{#snippet field(key: keyof typeof defaults, label: string)}
	<EditableField
		fieldKey="UniversityHero.{key}"
		{label}
		value={fieldValue(key)}
		{isEditable}
		inline
		onSave={(v) => saveField(key, v)}
	>
		{#snippet children(value)}<RichText {value} />{/snippet}
	</EditableField>
{/snippet}

<section
	use:fitFirstScreen
	id="university-disciplines"
	class="uni uh2 p1-surface-alt"
	data-p1-theme={isLight ? 'light' : 'dark'}
	aria-label="Университет"
>
	<div class="uh2-wrap">
		<!-- Смысловой блок 1: чей это раздел. -->
		<!-- Верхняя строка: логотип слева, проверка дизайнера у правого края блока. -->
		<div class="uh2-top uh2-reveal" use:reveal={!isEditable}>
			<div class="uh2-top-row">
				<div class="uh2-brand p1-title">
					<span class="uh2-brand-mark"><UniversityMark class="uh2-mark" /></span>
					<span class="uh2-wordmark">{@render field('brandName', 'Название Универа')}</span>
				</div>
				<button
					class="uh2-soft uh2-verify"
					title="Проверка дизайнера"
					type="button"
					aria-haspopup="dialog"
					data-metrika-goal="university_hero_v2_certificate_verify_open"
					data-goal-action="open"
					onclick={() => verifier.open()}
				>
					<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"
						><path
							d="M12 3 5 6v5c0 4.4 3 8.4 7 10 4-1.6 7-5.6 7-10V6l-7-3Z"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linejoin="round"
						/><path
							d="m9 12 2 2 4-4"
							stroke="currentColor"
							stroke-width="1.6"
							stroke-linecap="round"
							stroke-linejoin="round"
						/></svg
					>
					<span class="uh2-verify-text">Проверка дизайнера</span>
				</button>
			</div>
		</div>

		<div class="uh2-grid">
			<!-- Смысловой блок 2: обещание и действия. -->
			<div class="uh2-copy uh2-reveal" style:--i={1} use:reveal={!isEditable}>
				<h1 class="uh2-headline p1-title">{@render field('title', 'Заголовок')}</h1>
				<p class="uh2-lead p1-body">{@render field('description', 'Описание')}</p>
				<div class="uh2-actions">
					<a
						class="uh2-primary"
						href="#university-program"
						aria-label={editableText(data.buttonText, defaults.buttonText).replace(/<[^>]*>/g, '')}
					>
						{@render field('buttonText', 'Текст ссылки')}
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
					<a class="uh2-soft" href="/university/student">Моё обучение</a>
				</div>
			</div>

			<!-- Смысловой блок 3: образ — полка учебников по дисциплинам. -->
			<div class="uh2-stage uh2-reveal" style:--i={2} use:reveal={!isEditable}>
				<BookFan titles={bookTitles} />
			</div>
		</div>
	</div>
	<CertificateVerifier bind:this={verifier} />
</section>

<style>
	/* Цвета, радиусы, тени и движение — роли темы Promo-1 и токены дизайн-системы. */
	.uh2 {
		--uh2-wash: color-mix(in oklab, var(--p1-accent) 12%, transparent);
		--uh2-wash-strong: color-mix(in oklab, var(--p1-accent) 20%, transparent);
		display: flex;
		min-height: calc(100svh - var(--uh2-viewport-offset, var(--header-h, 100px)));
		padding: 28px 0 40px;
		color: var(--p1-title);
		overflow: clip;
		scroll-margin-top: calc(var(--header-h, 100px) + 20px);
	}
	.uh2-wrap {
		width: min(100% - 96px, 1280px);
		margin-inline: auto;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}

	/* Верхняя строка: логотип слева, проверка дизайнера у правого края блока. */
	.uh2-top-row {
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.uh2-verify svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
	}
	.uh2-verify {
		flex-shrink: 0;
		gap: 8px;
		padding-inline: 18px 20px;
	}
	/* На телефоне рядом с логотипом не хватает места — круглая кнопка-иконка;
	   текст остаётся доступным именем кнопки. */
	@media (max-width: 520px) {
		.uh2-verify {
			width: 48px;
			padding: 0;
		}
		.uh2-verify svg {
			width: 20px;
			height: 20px;
		}
		.uh2-verify-text {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}

	/* Бренд */
	.uh2-brand {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding: 8px 20px 8px 8px;
		border: 1px solid var(--p1-line);
		border-radius: var(--ds-radius-full);
		background: var(--p1-surface);
	}
	.uh2-brand-mark {
		display: inline-grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: var(--ds-radius-full);
		background: var(--uh2-wash);
		color: var(--p1-accent);
	}
	.uh2-brand-mark :global(.uh2-mark) {
		width: 24px;
		height: 24px;
	}
	.uh2-wordmark {
		font-family: var(--ds-font-university);
		font-size: 22px;
		letter-spacing: var(--ds-font-university-tracking);
	}

	.uh2-grid {
		flex: 1;
		display: grid;
		grid-template-columns: 1.05fr 1fr;
		gap: 24px;
		align-items: stretch;
	}

	/* Обещание */
	/* Карточка облегает содержимое и стоит по центру относительно веера,
	   а не тянется на всю высоту ряда. */
	.uh2-copy {
		align-self: center;
		min-height: 82%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 22px;
		/* Без своей подложки: текст стоит прямо на фоне секции,
		   по одной линии с логотипом сверху. */
		padding: 44px 0;
	}
	.uni h1.uh2-headline {
		margin: 0;
		/* Герой крупнее обычного заголовка страницы; размер остаётся производным от системы. */
		font-size: calc(var(--ds-font-page-title-size) * 1.2);
		max-width: 12ch;
		text-wrap: balance;
	}
	.uh2-lead {
		margin: 0;
		max-width: 44ch;
		font-size: var(--ds-font-prose-size);
		line-height: var(--ds-font-prose-leading);
	}
	.uh2-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 8px;
	}
	.uh2-primary,
	.uh2-soft {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		min-height: 48px;
		padding: 12px 22px;
		border: 0;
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
	.uh2-primary {
		background: var(--ds-accent-surface);
		color: var(--ds-on-accent);
	}
	.uh2-primary svg {
		width: 18px;
		height: 18px;
		flex-shrink: 0;
		transition: transform var(--ds-motion-duration-ui) var(--ds-motion-ease-ui);
	}
	.uh2-soft {
		background: var(--uh2-wash);
		color: var(--p1-accent);
	}
	.uh2-primary:hover,
	.uh2-soft:hover {
		transform: translateY(-2px);
		box-shadow: var(--ds-shadow-soft);
	}
	.uh2-primary:hover {
		background: color-mix(in oklab, var(--p1-accent) 85%, var(--p1-title));
	}
	.uh2-primary:hover svg {
		transform: translateX(3px);
	}
	.uh2-soft:hover {
		background: var(--uh2-wash-strong);
	}
	.uh2-primary:focus-visible,
	.uh2-soft:focus-visible {
		outline: 2px solid var(--p1-accent);
		outline-offset: 3px;
	}

	/* Сцена с книгами */
	/* Без своей подложки: веер стоит прямо на фоне секции, тень рисует BookFan. */
	.uh2-stage {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 520px;
	}

	/* Появление */
	.uh2-reveal:global(.is-armed) {
		opacity: 0;
		transform: translateY(20px);
		transition:
			opacity 600ms var(--ds-motion-ease),
			transform 600ms var(--ds-motion-ease);
		transition-delay: calc(var(--i, 0) * 110ms);
	}
	.uh2-reveal:global(.is-armed.is-shown) {
		opacity: 1;
		transform: none;
	}

	@media (max-width: 1023px) {
		.uh2-wrap {
			width: calc(100% - 48px);
		}
		.uh2-copy {
			padding-block: 36px;
		}
	}
	@media (max-width: 860px) {
		.uh2-grid {
			grid-template-columns: 1fr;
		}
		.uh2-stage {
			min-height: 440px;
		}
	}
	@media (max-width: 700px) {
		.uh2 {
			padding: 20px 0 32px;
		}
		.uh2-wrap {
			width: calc(100% - 32px);
			gap: 16px;
		}
		.uh2-wordmark {
			font-size: 19px;
		}
		.uh2-grid {
			gap: 16px;
		}
		.uh2-copy {
			padding-block: 24px 8px;
			gap: 18px;
		}
		.uh2-actions > :first-child {
			flex: 1 1 100%;
			justify-content: space-between;
		}
		.uh2-stage {
			min-height: 380px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.uh2-primary,
		.uh2-soft,
		.uh2-primary svg {
			transition: none;
		}
		.uh2-primary:hover,
		.uh2-soft:hover,
		.uh2-primary:hover svg {
			transform: none;
		}
	}
</style>
