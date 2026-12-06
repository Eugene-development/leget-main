// Страж от «вспышки чужого блока» при клиентской навигации.
//
// PageRenderer переживает переход между страницами одного маршрута. Если его
// список блоков отстаёт от componentMap хотя бы на кадр или экземпляр блока
// переживает смену страницы, новый компонент рисуется с данными (картинкой,
// версией, слайдом) прежней страницы. Подробности — комментарии у
// `componentsMirror` и `blockKey` в PageRenderer.svelte.
import { readFileSync } from 'node:fs';

const file = new URL('../src/lib/components/PageRenderer.svelte', import.meta.url);
const source = readFileSync(file, 'utf8');
const errors = [];

if (!/const componentsMirror = \$derived\(new ComponentsMirror\(components \?\? \[\]\)\)/.test(source)) {
	errors.push('блоки страницы должны пересчитываться из `components` через $derived, а не в $effect');
}
if (/\$effect\([^]*?componentsMirror\.items\s*=\s*components/.test(source)) {
	errors.push('`componentsMirror.items = components` в $effect снова даёт кадр со старыми блоками');
}
for (const list of ['catalogHeroes', 'bodyComponents']) {
	const each = source.match(new RegExp(`\\{#each ${list} as element \\(([^)]*\\)?)\\)\\}`));
	if (!each) errors.push(`не найден {#each ${list}}`);
	else if (!each[1].startsWith('blockKey(')) {
		errors.push(`{#each ${list}} должен иметь ключ blockKey(element), а не «${each[1]}»`);
	}
}
if (!/function blockKey\(element: PageComponent\): string \{\s*return `\$\{slug/.test(source)) {
	errors.push('blockKey должен включать slug страницы');
}

if (errors.length) {
	console.error('check:page-blocks — PageRenderer:\n' + errors.map((e) => `  • ${e}`).join('\n'));
	process.exit(1);
}
console.log('check:page-blocks — ok');
