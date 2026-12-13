<script lang="ts">
	let { material }: { material: string } = $props();
	const id = $props.id();
	const finishes = [
		[/кварц/i, 'quartz', 'ink-300'],
		[/акрил/i, 'acrylic', 'cat-1-200'],
		[/компакт/i, 'compact', 'ink-800'],
		[/дсп|постформинг/i, 'laminate', 'cat-1-400'],
		[/массив|дерев/i, 'wood', 'cat-1-700'],
		[/керамик/i, 'ceramic', 'ink-100']
	] as const;
	const finish = $derived(finishes.find(([pattern]) => pattern.test(material)));
	const kind = $derived(finish?.[1]);
</script>

<svg aria-hidden="true" viewBox="0 0 280 140" fill="none">
	<defs>
		<linearGradient id="{id}-polish" x2="95%" y2="35%">
			<stop stop-color="var(--color-on-dark)" stop-opacity=".45" />
			<stop offset=".54" stop-color="var(--color-on-dark)" stop-opacity=".04" />
			<stop offset="1" stop-color="var(--color-scrim)" stop-opacity=".16" />
		</linearGradient>
		<pattern id="{id}-chips" width="31" height="24" patternUnits="userSpaceOnUse">
			<path
				fill="var(--color-on-dark)"
				opacity=".8"
				d="M3 5l5-3 2 5-6 2zM18 16l2-4 4 5-2 2zM28 3h2v2h-2z"
			/>
			<path
				fill="var(--color-ink-900)"
				opacity=".4"
				d="M13 11l2-4 2 3zM6 17l4 2-3 3zM23 4h2v2h-2zM28 21h2v2h-2z"
			/>
		</pattern>
		<clipPath id="{id}-face"><rect width="180" height="96" /></clipPath>
	</defs>
	<g fill="var(--color-{finish?.[2] ?? 'link-200'})">
		<path d="M8 77l180-63 84 39v14l-180 63-84-39z" />
		<path d="M8 77l84 39v14L8 91z" fill="var(--color-scrim)" opacity=".4" />
		<path d="M92 116l180-63v14L92 130z" fill="var(--color-scrim)" opacity=".2" />
		<g transform="matrix(1 -.35 .875 .40625 8 77)" clip-path="url(#{id}-face)">
			<rect width="180" height="96" />
			{#if kind === 'wood' || kind === 'laminate'}
				<g stroke="var(--color-ink-950)" stroke-width=".8" opacity=".38" fill="none">
					{#each Array(32) as _, i}
						<path
							transform="translate(0 {i * 3})"
							d="M0 0 Q30 {i % 5} 60 0 T110 {Math.sin(i * 0.35) * 7} T180 0"
						/>
					{/each}
					<path d="M0 29H180M0 83H180" stroke-width="2" />
				</g>
			{:else if kind === 'ceramic' || kind === 'compact'}
				<g
					stroke={kind === 'compact' ? 'var(--color-on-dark)' : 'var(--color-ink-700)'}
					opacity=".55"
					fill="none"
				>
					<path
						d="M22 -3L30 13l-2 7 11 4 6 16 24 11 8 20 24 10 5 18M145 0l-6 15 13 12 4 14 29 18"
						stroke-width="1.7"
					/>
					<path
						d="M45 40L30 39 15 28 0 33M69 51l14 3 6 10 37 14 9 20M152 27l-3 20 9 8-2 10"
						stroke-width=".65"
					/>
				</g>
			{:else if kind === 'quartz'}
				<rect width="180" height="96" fill="url(#{id}-chips)" />
			{/if}
			<rect width="180" height="96" fill="url(#{id}-polish)" />
		</g>
		<path d="M8 77l84 39 180-63" fill="none" stroke="var(--color-on-dark)" opacity=".52" />
	</g>
</svg>
