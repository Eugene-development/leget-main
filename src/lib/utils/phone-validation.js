// Only remove display separators. Unexpected input must survive until validation.
/** @param {string} value */
export function compactPhone(value) {
	return value.trim().replace(/[ \u00a0\u202f().-]/g, '');
}

/** @param {string} value */
export function isContactPhone(value) {
	return /^\+?[0-9]{7,15}$/.test(compactPhone(value));
}
