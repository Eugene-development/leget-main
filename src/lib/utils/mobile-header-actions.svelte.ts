import { getContext, setContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

const key = Symbol('mobile-header-actions');

export function provideMobileHeaderActions() {
	const actions = new SvelteMap<string, () => void>();
	setContext(key, actions);
	return actions;
}

/** Keep each drawer and its draft in the owning component. Only its launch action is shared. */
export function mobileHeaderAction(label: string, enabled: () => boolean, open: () => void) {
	const actions = getContext<SvelteMap<string, () => void> | undefined>(key);
	$effect(() => {
		if (!actions || !enabled()) return;
		actions.set(label, open);
		return () => { actions.delete(label); };
	});
}
