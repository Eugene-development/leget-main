import { recordFormVerification } from '../utils/form-submission';

const EVENTS = [
	'pointermove',
	'pointerdown',
	'keydown',
	'input',
	'paste',
	'change',
	'click'
] as const;
const CONTACT = 'input[type="tel"], input[type="email"]';
const TEXT_FIELD = 'input:not([type]), input[type="text"], textarea';

function createFieldSignals(contact: boolean) {
	let count = 0;
	let pasted = false;
	let autofilled = false;
	let touched = false;
	let lastKey = -Infinity;
	let gaps = 0;
	let shortest = Infinity;
	let longest = 0;

	return {
		record(event: Event) {
			switch (event.type) {
				case 'pointerdown':
					touched ||= ['touch', 'pen'].includes((event as PointerEvent).pointerType);
					break;
				case 'paste':
					pasted = true;
					break;
				case 'input': {
					count++;
					const type = (event as InputEvent).inputType;
					pasted ||= type === 'insertFromPaste';
					autofilled ||= !type || type === 'insertReplacementText';
					break;
				}
				case 'keydown': {
					const key = event as KeyboardEvent;
					if (key.key.length !== 1 || key.repeat || key.ctrlKey || key.metaKey || key.altKey) break;
					const gap = key.timeStamp - lastKey;
					lastKey = key.timeStamp;
					if (gap < 2000) {
						gaps++;
						shortest = Math.min(shortest, gap);
						longest = Math.max(longest, gap);
					}
					break;
				}
			}
		},
		qualifies() {
			return (
				count > 0 &&
				(pasted ||
					autofilled ||
					(touched && count >= (contact ? 4 : 2)) ||
					(gaps >= (contact ? 5 : 2) && shortest >= 30 && longest - shortest >= 12))
			);
		}
	};
}

function observeForm(form: HTMLFormElement, formId: string) {
	const opened = performance.now();
	const ticket = requestFormTicket(formId).catch(() => '');
	const trap = form.ownerDocument.createElement('input');
	trap.type = 'text';
	trap.name = 'company_fax';
	trap.hidden = true;
	trap.tabIndex = -1;
	trap.autocomplete = 'off';
	form.append(trap);

	const fields = new Map<Element, ReturnType<typeof createFieldSignals>>();
	let moved = false;
	let pointerType = '';
	let consentClick: Element | undefined;
	let consentTrusted = false;
	let activation: { button: Element; at: number; device: string; offCenter: boolean } | undefined;

	function record(event: Event) {
		const target = event.target;
		if (!(target instanceof Element) || target === trap) return;
		const checkbox = target.matches('input[type="checkbox"]');
		if (event.type === 'click') {
			if (checkbox) consentClick = event.isTrusted ? target : undefined;
			const button = target.closest<HTMLButtonElement | HTMLInputElement>(
				'button, input[type="submit"], input[type="image"]'
			);
			if (!button || (button.type !== 'submit' && button.type !== 'image')) return;
			activation = undefined;
			if (!event.isTrusted) return;
			const click = event as PointerEvent;
			const bounds = button.getBoundingClientRect();
			activation = {
				button,
				at: event.timeStamp,
				device: click.detail === 0 ? 'keyboard' : click.pointerType || pointerType || 'unknown',
				offCenter:
					Math.abs(click.clientX - (bounds.left + bounds.width / 2)) > 1 ||
					Math.abs(click.clientY - (bounds.top + bounds.height / 2)) > 1
			};
			return;
		}
		if (event.type === 'change' && checkbox) {
			consentTrusted =
				event.isTrusted && consentClick === target && (target as HTMLInputElement).checked;
			consentClick = undefined;
		}
		if (!event.isTrusted) return;
		if (event.type === 'pointermove' && (event as PointerEvent).pointerType === 'mouse')
			moved = true;
		if (event.type === 'pointerdown') pointerType = (event as PointerEvent).pointerType;
		if (target.matches(CONTACT + ', ' + TEXT_FIELD)) {
			let field = fields.get(target);
			if (!field) fields.set(target, (field = createFieldSignals(target.matches(CONTACT))));
			field.record(event);
		}
	}

	function submit(event: SubmitEvent) {
		const click = activation;
		activation = undefined;
		const activated =
			click &&
			event.submitter === click.button &&
			event.timeStamp >= click.at &&
			event.timeStamp - click.at <= 100;
		const evidence = (selector: string) =>
			Array.from(fields).some(
				([field, signals]) => form.contains(field) && field.matches(selector) && signals.qualifies()
			);
		recordFormVerification(event, {
			formId,
			ticket,
			caught: Boolean(trap.value),
			signals: JSON.stringify({
				v: 2,
				ms: Math.round(performance.now() - opened),
				trusted_submit: event.isTrusted,
				submit_device: activated ? click.device : 'unknown',
				phone: evidence('input[type="tel"]'),
				email: evidence('input[type="email"]'),
				application: evidence(TEXT_FIELD),
				consent_trusted: consentTrusted,
				mouse_moved: moved,
				off_center: Boolean(activated && click.offCenter)
			})
		});
	}

	for (const type of EVENTS) form.addEventListener(type, record, { capture: true, passive: true });
	form.addEventListener('submit', submit, true);
	return () => {
		for (const type of EVENTS) form.removeEventListener(type, record, true);
		form.removeEventListener('submit', submit, true);
		trap.remove();
	};
}

export function verifyForm(form: HTMLFormElement, formId: string | null) {
	let dispose: (() => void) | undefined;
	const dialog = form.closest('dialog');
	function sync() {
		if (formId && (!dialog || dialog.open)) {
			dispose ??= observeForm(form, formId);
		} else {
			dispose?.();
			dispose = undefined;
		}
	}
	const observer = dialog ? new MutationObserver(sync) : undefined;
	if (observer && dialog) observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
	sync();
	return {
		update(next: string | null) {
			if (next === formId) return;
			dispose?.();
			dispose = undefined;
			formId = next;
			sync();
		},
		destroy() {
			observer?.disconnect();
			dispose?.();
		}
	};
}

async function requestFormTicket(formId: string): Promise<string> {
	const response = await fetch('/antibot/form-ticket?form=' + encodeURIComponent(formId), {
		method: 'POST',
		headers: { Accept: 'application/json' },
		signal: AbortSignal.timeout(3000)
	});
	if (!response.ok) return '';
	const body = await response.json();
	return typeof body?.ticket === 'string' && body.ticket.length <= 512 ? body.ticket : '';
}
