<script lang="ts">
	import UniversityMark from '../../UniversityMark.svelte';

	/**
	 * Веер учебников для v2 героя Университета. Каждая книга — дисциплина
	 * и свой приглушённый цвет: оттенок берётся из пер-карточных шкал системы
	 * (`--ds-cat-*`) и смешивается с нейтральной `ink`, поэтому смена
	 * дизайн-системы перекрашивает книги вместе с сайтом.
	 *
	 * Анимация: при первом показе книги раскрываются веером из стопки по очереди,
	 * затем веер едва заметно «дышит». Наведение раскрывает веер шире,
	 * книга под курсором выдвигается. «Уменьшить движение» — статичный веер.
	 */
	let { titles }: { titles: string[] } = $props();

	const hues = [
		'var(--ds-cat-8-500)',
		'var(--ds-cat-3-500)',
		'var(--ds-cat-5-500)',
		'var(--ds-cat-6-500)',
		'var(--ds-cat-9-500)',
		'var(--ds-cat-1-500)',
		'var(--ds-cat-4-500)',
		'var(--ds-cat-2-500)'
	];
	const books = $derived(titles.slice(0, hues.length).map((title, i) => ({ title, hue: hues[i] })));

	// Без JS веер стоит раскрытым; стопка-заготовка включается только здесь.
	function unfold(node: HTMLElement) {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		node.classList.add('is-armed');
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				requestAnimationFrame(() => node.classList.add('is-open'));
				observer.disconnect();
			},
			{ threshold: 0.2 }
		);
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}
</script>

<div class="bf" aria-hidden="true" use:unfold style:--count={books.length}>
	<div class="bf-shadow"></div>
	<div class="bf-float">
		<div class="bf-fan">
			{#each books as book, i (book.title)}
				<div class="bf-book" style:--leaf={i} style:--hue={book.hue}>
					<div class="bf-pages"></div>
					<div class="bf-cover">
						<span class="bf-spine"></span>
						<div class="bf-face">
							<UniversityMark class="bf-mark" />
							<span class="bf-label">
								<span class="bf-kicker">Курс</span>
								<span class="bf-title">{book.title}</span>
							</span>
							<span class="bf-imprint">Университет · о доме</span>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	.bf {
		--mid: calc((var(--count, 7) - 1) / 2);
		--spread: 12deg;
		position: relative;
		width: 100%;
		height: 540px;
		perspective: 1200px;
		isolation: isolate;
	}
	/* Пустые 3D-слои не должны перехватывать курсор у нижних книг. */
	.bf-float {
		position: absolute;
		inset: 0;
		transform-style: preserve-3d;
		pointer-events: none;
	}
	.bf-book {
		pointer-events: auto;
	}
	.bf-fan {
		position: absolute;
		inset: 76px 0 0;
		transform: translateX(28px) scale(1.15) rotate(-10deg) rotateX(14deg) rotateY(-16deg);
		transform-style: preserve-3d;
	}
	/* Средние ширины: колонка уже, веер не должен наползать на карточку текста. */
	@media (min-width: 861px) and (max-width: 1279px) {
		.bf-fan {
			transform: translateX(24px) scale(0.92) rotate(-10deg) rotateX(14deg) rotateY(-16deg);
		}
	}

	/* Книга: блок страниц под обложкой + обложка. */
	.bf-book {
		--book: color-mix(in oklab, var(--hue) 46%, var(--ds-ink-600));
		--book-deep: color-mix(in oklab, var(--book) 70%, var(--ds-scrim));
		--book-light: color-mix(in oklab, var(--book) 78%, var(--ds-light-surface-paper));
		--foil: color-mix(in oklab, var(--ds-light-surface-paper) 88%, var(--hue));
		position: absolute;
		width: 210px;
		height: 300px;
		left: calc(50% - 105px);
		top: 10px;
		transform-origin: 14% 96%;
		transform: rotate(calc((var(--leaf) - var(--mid)) * var(--spread)))
			translateZ(calc(var(--leaf) * 8px)) translateY(var(--pull, 0px));
		transition: transform 700ms var(--ds-motion-ease);
		transition-delay: calc(var(--leaf) * 70ms);
	}
	/* Обрез страниц: выступает справа и снизу, тонкие листы. */
	.bf-pages {
		position: absolute;
		inset: 5px -5px -6px 8px;
		border-radius: 2px 5px 5px 2px;
		background:
			linear-gradient(
				to right,
				color-mix(in oklab, var(--ds-scrim) 14%, transparent),
				transparent 18%
			),
			repeating-linear-gradient(
				to bottom,
				var(--ds-light-surface-paper) 0 1.5px,
				color-mix(in oklab, var(--ds-light-surface-paper) 82%, var(--ds-ink-400)) 1.5px 2.5px
			);
		box-shadow: 0 1px 0 color-mix(in oklab, var(--ds-ink-400) 50%, transparent);
	}
	.bf-cover {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: 3px 7px 7px 3px;
		background:
			/* блик на ламинированном переплёте */
			linear-gradient(
				118deg,
				color-mix(in oklab, var(--ds-light-surface-paper) 26%, transparent) 0%,
				transparent 32%,
				transparent 72%,
				color-mix(in oklab, var(--ds-scrim) 16%, transparent) 100%
			),
			/* фактура переплётной ткани */
			repeating-linear-gradient(
					0deg,
					color-mix(in oklab, var(--ds-scrim) 5%, transparent) 0 1px,
					transparent 1px 3px
				),
			repeating-linear-gradient(
				90deg,
				color-mix(in oklab, var(--ds-light-surface-paper) 5%, transparent) 0 1px,
				transparent 1px 3px
			),
			var(--book);
		box-shadow:
			inset 0 0 0 1px color-mix(in oklab, var(--book-deep) 60%, transparent),
			1px 2px 3px color-mix(in oklab, var(--ds-scrim) 18%, transparent),
			8px 18px 28px -8px color-mix(in oklab, var(--ds-scrim) 32%, transparent);
	}
	/* Корешок: тень, бинты и шарнирная канавка. */
	.bf-spine {
		position: absolute;
		inset: 0 auto 0 0;
		width: 22px;
		background:
			linear-gradient(
				to bottom,
				transparent 9%,
				var(--book-light) 9% 10.5%,
				transparent 10.5% 89.5%,
				var(--book-light) 89.5% 91%,
				transparent 91%
			),
			linear-gradient(
				to right,
				var(--book-deep),
				var(--book) 55%,
				color-mix(in oklab, var(--ds-scrim) 22%, var(--book)) 82%,
				var(--book-light) 92%,
				transparent
			);
	}
	.bf-face {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100%;
		padding: 24px 22px 22px 38px;
		color: var(--foil);
	}
	.bf-face :global(.bf-mark) {
		width: 26px;
		height: 26px;
		opacity: 0.9;
	}
	/* Тиснёная плашка с названием. */
	.bf-label {
		display: grid;
		gap: 8px;
		margin-top: 28px;
		padding: 14px 0 14px;
		border-block: 1px solid color-mix(in oklab, var(--foil) 55%, transparent);
	}
	.bf-kicker {
		font-size: 9px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		opacity: 0.8;
	}
	.bf-title {
		font-family: var(--ds-font-university);
		font-size: 28px;
		line-height: 1.02;
		letter-spacing: var(--ds-font-university-tracking);
		text-shadow:
			0 1px 0 color-mix(in oklab, var(--ds-scrim) 28%, transparent),
			0 -1px 0 color-mix(in oklab, var(--ds-light-surface-paper) 12%, transparent);
	}
	.bf-imprint {
		margin-top: auto;
		font-size: 8.5px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		opacity: 0.75;
	}

	.bf-shadow {
		position: absolute;
		left: 16%;
		bottom: 14px;
		width: 66%;
		height: 36px;
		border-radius: 50%;
		background: color-mix(in oklab, var(--ds-scrim) 20%, transparent);
		filter: blur(22px);
		transform: rotate(-7deg);
		transition:
			opacity 700ms var(--ds-motion-ease),
			transform 700ms var(--ds-motion-ease);
	}

	/* Стопка до раскрытия. */
	.bf:global(.is-armed:not(.is-open)) .bf-book {
		transform: rotate(-2deg) translateZ(calc(var(--leaf) * 2px)) translateY(40px);
		opacity: 0;
	}
	.bf:global(.is-armed:not(.is-open)) .bf-shadow {
		opacity: 0;
		transform: rotate(-7deg) scaleX(0.6);
	}
	.bf:global(.is-armed) .bf-book {
		transition:
			transform 900ms var(--ds-motion-ease),
			opacity 500ms var(--ds-motion-ease);
		transition-delay: calc(var(--leaf) * 90ms);
	}

	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.bf:global(.is-open) .bf-float {
			animation: bf-breathe 7s ease-in-out 1.6s infinite;
		}
		.bf:hover {
			--spread: 15deg;
		}
		.bf:hover .bf-book {
			transition-delay: 0s;
			transition-duration: 500ms;
		}
		/* Верхняя (последняя) книга остаётся на месте — выдвигаются только те, что под ней. */
		.bf .bf-book:not(:last-child):hover {
			--pull: -26px;
		}
		.bf:hover .bf-shadow {
			transform: rotate(-7deg) scaleX(1.08);
		}
	}
	@keyframes bf-breathe {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-8px);
		}
	}

	@media (max-width: 700px) {
		.bf {
			height: 390px;
		}
		/* В одну колонку веер стоит под текстом — опускать его здесь не нужно. */
		.bf-fan {
			inset: 36px 0 0;
			transform: translate(-8px, -20px) scale(0.62) rotate(-10deg) rotateX(14deg) rotateY(-16deg);
			transform-origin: 50% 20%;
		}
		.bf-shadow {
			bottom: 40px;
		}
	}
	@media (max-width: 360px) {
		.bf {
			height: 340px;
		}
		.bf-fan {
			transform: translate(-8px, -20px) scale(0.54) rotate(-10deg) rotateX(14deg) rotateY(-16deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bf-book,
		.bf-shadow {
			transition: none;
		}
	}
</style>
