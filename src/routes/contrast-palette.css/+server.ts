import { gzipSync } from 'node:zlib';
import type { RequestHandler } from './$types';
import { resolveDesignSystem } from '$lib/design-systems/registry';
import baseFull from '$lib/design-systems/palettes/base.css?raw';
import basePromo2 from '$lib/design-systems/palettes/base-promo2.css?raw';
import appleFull from '$lib/design-systems/palettes/apple.css?raw';
import applePromo2 from '$lib/design-systems/palettes/apple-promo2.css?raw';
import graphiteFull from '$lib/design-systems/palettes/graphite.css?raw';
import graphitePromo2 from '$lib/design-systems/palettes/graphite-promo2.css?raw';
import irisFull from '$lib/design-systems/palettes/iris.css?raw';
import irisPromo2 from '$lib/design-systems/palettes/iris-promo2.css?raw';
import ochreFull from '$lib/design-systems/palettes/ochre.css?raw';
import ochrePromo2 from '$lib/design-systems/palettes/ochre-promo2.css?raw';

const RAW_PALETTES: Record<string, { full: string; promo2: string }> = {
	base: { full: baseFull, promo2: basePromo2 },
	apple: { full: appleFull, promo2: applePromo2 },
	graphite: { full: graphiteFull, promo2: graphitePromo2 },
	iris: { full: irisFull, promo2: irisPromo2 },
	ochre: { full: ochreFull, promo2: ochrePromo2 }
};

function minifyCss(css: string): string {
	return css
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/\s+/g, ' ')
		.replace(/\s*([{}:;,])\s*/g, '$1')
		.replace(/;}/g, '}')
		.trim();
}

const cache = new Map<string, { text: string; gzip: Uint8Array<ArrayBuffer> }>();

function entry(slug: string, scope: 'promo2' | 'full') {
	const key = `${slug}:${scope}`;
	let item = cache.get(key);
	if (!item) {
		const raw = (RAW_PALETTES[slug] ?? RAW_PALETTES.base)[scope];
		const text = minifyCss(raw);
		item = { text, gzip: new Uint8Array(gzipSync(text, { level: 6 })) };
		cache.set(key, item);
	}
	return item;
}

export const GET: RequestHandler = ({ url, request }) => {
	const slug = resolveDesignSystem(url.searchParams.get('ds'));
	const scope = url.searchParams.get('tpl') === '2' ? 'promo2' : 'full';
	const { text, gzip } = entry(slug, scope);
	const headers: Record<string, string> = {
		'Content-Type': 'text/css; charset=utf-8',
		'Cache-Control': 'public, max-age=31536000, immutable',
		Vary: 'Accept-Encoding'
	};

	if (/\bgzip\b/.test(request.headers.get('accept-encoding') ?? '')) {
		return new Response(gzip, { headers: { ...headers, 'Content-Encoding': 'gzip' } });
	}
	return new Response(text, { headers });
};
