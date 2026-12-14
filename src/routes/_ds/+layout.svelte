<script>
	/**
	 * Каталог намеренно не наследует layout сайта: карточка должна содержать блок
	 * и ничего кроме блока. Ни хедера, ни футера, ни баннера.
	 *
	 * Пререндер `/_ds` статический (без Node-сервера), поэтому подключает полные
	 * контрастные палитры и адаптер напрямую в собственный чанк каталога.
	 */
	import '$lib/design-systems/palettes/all.css';
	import '$lib/styles/surface-contrast.css';

	let { children } = $props();
</script>

{@render children()}
