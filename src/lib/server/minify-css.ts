/**
 * Lightweight CSS minifier for generated contrast stylesheets (flat rules without nested blocks).
 *
 * Preserves spaces before `:` in selectors so descendant combinators like
 * `:where(...) :is(...)` and `[data-catalog-rubric="..."] :is(...)` remain intact.
 */
export function minifyCss(css: string): string {
	return css
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/([^{}]+)\{([^{}]*)\}/g, (_match, selector: string, body: string) => {
			const cleanSelector = selector
				.replace(/\s+/g, ' ')
				.replace(/\s*,\s*/g, ',')
				.replace(/\(\s+/g, '(')
				.replace(/\s+\)/g, ')')
				.trim();
			const cleanBody = body
				.replace(/\s+/g, ' ')
				.replace(/\s*([:;])\s*/g, '$1')
				.replace(/;+$/g, '')
				.trim();
			return `${cleanSelector}{${cleanBody}}`;
		})
		.replace(/\}\s+/g, '}')
		.trim();
}
