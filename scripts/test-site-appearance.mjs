import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import * as server from 'svelte/internal/server';
import ts from 'typescript';
import { error, fail, redirect } from '@sveltejs/kit';
import { loadServerModule } from './test-server-module.mjs';

const appearance = loadServerModule(
	new URL('../src/lib/site-settings/appearance.ts', import.meta.url),
	{}
);
const source = readFileSync(
	new URL('../src/lib/components/SiteAppearance.svelte', import.meta.url),
	'utf8'
);
const compiled = compile(source, { generate: 'server' }).js.code;
const output = ts.transpileModule(compiled, {
	compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const module = { exports: {} };
new Function('module', 'exports', 'require', output)(module, module.exports, (name) => {
	if (name === 'svelte/internal/server') return server;
	if (name === '$lib/site-settings/appearance') return appearance;
	if (name === '$app/environment') return { version: 'build-1' };
	throw new Error(`Unexpected dependency: ${name}`);
});
const Component = module.exports.default;
const endpoint = loadServerModule(
	new URL('../src/routes/site-appearance.css/+server.ts', import.meta.url),
	{ 'node:zlib': await import('node:zlib') }
);
const stylesheetHref = (head) => head.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1]?.replaceAll('&amp;', '&');
const served = async (href, headers = {}) => {
	const url = new URL(href, 'https://one.test');
	return endpoint.GET({ url, request: new Request(url, { headers }) });
};
const colors = {
	primaryColor: '#253545',
	accentColor: '#713f55',
	surfaceColor: '#e5edf4',
	textColor: '#202b38',
	fontPreset: 'modern',
	radiusPreset: 'sharp'
};

test('a site links one cached stylesheet instead of inlining ~1 MB into every page', async () => {
	const { head } = render(Component, { props: { value: colors, designSystem: 'graphite' } });
	assert.doesNotMatch(head, /<style/);
	const href = stylesheetHref(head);
	assert.ok(href, head);
	assert.match(href, /^\/site-appearance\.css\?/);
	assert.match(href, /s=e5edf4/);
	assert.match(href, /ds=graphite/);
	assert.match(href, /v=build-1/);

	const response = await served(href);
	assert.equal(response.status, 200);
	assert.match(response.headers.get('content-type'), /^text\/css/);
	assert.match(response.headers.get('cache-control'), /immutable/);
	const css = await response.text();
	assert.equal(css, appearance.siteAppearanceStylesheet(colors, 'graphite'));
	assert.match(css, /--ds-color-surface: #e5edf4 !important/);

	const compressed = await served(href, { 'accept-encoding': 'gzip, br' });
	assert.equal(compressed.headers.get('content-encoding'), 'gzip');
	const { gunzipSync } = await import('node:zlib');
	assert.equal(gunzipSync(Buffer.from(await compressed.arrayBuffer())).toString('utf8'), css);
});

test('the stylesheet address carries only normalized values', async () => {
	const attack = '</style><script>alert(1)</script>';
	const href = appearance.siteAppearanceStylesheetHref(
		{ ...colors, surfaceColor: attack, fontPreset: attack, extra: attack },
		'../../etc'
	);
	assert.doesNotMatch(href, /script|alert|extra|etc/);
	assert.match(href, /s=ffffff/);
	assert.match(href, /ds=base/);

	const css = await (await served('/site-appearance.css?s=%3C%2Fstyle%3E&f=x&ds=nope')).text();
	assert.doesNotMatch(css, /<\/style>|nope/);
	assert.equal(css, appearance.siteAppearanceStylesheet({}, 'base'));
});

test('a repeated appearance is computed once per process', () => {
	const first = appearance.siteAppearanceStylesheet(colors, 'base');
	const started = performance.now();
	const second = appearance.siteAppearanceStylesheet({ ...colors }, 'unknown-system');
	assert.equal(second, first, 'неизвестная система совпадает с Базовой');
	assert.ok(performance.now() - started < 20, 'повтор берётся из кэша, а не считается заново');
});

test('the inline preview mode still renders root overrides, before hydration', () => {
	const { head } = render(Component, { props: { value: colors, inline: true } });
	assert.doesNotMatch(head, /<link/);
	assert.match(head, /<style data-site-appearance(?:="")?>:root \{/);
	assert.match(head, /--ds-color-surface: #e5edf4 !important/);
	assert.match(head, /--color-surface: var\(--ds-color-surface\) !important/);
	assert.match(head, /--ds-font-heading: 'Inter'/);
	assert.match(head, /--ds-radius-xl: 6px !important/);
});

test('disabled or absent settings emit no overriding stylesheet', () => {
	for (const value of [undefined, null, false, '', []]) {
		assert.equal(appearance.siteAppearanceStylesheet(value), '');
		assert.equal(appearance.siteAppearanceStylesheetHref(value), '');
		assert.doesNotMatch(render(Component, { props: { value } }).head, /<style|<link/);
		assert.doesNotMatch(
			render(Component, { props: { value, inline: true } }).head,
			/<style|<link/
		);
	}
});

test('separate page/site renders never share the preceding appearance', () => {
	const first = render(Component, { props: { value: colors } }).head;
	const other = render(Component, {
		props: { value: { ...colors, surfaceColor: '#fff4e5' } }
	}).head;
	const disabled = render(Component, { props: { value: null } }).head;
	assert.match(first, /e5edf4/);
	assert.doesNotMatch(other, /e5edf4/);
	assert.match(other, /fff4e5/);
	assert.doesNotMatch(disabled, /e5edf4|fff4e5|<style|<link/);
});

test('the scoped preview rebinds color/font/radius aliases at its own element', () => {
	const style = appearance.siteAppearanceStyle(colors);
	assert.match(style, /--color-surface: var\(--ds-color-surface\)/);
	assert.match(style, /--color-text-primary: var\(--ds-color-text-primary\)/);
	assert.match(style, /--font-heading: var\(--ds-font-heading\)/);
	assert.match(style, /--radius-xl: var\(--ds-radius-xl\)/);
	assert.doesNotMatch(style, /!important/);
});

test('untrusted values cannot close the style tag or add CSS declarations', () => {
	const attack = '</style><script>alert(1)</script>';
	const { head } = render(Component, {
		props: {
			inline: true,
			value: {
				primaryColor: attack,
				accentColor: attack,
				surfaceColor: attack,
				textColor: attack,
				fontPreset: attack,
				radiusPreset: attack,
				extra: attack
			}
		}
	});
	assert.doesNotMatch(head, /<script>|alert\(1\)/);
	assert.match(head, /--ds-color-surface: #ffffff !important/);
	assert.equal((head.match(/<\/style>/g) ?? []).length, 1);
});

test('saving and disabling use the shared site header without changing another site', async () => {
	const license = {
		id: 'one',
		domain: 'one.test',
		templateId: 2,
		headerData: { phone: 'keep-me' }
	};
	const other = {
		id: 'two',
		domain: 'two.test',
		templateId: 2,
		headerData: { phone: 'other-site' }
	};
	const writes = [];
	const settings = loadServerModule(
		new URL('../src/routes/site-settings/+page.server.ts', import.meta.url),
		{
			'@sveltejs/kit': { error, fail, redirect },
			'$lib/server/admin-api': { adminAuthApi: async () => new Response(null, { status: 200 }) },
			'$lib/utils/graphql-client': {
				createGraphQLClient: () => ({
					request: async (query, variables) => {
						if (query.includes('mutation SaveSiteSettings')) {
							writes.push(variables);
							assert.equal(variables.id, license.id);
							license.headerData = {
								...license.headerData,
								...(variables.headerDataPatch ?? variables.headerData)
							};
							return { updateLicense: license };
						}
						if (query.includes('query SiteSettingsDesignSystems')) return { designSystems: [] };
						return { myLicenses: [license, other] };
					}
				})
			}
		}
	);
	const save = async (enabled, overrides = {}) => {
		const body = new FormData();
		body.set('designSystem', 'base');
		if (enabled) {
			body.set('appearanceEnabled', 'on');
			for (const [key, value] of Object.entries({ ...colors, ...overrides })) body.set(key, value);
		}
		return settings.actions.save({
			cookies: { get: () => 'valid-session' },
			url: new URL('https://one.test/site-settings'),
			request: new Request('https://one.test/site-settings', { method: 'POST', body })
		});
	};
	assert.equal((await save(true)).success, true);
	assert.deepEqual(license.headerData.siteAppearance, colors);
	assert.equal(license.headerData.phone, 'keep-me');
	assert.match(
		render(Component, { props: { value: license.headerData.siteAppearance } }).head,
		/s=e5edf4/
	);
	for (const surfaceColor of ['#101010', '#oops']) {
		const invalid = await save(true, { surfaceColor });
		assert.equal(invalid.status, 400);
		assert.equal(invalid.data.values.surfaceColor, surfaceColor);
		assert.equal(invalid.data.values.primaryColor, colors.primaryColor);
		assert.equal(invalid.data.values.appearanceEnabled, true);
		assert.ok(invalid.data.errors.surfaceColor);
		assert.equal(writes.length, 1);
		assert.deepEqual(license.headerData.siteAppearance, colors);
	}
	const invalidAccent = await save(true, { accentColor: '#oops' });
	assert.equal(invalidAccent.status, 400);
	assert.ok(invalidAccent.data.errors.accentColor);
	assert.equal(writes.length, 1);
	assert.equal((await save(true, { accentColor: '#ffffcc' })).success, true);
	assert.equal(license.headerData.siteAppearance.accentColor, '#ffffcc');
	assert.equal((await save(false)).success, true);
	assert.equal(license.headerData.siteAppearance, null);
	assert.doesNotMatch(
		render(Component, { props: { value: license.headerData.siteAppearance } }).head,
		/<style|<link/
	);
	assert.equal(license.headerData.phone, 'keep-me');
	assert.deepEqual(other.headerData, { phone: 'other-site' });
	assert.equal(writes.length, 3);
});

test('the dark half lifts the owner accent until small text reads on it', () => {
	// Акцент выбирается на светлой поверхности; на тёмной тот же литерал
	// пропадал из виду (зелёный #2b7354 давал 1,3:1 — артикул 1.32.3.2).
	const dark = { ...colors, accentColor: '#2b7354', textColor: '#2c2c2c' };
	const style = appearance.siteAppearanceStyle(dark);
	const read = (token) => style.match(new RegExp(`${token}: (#[0-9a-f]{6})`))?.[1];

	const lightAccent = read('--ds-light-accent');
	const darkAccent = read('--ds-dark-accent');
	const darkSurfaceAlt = '#2d2e2f'; // mix(textColor, surfaceColor, 92) — светлейшая тёмная.

	assert.equal(lightAccent, dark.accentColor, 'светлая половина берёт выбор владельца как есть');
	assert.notEqual(darkAccent, dark.accentColor);
	assert.ok(
		appearance.contrastRatio(darkAccent, darkSurfaceAlt) >= 4.5,
		`акцент тёмной половины ${darkAccent} — ${appearance
			.contrastRatio(darkAccent, darkSurfaceAlt)
			.toFixed(2)}:1, нужно 4,5:1`
	);
	assert.ok(appearance.contrastRatio(dark.accentColor, darkSurfaceAlt) < 4.5, 'проба осмысленна');
});

test('an accent that already reads on the dark half is left untouched', () => {
	const style = appearance.siteAppearanceStyle({
		...colors,
		accentColor: '#f87171',
		textColor: '#111111'
	});
	assert.match(style, /--ds-dark-accent: #f87171/);
	assert.match(style, /--ds-light-accent: #f87171/);
});

test('Promo-2 requests a compact template-scoped site-appearance stylesheet', async () => {
	const { head } = render(Component, {
		props: { value: colors, designSystem: 'base', templateId: 2 }
	});
	const href = stylesheetHref(head);
	assert.ok(href, head);
	assert.match(href, /[?&]tpl=2(?:&|$)/);

	const response = await served(href);
	assert.equal(response.status, 200);
	const css = await response.text();
	assert.equal(css, appearance.siteAppearanceStylesheet(colors, 'base', 'promo2'));
	assert.ok(
		css.length < 250_000,
		`Promo-2 site-appearance.css must stay compact for mobile WebKit (got ${css.length} bytes)`
	);
	assert.match(css, /--ds-contrast-surface-accent-fill: #[0-9a-f]{6} !important/);
	assert.match(css, /--ds-contrast-primary-copy: #[0-9a-f]{6} !important/);
	assert.doesNotMatch(css, /--ds-gradient-/);
	assert.doesNotMatch(css, /--ds-contrast-surface-cat-14-/);
});
