<script lang="ts">
	let { rows, title }: { rows: string[][]; title: string } = $props();
	const swatches: Record<string, string> = {
		'#235780': 'Синий',
		'#eadcc5': 'Бежевый',
		'#eeeeee': 'Серый 238',
		'#333333': 'Серый 51',
		'#909090': 'Серый 144',
		'#999999': 'Серый 153',
		'#555555': 'Серый 85',
		'#dddddd': 'Серый 221'
	};
</script>

<table aria-label={title}>
	<tbody>
		{#each rows as row, y (y)}
			<tr>
				{#each row as cell, x (x)}
					<td class:empty={cell === '·'}>
						{#if /^#[a-f0-9]{6}$/i.test(cell)}
							<span class="sample" style:background-color={cell}></span>
							<small>{swatches[cell] ?? cell}</small>
						{:else if cell === '·'}
							<span aria-hidden="true">·</span><span class="sr-only">Пустая клетка</span>
						{:else}
							{cell}
						{/if}
					</td>
				{/each}
			</tr>
		{/each}
	</tbody>
</table>

<style>
	table {
		width: 100%;
		table-layout: fixed;
		border-collapse: separate;
		border-spacing: 3px;
		margin-block: 1rem;
		font-size: clamp(0.8rem, 2vw, 1rem);
		line-height: 1.35;
		font-variant-numeric: tabular-nums;
	}
	td {
		background: var(--study-soft);
		border: 1px solid var(--study-line);
		border-radius: 6px;
		height: 3.25rem;
		text-align: center;
		padding: 0.35rem 0.12rem;
		overflow-wrap: anywhere;
		hyphens: auto;
		font-weight: 550;
	}
	.empty {
		background: transparent;
		border-style: dashed;
	}
	.sample {
		display: block;
		height: 3rem;
		margin: 0 0.2rem 0.25rem;
		border-radius: 4px;
	}
</style>
