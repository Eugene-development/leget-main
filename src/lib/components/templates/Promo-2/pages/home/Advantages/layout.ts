import type { Snippet } from 'svelte';

export interface AdvantagesLayout {
	advantageCount: number;
	statCount: number;
	intro: Snippet;
	advantage: Snippet<[number]>;
	stat: Snippet<[number]>;
}
