<script lang="ts">
	let { detail }: { detail?: string } = $props();
	const id = $props.id();
</script>

<svg aria-hidden="true" viewBox="0 0 900 290" class="block w-full" fill="none">
	<defs>
		<linearGradient id="{id}-wall" x2="1" y2=".3">
			<stop stop-color="var(--color-cat-1-100)" />
			<stop offset="1" stop-color="var(--color-ink-300)" />
		</linearGradient>
		<linearGradient id="{id}-metal">
			<stop stop-color="var(--color-ink-700)" />
			<stop offset=".45" stop-color="var(--color-ink-100)" />
			<stop offset="1" stop-color="var(--color-ink-600)" />
		</linearGradient>
		<pattern id="{id}-oak" width="12" height="100" patternUnits="userSpaceOnUse">
			<rect width="12" height="100" fill="var(--color-cat-1-700)" />
			<path
				d="M1 0v100M5 0q3 48 0 100"
				stroke="var(--color-ink-950)"
				opacity=".26"
				stroke-width="2"
			/>
			<path d="M10 0v100" stroke="var(--color-on-dark)" opacity=".16" />
		</pattern>
	</defs>
	<!-- Свет из окна, подвес и фартук -->
	<path fill="url(#{id}-wall)" d="M0 0h900v210H0z" />
	<path
		fill="var(--color-on-dark)"
		opacity=".42"
		d="M90 0h118L82 175H0v-50zM223 0h125L222 175H97z"
	/>
	<path stroke="var(--color-ink-900)" stroke-width="3" d="M160 0v36" />
	<path fill="var(--color-ink-900)" d="M106 78q5-42 46-45v-8h16v8q41 3 46 45z" />
	<ellipse cx="160" cy="78" rx="54" ry="5" fill="var(--color-cat-1-200)" />
	<path d="M645 0h255v81H645z" fill="url(#{id}-oak)" />
	<path d="M645 82h255" stroke="var(--color-ink-900)" stroke-width="4" />
	<path d="M645 86h255l-45 30H690z" fill="var(--color-ink-950)" opacity=".08" />
	<!-- Доски и ветви в вазе -->
	<rect x="686" y="106" width="64" height="74" rx="12" fill="var(--color-cat-1-600)" />
	<circle cx="753" cy="146" r="36" fill="var(--color-cat-1-400)" />
	<path
		d="M829 152q-4-38 28-63M831 151q-6-27-35-47"
		stroke="var(--color-cat-2-700)"
		stroke-width="2"
	/>
	<path
		fill="var(--color-cat-2-700)"
		d="M844 104q8-24 34-15-9 13-34 15M833 122q8-15 35-7-10 14-35 7M815 119q-25 3-32-22 24 2 32 22M827 134q-22 6-35-9 18-7 35 9"
	/>
	<path fill="var(--color-ink-700)" d="M817 136h24v10c23 22 4 38-12 38s-35-16-12-38z" />
	<!-- Мраморная плита и фасады -->
	<path fill="url(#{id}-oak)" d="M0 210h900v80H0z" />
	<path
		stroke="var(--color-ink-950)"
		opacity=".65"
		stroke-width="4"
		d="M207 220v70m240-70v70m240-70v70M0 259h207m480 0h213"
	/>
	<path fill="var(--color-ink-950)" opacity=".55" d="M0 215h900v13H0z" />
	<path fill="var(--color-ink-100)" d="M42 178h816l42 27H0z" />
	<path fill="var(--color-ink-300)" d="M0 205h900v13H0z" />
	<path
		stroke="var(--color-ink-500)"
		opacity=".45"
		d="M77 179l50 6 8 6 98 9 10 5v13m-108-27 56-3 47-9m334 0 53 7 28 11 76 8v13m-76-21 77-7 30-11m-30 11 52 4 41 11v13"
	/>
	<!-- Мойка и смеситель -->
	<path fill="var(--color-ink-500)" d="M357 183h186l14 17H343z" />
	<path fill="var(--color-ink-900)" d="M361 186h178l8 11H353z" />
	<path stroke="url(#{id}-metal)" stroke-width="10" d="M417 182v-54a33 33 0 0 1 66 0v12" />
	<path stroke="var(--color-ink-700)" stroke-width="3" d="M410 181h14m52-41h14" />
	<g stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
		{#if detail === 'calc'}
			<path
				d="M38 211h251M38 201v20m251-20v20m-228-10v-6m23 6v-6m23 6v-6m23 6v-6m23 6v-10m23 10v-6m23 6v-6m23 6v-6m23 6v-6m23 6v-6"
			/>
		{:else if detail === 'tools'}
			<path d="M357 183h186l14 17H343z" />
		{:else if detail === 'shield'}
			<path d="M603 211h257" />
			<path fill="var(--color-ink-900)" d="M732 147l29 10v19q0 20-29 34-29-14-29-34v-19z" />
			<path d="M720 176l9 9 16-18" />
		{:else if detail}
			<path d="M16 211h868" />
		{/if}
	</g>
</svg>
