/**
 * Появление при прокрутке для мягких версий блоков Университета.
 *
 * Без JS и в редакторе элементы видны сразу: скрытое состояние (`is-armed`)
 * включает только само действие, `is-shown` — пересечение с экраном.
 * «Уменьшить движение» отключает анимацию полностью. Стили состояний
 * объявляет компонент: у каждой версии свой сдвиг и очередь.
 */
export function reveal(node: HTMLElement, enabled: boolean = true) {
	if (
		!enabled ||
		typeof IntersectionObserver === 'undefined' ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		return;
	}
	node.classList.add('is-armed');
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				entry.target.classList.add('is-shown');
				observer.unobserve(entry.target);
			}
		},
		{ rootMargin: '0px 0px -10% 0px', threshold: 0.15 }
	);
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
		}
	};
}
