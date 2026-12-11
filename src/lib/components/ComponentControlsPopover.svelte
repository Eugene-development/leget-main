<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import type { Snippet } from 'svelte';
	import {
		componentControlsScope,
		stickyComponentControls
	} from '$lib/utils/sticky-component-controls';
	let {
		label,
		mobileLabel = label,
		children,
		onClose = () => {}
	}: {
		label: string;
		mobileLabel?: string;
		children: Snippet;
		onClose?: () => void;
	} = $props();
	const mobile = new MediaQuery('(max-width: 767px)');
	const inline = $derived(mobile.current);
	let open = $state(false);
	let trigger = $state<HTMLButtonElement>();
	const id = $props.id();
	$effect(() => {
		if (trigger && !inline) return stickyComponentControls(trigger)?.destroy;
	});
	function close() {
		open = false;
		onClose();
	}
	function position(node: HTMLElement) {
		document.body.appendChild(node);
		let frame = 0;
		function update() {
			if (!trigger) return;
			const rect = trigger.getBoundingClientRect();
			const header = document.querySelector<HTMLElement>('[data-scroll-chrome], header');
			const top = header?.contains(trigger)
				? 0
				: Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
			const scope = componentControlsScope(trigger)?.getBoundingClientRect();
			// Do not leave the previous block's menu floating over the header.
			// Scope geometry is stable even before the sticky action's next frame.
			if (scope && (scope.bottom < top + rect.height + 8 || scope.top >= innerHeight)) {
				close();
				return;
			}
			node.style.left = `${Math.max(8, Math.min(rect.right - node.offsetWidth, innerWidth - node.offsetWidth - 8))}px`;
			node.style.top = `${rect.bottom + 8}px`;
			frame = requestAnimationFrame(update);
		}
		update();
		return {
			destroy() {
				cancelAnimationFrame(frame);
				node.remove();
			}
		};
	}
	function keydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !open) return;
		// A native modal can still own Escape when focus has moved to the browser chrome.
		if (document.querySelector('dialog:modal')) return;
		// Leave Escape to a modal drawer when one is open.
		if (event.target instanceof Element && event.target.closest('[role="dialog"]')) return;
		close();
		trigger?.focus({ preventScroll: true });
	}
</script>

<svelte:window onkeydown={keydown} />
<button
	bind:this={trigger}
	data-field-toolbar-anchor
	data-controls-panel={id}
	type="button"
	aria-label={`Управление компонентом: ${label}`}
	title={`Управление компонентом: ${label}`}
	aria-expanded={open}
	aria-controls={id}
	onclick={() => {
		if (open) close();
		else open = true;
	}}
	class:mobile-trigger={inline}
	class="relative z-[190] flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-on-dark/10 bg-ink-950/75 text-on-dark shadow-lg transition-colors hover:border-on-dark/25 hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link-500"
>
	<svg
		width="20"
		height="20"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path
			d="m9.5 3-.6 2.4-1.5.9-2.4-.7-2.5 4.3 1.8 1.7v1.8l-1.8 1.7L5 19.4l2.4-.7 1.5.9.6 2.4h5l.6-2.4 1.5-.9 2.4.7 2.5-4.3-1.8-1.7v-1.8l1.8-1.7L19 5.6l-2.4.7-1.5-.9L14.5 3z"
		/>
		<circle cx="12" cy="12.5" r="3" />
	</svg>
	{#if inline}<span>{mobileLabel}</span>{/if}
</button>
{#if open && inline}
	<div {id} data-component-controls-panel role="group" aria-label={label} class="mobile-actions">
		{@render children()}
	</div>
{:else if open}
	<div
		use:position
		{id}
		data-component-controls-panel
		role="group"
		aria-label={`Кнопки компонента: ${label}`}
		class="fixed z-[180] flex w-max max-w-[calc(100vw-1rem)] flex-wrap items-center justify-end gap-2 rounded-xl border border-on-dark/10 bg-ink-950/95 p-2 font-sans text-on-dark shadow-2xl"
	>
		{@render children()}
	</div>
{/if}

<style>
	.mobile-trigger {
		width: auto;
		max-width: 100%;
		gap: .5rem;
		padding-inline: .875rem;
		font-size: .875rem;
	}
	.mobile-trigger span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.mobile-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: .5rem;
		width: 100%;
		padding: .5rem;
		border-radius: .75rem;
		background: var(--ds-ink-950);
		color: var(--ds-on-dark);
	}
	.mobile-actions :global(button) { min-height: 44px; min-width: 44px; }
</style>
