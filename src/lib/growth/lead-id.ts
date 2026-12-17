type Visit = {
	ticket?: string;
	code?: string;
	style?: string;
	expires_at?: string;
	offer_end?: string;
	offer?: string;
};
type LeadWindow = Window & {
	__leadTicket?: string;
	ym?: (counter: number, method: string, callback: (id: string) => void) => void;
};
export const formatCode = (code: string) => code.slice(0, 3) + ' ' + code.slice(3);
export function landingFields(url: URL) {
	const fields: Record<string, string> = { entry: url.pathname };
	const click = url.searchParams.get('yclid');
	if (click && /^\d{1,128}$/.test(click)) fields.yclid = click;
	for (const key of [
		'utm_source',
		'utm_medium',
		'utm_campaign',
		'utm_content',
		'utm_term',
		'campaign_id',
		'group_id',
		'ad_id'
	]) {
		const value = url.searchParams.get(key);
		if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) fields['campaign[' + key + ']'] = value;
	}
	return fields;
}
async function post(fields: Record<string, string>, signal: AbortSignal): Promise<Visit> {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	const response = await fetch('/forms/lead-visit', {
		method: 'POST',
		body,
		signal,
		cache: 'no-store'
	});
	return response.ok ? response.json() : {};
}
let observer: MutationObserver | undefined;
let controller: AbortController | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;
let current = '';
export function stopLead() {
	clearTimeout(expiry);
	controller?.abort();
	current = '';
	observer?.disconnect();
	delete (window as LeadWindow).__leadTicket;
	document.querySelectorAll('[data-lead-code]').forEach((node) => node.remove());
}
function display(code: string, offer?: string, style?: string) {
	const draw = () => {
		// Supplier and showroom numbers may appear alongside the site's single phone.
		const digits = (link: Element | null) => link?.getAttribute('href')?.replace(/\D/g, '');
		const number = digits(
			document.querySelector('header a.mobile-phone[href^="tel:"]') ??
				document.querySelector('header a[href^="tel:"],footer a[href^="tel:"]')
		);
		document.querySelectorAll('a[href^="tel:"]').forEach((phone) => {
			if (!phone.closest('[data-lead-phone]') && (!number || digits(phone) !== number)) return;
			// The compact navigation has room for icons only. Keep its menu reachable.
			const compact = phone.matches('.mobile-phone') ? phone.closest('header') : null;
			if (
				compact?.querySelector(':scope > [data-lead-code="mobile"]') ||
				phone.nextElementSibling?.hasAttribute('data-lead-code') ||
				(!phone.closest('header,footer,nav,[data-lead-phone]') &&
					phone.closest('main,article,form'))
			)
				return;
			const label = document.createElement('span');
			label.dataset.leadCode = compact ? 'mobile' : 'inline';
			if (!compact)
				label.style.cssText =
					'display:inline-flex;flex-wrap:wrap;gap:.3em;align-items:center;font-size:.8rem;line-height:1.35;max-width:100%;margin-inline:.5em';
			label.textContent = offer
				? 'Ваш код специальных предложений. Назовите его менеджеру, чтобы проверить доступные условия'
				: 'Код посетителя';
			const strong = document.createElement('strong');
			strong.textContent = formatCode(code);
			strong.style.whiteSpace = 'nowrap';
			if (style === 'badge') {
				strong.style.border = '1px solid currentColor';
				strong.style.padding = '.15em .5em';
				strong.style.borderRadius = '.4em';
			}
			label.append(strong);
			if (offer) {
				const details = document.createElement('small');
				details.textContent = offer;
				label.append(details);
			}
			if (compact) compact.prepend(label);
			else phone.after(label);
		});
	};
	draw();
	observer = new MutationObserver(draw);
	observer.observe(document.body, { childList: true, subtree: true });
}
export function startLead(counter: string, href: string) {
	const fields = landingFields(new URL(href));
	const key = counter + ':' + (fields.yclid || '');
	if (current === key || (!fields.yclid && current.startsWith(counter + ':'))) return;
	stopLead();
	current = key;
	controller = new AbortController();
	const signal = controller.signal;
	const load = async () => {
		if (signal.aborted) return;
		const storage = 'leget:visitor:' + counter;
		let visitor = localStorage.getItem(storage);
		if (!visitor) visitor = crypto.randomUUID();
		const { ticket, code, offer, style, expires_at, offer_end } = await post(
			{ ...fields, counter, visitor },
			signal
		);
		if (!ticket || signal.aborted) return;
		localStorage.setItem(storage, visitor);
		const target = window as LeadWindow;
		target.__leadTicket = ticket;
		if (code && /^\d{6}$/.test(code)) display(code, offer, style);
		const until = offer_end || expires_at;
		if (until) {
			const delay = Date.parse(until) - Date.now();
			if (delay > 0)
				expiry = setTimeout(
					() => {
						if (!signal.aborted) {
							stopLead();
							startLead(counter, window.location.href);
						}
					},
					Math.min(delay + 1000, 2147483647)
				);
		}
		target.ym?.(Number(counter), 'getClientID', (client) => {
			if (!signal.aborted && /^\d{1,128}$/.test(client))
				void post({ ticket, client: String(client) }, signal).catch(() => {});
		});
	};
	void (navigator.locks ? navigator.locks.request('leget-lead', load) : load()).catch(() => {
		if (!signal.aborted) current = '';
	});
}
