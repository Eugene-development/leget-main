/**
 * Опись пар «акцентная заливка + текст по ней» в Promo-1.
 *
 * Не сторож, а отчёт: `npm run audit:accent-fills`. В `lint` не входит —
 * каждая строка здесь требует решения о роли, а не замены по шаблону.
 *
 * Чего ищем. `--ds-on-accent` отмерен к `--ds-accent-surface`; под ним же
 * ходят `--ds-accent-panel` и `--ds-on-accent-muted`. Утилита `text-on-accent`,
 * положенная на сырую ступень шкалы (`bg-link-600`, `from-cat-2-500`), пары
 * не имеет: её никто не мерил, и рескин делает хуже, а не лучше. Разбор —
 * base.css, «Пара к on-accent», и Promo-1/theme.css у `.p1-accent`.
 *
 * Как считаем. Заливка берётся из того же class-выражения, что и текст.
 * Градиент меряется по худшей из своих остановок. Полупрозрачные заливки
 * (`bg-on-accent/10`) пропускаются: это плёнка поверх уже акцентной плашки,
 * её контраст задаёт то, что под ней. Варианты состояний (`hover:`, `focus:`)
 * считаются отдельно от покоя.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadServerModule } from './test-server-module.mjs';

const SRC = new URL('../src/', import.meta.url).pathname;
const { resolveColor, contrast } = loadServerModule(
	new URL('../src/lib/design-systems/contrast.ts', import.meta.url),
	{}
);

const SYSTEMS = ['base', 'apple', 'graphite', 'iris', 'ochre'];
/** Роли, к которым `on-accent` отмерен: пара сходится по построению. */
const PAIRED = /^accent-(surface|panel)(-deep)?$/;
const SMALL_TEXT = 4.5;

const theme = {};
for (const m of readFileSync(join(SRC, 'routes/layout.css'), 'utf8').matchAll(
	/(--color-[\w-]+):\s*([^;]+);/g
)) {
	theme[m[1]] = m[2].trim();
}

const tokensOf = {};
for (const slug of SYSTEMS) {
	const css = readFileSync(join(SRC, `lib/design-systems/${slug}.css`), 'utf8').replace(
		/\/\*[\s\S]*?\*\//g,
		''
	);
	const tokens = { ...theme };
	for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (!block[1].includes(':root')) continue;
		for (const t of block[2].matchAll(/(--ds-[\w-]+):\s*([^;]+);/g)) tokens[t[1]] = t[2].trim();
	}
	tokensOf[slug] = tokens;
}

function files(dir) {
	return readdirSync(dir).flatMap((entry) => {
		const path = join(dir, entry);
		return statSync(path).isDirectory() ? files(path) : /\.svelte$/.test(entry) ? [path] : [];
	});
}

/** `hover:from-cat-2-400` → { state: 'hover', kind: 'from', token: 'cat-2-400' } */
function fill(utility) {
	const m = utility.match(/^(?:([a-z-]+):)?(bg|from|via|to)-([a-z0-9-]+)$/);
	if (!m || /\/\d+$/.test(utility)) return null;
	if (/^(?:gradient|linear|radial|conic)-to-/.test(m[3])) return null;
	return { state: m[1] ?? 'покой', kind: m[2], token: m[3] };
}

const findings = [];
for (const path of files(join(SRC, 'lib/components/templates/Promo-1'))) {
	const source = readFileSync(path, 'utf8');
	for (let i = 0; (i = source.indexOf('text-on-accent', i)) !== -1; i += 14) {
		let start = i;
		let end = i;
		while (start > 0 && !'"\'`'.includes(source[start - 1])) start--;
		while (end < source.length && !'"\'`'.includes(source[end])) end++;
		const line = source.slice(0, i).split('\n').length;
		const fills = source.slice(start, end).split(/\s+/).map(fill).filter(Boolean);
		const place = `${relative(SRC, path)}:${line}`;

		if (!fills.length) {
			findings.push({ place, state: '—', token: '—', ratio: null });
			continue;
		}
		// Остановки одного градиента в одном состоянии — одна заливка: худшая из них.
		const groups = new Map();
		for (const f of fills) {
			const key = `${f.state}|${f.kind === 'bg' ? f.token : 'градиент'}`;
			(groups.get(key) ?? groups.set(key, []).get(key)).push(f);
		}
		for (const [key, group] of groups) {
			const [state] = key.split('|');
			let worst = Infinity;
			let worstAt = '';
			let paired = true;
			for (const slug of SYSTEMS) {
				for (const f of group) {
					if (!PAIRED.test(f.token)) paired = false;
					let ratio;
					try {
						ratio = contrast(
							resolveColor('var(--ds-on-accent)', tokensOf[slug]),
							resolveColor(`var(--color-${f.token})`, tokensOf[slug])
						);
					} catch {
						continue;
					}
					if (ratio < worst) {
						worst = ratio;
						worstAt = `${slug}/${f.token}`;
					}
				}
			}
			if (worst === Infinity) continue;
			findings.push({ place, state, token: worstAt, ratio: +worst.toFixed(2), paired });
		}
	}
}

const unpaired = findings.filter((f) => f.ratio !== null && !f.paired);
const failing = unpaired.filter((f) => f.ratio < SMALL_TEXT).sort((a, b) => a.ratio - b.ratio);
const unknown = findings.filter((f) => f.ratio === null);

console.log(
	`Пар «заливка + text-on-accent» в Promo-1: ${findings.length - unknown.length}, ` +
		`из них на ролях с парой: ${findings.length - unknown.length - unpaired.length}`
);
console.log(`Ниже ${SMALL_TEXT}:1 хотя бы в одной системе: ${failing.length}\n`);
for (const f of failing) {
	console.log(
		`${String(f.ratio).padStart(5)}:1  ${f.state.padEnd(7)} ${f.token.padEnd(22)} ${f.place}`
	);
}
if (unknown.length) {
	console.log(`\nЗаливка не в том же class-выражении, нужен глаз: ${unknown.length}`);
	for (const f of unknown) console.log(`  ${f.place}`);
}
