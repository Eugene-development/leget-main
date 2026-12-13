<script lang="ts">
	let { sink }: { sink: boolean } = $props();
</script>

<svg
	class="eq-drawing"
	viewBox="0 0 360 245"
	fill="none"
	stroke="currentColor"
	stroke-width="1.25"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<g opacity=".28" stroke-width=".8">
		<circle cx="180" cy="122" r="112" />
		<path stroke-dasharray="4 5" d="M180 0v245M10 122h340M64 16v212M296 16v212" />
	</g>
	{#if sink}
		<path
			d="M34 146h292v5H34zM65 151l7 42q2 12 16 12h184q14 0 16-12l7-42M72 151l7 41q1 7 11 7h180q10 0 11-7l7-41M171 205v6h18v-6"
		/>
		<path
			d="M102 146V78a42 42 0 0 1 84 0v17h-11V78a31 31 0 0 0-62 0v68M99 146v-34h17v34M99 119h-7v-17h-4v24h11M175 89h11M174 95h13v4h-13z"
		/>
		<g class="eq-water" stroke-dasharray="10 5"><path d="M178 104v39m5-39v39" /></g>
		<path opacity=".5" d="M75 163h210M84 190l8-8m-4 10 12-12m-5 11 5-5" />
	{:else}
		<path
			d="M65 72l91-43 139 33v112l-91 46-139-37zM65 72l139 34 91-44M204 106v114M65 145l139 36M65 150l139 36M65 108l139 35"
		/>
		<g class="eq-drawer" fill="var(--eq-paper)">
			<path d="M32 89l67-32 139 34-67 33zM32 89v32l139 36 67-34V91l-67 33zM171 124v33" />
			<path
				d="M45 89l55-26 124 30-54 25zM86 99l55-26m-16 35 55-25m-74 6 39 10M77 108l50 13v4l-50-13z"
			/>
		</g>
		<path d="M112 171l48 12v4l-48-12zM76 186v7l126 34 81-41v-6" />
	{/if}
</svg>
