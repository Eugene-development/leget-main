<script lang="ts">
	let { time }: { time: number } = $props();
	// All positions follow the same clock, including when seeking backwards.
	function ease(start: number, end: number) {
		const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
		return t * t * (3 - 2 * t);
	}
	const machine = $derived(190 - 108 * ease(10.5, 13));
	const retreat = $derived(ease(6, 7) - ease(9, 10));
	const coffeeX = $derived(machine + 30 - 65 * retreat);
	const door = $derived(
		79 * ease(3, 4.5) +
			11 * ease(6.5, 7.3) -
			90 * ease(8, 9) +
			90 * ease(14, 16) -
			90 * ease(17, 18)
	);
	const conflict = $derived(time >= 4 && time < 6.5);
	const breakfastX = $derived(482 - 142 * (ease(0, 3) - ease(9, 10) + ease(12, 14) - ease(18, 20)));
</script>

<svg
	viewBox="0 0 600 302"
	role="img"
	aria-label="Вид сверху. Кофейная зона перемещается влево, освобождая место для дверцы холодильника."
>
	<defs>
		<pattern id="morning-grid" width="24" height="24" patternUnits="userSpaceOnUse">
			<path d="M24 0H0V24" fill="none" stroke="currentColor" opacity=".09" />
		</pattern>
	</defs>
	<rect width="600" height="302" fill="url(#morning-grid)" />
	<g stroke="currentColor" stroke-width="2" fill="var(--study-bg)">
		<rect x="20" y="16" width="560" height="86" rx="8" />
		<path d="M240 16v86M360 16v86M450 16v86" opacity=".35" />
		<rect x="247" y="23" width="106" height="72" rx="6" fill="var(--study-soft)" />
		<path d="M300 29v34m-15-26 30 18m0-18-30 18" />
		<g transform="translate({machine} 0)">
			<rect x="-32" y="24" width="64" height="47" rx="8" fill="var(--study-button)" />
			<path d="M-20 33h40m-20 6v10" stroke="var(--study-on-button)" stroke-width="4" />
			<circle cy="55" r="10" />
			<path d="M10 51q12 4 0 8M-49 42h-7m7 25h-7" />
			<circle cx="-42" cy="42" r="9" /><circle cx="-42" cy="67" r="9" />
		</g>
		<circle cx="515" cy="49" r="24" /><circle cx="515" cy="49" r="16" />
		<path d="M479 29v40m-5-40v13h10V29m66 0v40" />
		<rect x="173" y="246" width="254" height="83" rx="24" />
		<rect x="119" y="261" width="44" height="60" rx="15" />
		<rect x="437" y="261" width="44" height="60" rx="15" />
	</g>
	<g fill="currentColor" font-size="18" font-weight="600" text-anchor="middle">
		<text x={machine} y="93">Кофе</text>
		<text x="300" y="86" font-size="15">Холодильник</text>
		<text x="515" y="93">Завтрак</text>
		<text x="300" y="281">Стол</text>
	</g>
	<path
		d="M240 102h120a120 120 0 0 1-120 120Z"
		fill={conflict ? 'var(--study-danger)' : 'currentColor'}
		opacity={conflict ? 0.18 : 0.06}
	/>
	<g fill="none" stroke-width="4" stroke-linecap="round">
		<path
			d="M{machine - 42} 116V164H{machine + 30}V208Q{machine + 30} 227 262 228V245"
			stroke="var(--ds-link-700, currentColor)"
		/>
		<path
			d="M340 116V164H482V116"
			stroke="var(--ds-university-accent-deep, currentColor)"
			stroke-dasharray="7 9"
		/>
		<path
			d="M240 102h116"
			stroke-width="10"
			stroke={conflict ? 'var(--study-danger)' : 'currentColor'}
			transform="rotate({door} 240 102)"
		/>
	</g>
	{#each [coffeeX, breakfastX] as x, i}
		<g
			transform="translate({x} 164)"
			fill={i
				? 'var(--ds-university-accent-deep, currentColor)'
				: 'var(--ds-link-700, currentColor)'}
			stroke="var(--study-bg)"
			stroke-width="3"
		>
			<rect x="-32" y="-13" width="64" height="30" rx="15" />
			<circle r="19" />
		</g>
	{/each}
	{#if conflict}<circle
			cx="242"
			cy="164"
			r="39"
			stroke="var(--study-danger)"
			stroke-width="4"
			fill="none"
		/>{/if}
</svg>
