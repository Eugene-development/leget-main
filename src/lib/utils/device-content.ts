export const CONTENT_DEVICE = Symbol('content-device');

export const devices = { desktop: 'Компьютер', tablet: 'Планшет', phone: 'Телефон' } as const;
export type Device = keyof typeof devices;
export const deviceKeys = Object.keys(devices) as Device[];
export interface DevicePicker {
	readonly current: Device;
	select(target: Device): void;
}

type Data = Record<string, unknown>;

function record(value: unknown): value is Data {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

function equal(a: unknown, b: unknown) {
	return a === b || JSON.stringify(a) === JSON.stringify(b);
}

// The normal JSON stays readable by SEO, feeds and older clients. Device overrides
// are sparse. Never use them for identity, publication or analytics settings.
function allowed(key: string) {
	return (
		!key.startsWith('_') &&
		!['constructor', 'prototype', 'siteAppearance', 'mobileTitle'].includes(key)
	);
}

function visibility(key: string, before: unknown, after: unknown) {
	return (
		before === 'disabled' ||
		after === 'disabled' ||
		/^(hidden|disabled|visible|enabled|show|hide)([A-Z]|$)|(?:Visible|Enabled|Hidden|Disabled)$/.test(
			key
		)
	);
}

// Keep neighbouring cards, images and untranslated fields linked to the base.
// Prefix indices so Laravel's JSON round trip cannot turn a patch into a list.
function overlay(base: unknown, patch: unknown): unknown {
	if (!record(patch)) return patch;
	if (Array.isArray(base)) {
		return base.map((item, index) => {
			const key = '@' + index;
			return Object.hasOwn(patch, key) ? overlay(item, patch[key]) : item;
		});
	}
	const result = record(base) ? { ...base } : {};
	for (const [key, value] of Object.entries(patch)) {
		if (key !== '__proto__') result[key] = overlay(result[key], value);
	}
	return result;
}

function unset(value: unknown) {
	if (value == null) return true;
	if (typeof value !== 'string') return false;
	const text = value.startsWith('<!--leget-rich-text:')
		? value.replace(/<[^>]*>|&nbsp;/g, '')
		: value;
	return !text.trim();
}

function difference(base: unknown, value: unknown): unknown {
	if (equal(base, value) || unset(value)) return undefined;
	if (Array.isArray(base) && Array.isArray(value) && base.length === value.length) {
		const changes: Data = {};
		value.forEach((item, index) => {
			const patch = difference(base[index], item);
			if (patch !== undefined) changes['@' + index] = patch;
		});
		return Object.keys(changes).length ? changes : undefined;
	}
	if (record(value)) {
		const original = record(base) ? base : {};
		const changes: Data = {};
		for (const key of Object.keys(value)) {
			const patch = difference(original[key], value[key]);
			if (patch !== undefined) changes[key] = patch;
		}
		return Object.keys(changes).length ? changes : undefined;
	}
	return value ?? null;
}

const layoutText = new Set([
	'requestCopy',
	'siteName',
	'topLinks',
	'email',
	'phone',
	'address',
	'hours'
]);

function overrides(raw: unknown): Data {
	return record(raw)
		? Object.fromEntries(
				Object.entries(raw).filter(
					([key, value]) =>
						allowed(key) &&
						(visibility(key, undefined, value) || key.endsWith('Version') || !unset(value))
				)
			)
		: {};
}

export class DeviceContent {
	private base: Data;
	private tablet: Data;
	private phone: Data;

	constructor(source: Data, legacyTitle = false) {
		const { _phoneContent, _tabletContent, ...base } = source;
		this.base = base;
		this.tablet = overrides(_tabletContent);
		this.phone = overrides(_phoneContent);
		if (legacyTitle) {
			if (!unset(base.mobileTitle) && !Object.hasOwn(this.phone, 'title'))
				this.phone.title = base.mobileTitle;
			delete base.mobileTitle;
		}
	}

	get hasOverrides() {
		return Object.keys(this.phone).length > 0 || Object.keys(this.tablet).length > 0;
	}

	// Only text cascades. A tablet switch must never hide a phone field or block.
	private inherited(target: Device): Data {
		if (target !== 'phone') return this.base;
		const text = Object.fromEntries(
			Object.entries(this.tablet).filter(
				([key, value]) => !key.endsWith('Version') && !visibility(key, this.base[key], value)
			)
		);
		return overlay(this.base, text) as Data;
	}

	read(target: Device): Data {
		return structuredClone(
			target === 'desktop' ? this.base : (overlay(this.inherited(target), this[target]) as Data)
		);
	}

	async save<T>(target: Device, text: boolean, next: Data, write: (data: Data) => Promise<T>) {
		const base = { ...this.base };
		const variants = { tablet: { ...this.tablet }, phone: { ...this.phone } };
		const current = this.read(target);
		const inherited = this.inherited(target);
		const changed: string[] = [];
		for (const key of new Set([...Object.keys(current), ...Object.keys(next)])) {
			const before = current[key];
			const after = next[key];
			if (equal(before, after)) continue;
			const separate = visibility(key, before, after);
			if (
				target !== 'desktop' &&
				allowed(key) &&
				(text || separate || layoutText.has(key) || Object.hasOwn(variants[target], key))
			) {
				const patch = separate ? (after ?? null) : difference(inherited[key], after);
				if (patch === undefined || equal(inherited[key], after)) delete variants[target][key];
				else variants[target][key] = patch;
				changed.push(key);
			} else {
				if (target === 'desktop' && separate) {
					for (const variant of Object.values(variants)) {
						if (!Object.hasOwn(variant, key)) variant[key] = before ?? null;
						if (equal(after, variant[key])) delete variant[key];
					}
				}
				if (after === undefined) delete base[key];
				else base[key] = after;
			}
		}
		if (Object.keys(variants.tablet).length) base._tabletContent = variants.tablet;
		if (Object.keys(variants.phone).length) base._phoneContent = variants.phone;
		const payload: Data = JSON.parse(JSON.stringify(base));
		const result = await write(payload);
		for (const key of ['_componentId', '_promotionVersion']) {
			if (payload[key] !== undefined) next[key] = payload[key];
		}
		const { _phoneContent, _tabletContent, ...saved } = payload;
		this.base = saved;
		this.tablet = overrides(_tabletContent);
		this.phone = overrides(_phoneContent);
		if (changed.length) {
			const resolved = this.read(target);
			for (const key of changed) {
				if (Object.hasOwn(resolved, key)) next[key] = resolved[key];
				else delete next[key];
			}
		}
		return result;
	}
}

export interface DeviceEditor {
	target: Device;
	content(type: string, layout: boolean): DeviceContent | undefined;
	text: () => boolean;
}
