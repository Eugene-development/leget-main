<script lang="ts">
	import type { HeroType } from './serviceHeroes';
	let { componentType }: { componentType: HeroType } = $props();
</script>

<svg
	class="art pointer-events-none absolute inset-0 -z-10 h-full w-full text-accent-surface"
	aria-hidden="true"
	viewBox="0 0 1440 800"
	preserveAspectRatio="none"
	fill="none"
	stroke="currentColor"
>
	{#if componentType === 'ConsultationHero'}
		{#each Array(24) as _, i}
			<path
				d="M-50 {165 - i * 9} C180 {-155 + i * 5} 445 {295 - i * 10} 660 {22 +
					i * 8} S1120 60 1500 {190 - i * 6}"
			/>
			<path
				d="M-60 {705 + i * 6} C230 {990 - i * 10} 475 {595 + i * 13} 820 {795 -
					i * 6} S1280 920 1500 {460 + i * 10}"
			/>
		{/each}
	{:else if componentType === 'DesignProjectHero'}
		<!-- Арки, уходящие в перспективу. -->
		{#each Array(19) as _, i}
			<path
				d="M{245 + i * 19} -80 V-42 A{260 - i * 8} {222 - i * 7} 0 0 0 {765 + i * 3} -42 V-80"
			/>
			<path d="M{-240 + i * 18} 830 V810 a{240 - i * 7} {161 - i * 5} 0 0 1 {480 - i * 14} 0 v30" />
			<path d="M{1330 + i * 6} 900 V{570 + i * 6} q0 -200 210 -200" />
		{/each}
	{:else if componentType === 'MeasurementHero'}
		<!-- Дуги шкалы с длинными делениями через каждые пять штрихов. -->
		{#snippet scale()}
			<circle r="236" /><circle r="206" /><circle r="160" stroke-dasharray="3 7" />
			<path d="M-284 0H284M0 -284V284M-200 200L200 -200" />
			{#each Array(61) as _, i}
				<path
					transform="rotate({i * 3})"
					d="M236 0h{i % 5 === 0 ? 36 : 14}"
					stroke-width={i % 5 === 0 ? 2 : 1}
				/>
			{/each}
		{/snippet}
		<g transform="translate(535 -91)">{@render scale()}</g>
		<g transform="translate(155 872) rotate(180) scale(.8)">{@render scale()}</g>
		<path d="M0 65H1440M76 0V142M0 747H1440M1410 0V800" stroke-dasharray="5 6" />
		<path d="M60 65h32M76 49v32M1394 747h32M1410 731v32" stroke-width="2" />
	{:else if componentType === 'FurnitureProjectHero'}
		<!-- Рисунок волокон вокруг двух древесных колец. -->
		{#each Array(22) as _, i}
			<path
				transform="translate(408 21) rotate(-13) scale({0.23 + i * 0.077})"
				d="M-286 0 C-185 -30 -163 -18 -91 -52 S38 -84 132 -41 S232 -24 320 0 C213 12 175 18 98 50 S-16 84 -104 46 S-198 39 -286 0Z"
			/>
			<path
				transform="translate(246 800) rotate(10) scale({0.18 + i * 0.068})"
				d="M-390 0 Q-178 -23 -111 -54 T69 -49 T376 0 Q154 15 89 42 T-76 49 T-390 0Z"
			/>
			<path d="M{1330 + i * 10} 0q130 240 28 486t40 370" />
		{/each}
	{:else if componentType === 'AssemblyHero'}
		<!-- Стыкующиеся плоскости в изометрии. -->
		{#each Array(15) as _, i}
			<path transform="translate(0 {i * 7})" d="M-64 8 154 -101 360 2 520 -78 784 54 M360 2v-92" />
			<path
				transform="translate(0 {-i * 7})"
				d="M-50 790 165 896 406 776 574 860 845 725 M406 776v90"
			/>
			<path transform="translate({i * 7} 0)" d="M1300 0V148L1358 177V436L1310 460V800" />
		{/each}
	{/if}
</svg>

<style>
	.art :is(path, circle) {
		vector-effect: non-scaling-stroke;
	}
	.art {
		opacity: 0.42;
		mask-image: linear-gradient(
			to bottom,
			currentColor 0%,
			color-mix(in srgb, currentColor 75%, transparent) 16%,
			transparent 36% 63%,
			color-mix(in srgb, currentColor 38%, transparent) 82%,
			currentColor
		);
		stroke-width: 0.85;
		background:
			radial-gradient(
				ellipse 42% 42% at 42% 0%,
				color-mix(in srgb, currentColor 52%, transparent),
				transparent
			),
			radial-gradient(
				ellipse 46% 38% at 11% 108%,
				color-mix(in srgb, currentColor 64%, transparent),
				transparent
			),
			radial-gradient(
				ellipse 32% 75% at 100% 80%,
				color-mix(in srgb, currentColor 42%, transparent),
				transparent
			);
	}
	@container (max-width: 59rem) {
		.art {
			width: 190%;
			left: -24%;
			opacity: 0.3;
			@media (min-height: 761px), (min-width: 641px) {
				top: 27%;
				height: 73%;
				left: 0;
				mask-image: linear-gradient(
					to bottom,
					transparent,
					currentColor 10%,
					transparent 32% 68%,
					currentColor
				);
			}
		}
	}
</style>
