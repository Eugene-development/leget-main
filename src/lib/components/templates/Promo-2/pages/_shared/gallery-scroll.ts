const DESKTOP_MEDIA_QUERY = '(min-width: 64rem)';

export function nextCardScrollLeft(
	offsets: readonly number[],
	currentScrollLeft: number,
	direction: -1 | 1
): number | null {
	if (offsets.length === 0) return null;

	let closestIndex = 0;
	let smallestDistance = Math.abs(offsets[0] - currentScrollLeft);
	for (let i = 1; i < offsets.length; i += 1) {
		const distance = Math.abs(offsets[i] - currentScrollLeft);
		if (distance < smallestDistance) {
			smallestDistance = distance;
			closestIndex = i;
		}
	}

	const nextIndex = Math.min(offsets.length - 1, Math.max(0, closestIndex + direction));
	return offsets[nextIndex];
}

export function scrollGallery(container: HTMLElement | undefined, direction: -1 | 1): void {
	if (!container) return;

	if (typeof window !== 'undefined' && !window.matchMedia(DESKTOP_MEDIA_QUERY).matches) {
		const cards = Array.from(container.children).filter(
			(child): child is HTMLElement => child instanceof HTMLElement
		);
		if (cards.length > 0) {
			const baseOffset = cards[0].offsetLeft;
			const offsets = cards.map((card) => card.offsetLeft - baseOffset);
			const target = nextCardScrollLeft(offsets, container.scrollLeft, direction);
			if (target !== null) {
				container.scrollTo({ left: target, behavior: 'smooth' });
				return;
			}
		}
	}

	container.scrollBy({ left: direction * container.offsetWidth * 0.8, behavior: 'smooth' });
}
