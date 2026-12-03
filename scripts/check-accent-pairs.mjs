/**
 * Сторож пар акцента.
 *
 * `--p1-accent` — акцент в роли ЧЕРНИЛ: он меняется вместе с темой блока.
 * `--ds-accent-surface` / `--ds-on-accent` — пара «чем заливать / чем писать
 * по заливке», от темы не зависящая. Половинки разных пар сходятся случайно:
 * у сайта с зелёным акцентом белый `on-accent` на поднятой тёмной половине
 * `--p1-accent` падал с 5,70:1 до 2,97:1 (разбор — Promo-1/theme.css,
 * комментарий у `.p1-accent`, и base.css, «Пара к on-accent»).
 *
 * Ищем правило, где заливка набрана чернилами, а текст по ней — `on-accent`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname;
const INK_FILL = /(?:background|background-color)\s*:\s*var\(--p1-accent\)/;
const ON_ACCENT = /color\s*:\s*var\(--ds-on-accent(?:-muted)?\)/;

function files(dir) {
	return readdirSync(dir).flatMap((entry) => {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) return entry === 'node_modules' ? [] : files(path);
		return /\.(css|svelte)$/.test(entry) ? [path] : [];
	});
}

const found = [];
for (const path of files(ROOT)) {
	const source = readFileSync(path, 'utf8');
	// Правило — от `{` до `}`: пара обязана встретиться в одном блоке объявлений.
	for (const rule of source.split('}')) {
		if (!INK_FILL.test(rule) || !ON_ACCENT.test(rule)) continue;
		const line = source.slice(0, source.indexOf(rule) + rule.length).split('\n').length;
		found.push(`${relative(ROOT, path)}:${line}`);
	}
}

if (found.length) {
	console.error(`Текст on-accent по заливке чернилами: ${found.length}\n`);
	for (const place of found) console.error(`  ms/leget-main/src/${place}`);
	console.error(
		'\nЗаливка акцентом — `--ds-accent-surface`, текст по ней — `--ds-on-accent`.\n' +
			'`--p1-accent` красит текст и иконку НА поверхности, а не служит ей фоном.\n' +
			'Подробно: Promo-1/theme.css, комментарий у `.p1-accent`.'
	);
	process.exit(1);
}

console.log('Пары акцента: заливка и текст по ней набраны одной ролью.');
