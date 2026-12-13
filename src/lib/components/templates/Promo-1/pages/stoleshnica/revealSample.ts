export function revealSample(node: HTMLElement, animate: boolean) {
	if (
		!animate ||
		!window.IntersectionObserver ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches
	)
		return;

	// Наблюдаем за неподвижной рамкой образца, чтобы поворот не менял порог.
	const threshold = 0.95;
	const inset = Math.min(100, Math.round(window.innerHeight * 0.16));
	const observer = new IntersectionObserver(
		(entries) => {
			if (!entries.some((entry) => entry.intersectionRatio >= threshold)) return;
			node.classList.replace('waiting', 'arrived');
			observer.disconnect();
		},
		{ threshold, rootMargin: `0px 0px -${inset}px 0px` }
	);
	node.classList.add('waiting');
	observer.observe(node);
	return { destroy: () => observer.disconnect() };
}
