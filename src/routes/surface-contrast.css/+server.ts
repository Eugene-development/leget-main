import { gzipSync } from 'node:zlib';
import type { RequestHandler } from './$types';
import fullCss from '$lib/styles/surface-contrast.css?raw';
import promo2Css from '$lib/styles/surface-contrast-promo2.css?raw';

function minifyCss(css: string): string {
	return css
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/\s+/g, ' ')
		.replace(/\s*([{}:;,])\s*/g, '$1')
		.replace(/;}/g, '}')
		.trim();
}

const cache = new Map<string, { text: string; gzip: Uint8Array<ArrayBuffer> }>();

function entry(scope: 'promo2' | 'full') {
	let item = cache.get(scope);
	if (!item) {
		const text = minifyCss(scope === 'promo2' ? promo2Css : fullCss);
		item = { text, gzip: new Uint8Array(gzipSync(text, { level: 6 })) };
		cache.set(scope, item);
	}
	return item;
}

export const GET: RequestHandler = ({ url, request }) => {
	const scope = url.searchParams.get('tpl') === '2' ? 'promo2' : 'full';
	const { text, gzip } = entry(scope);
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
