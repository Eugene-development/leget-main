<script lang="ts">
	import { startLead, stopLead } from '$lib/growth/lead-id';
	import { favoriteProjectSavedAt } from '$lib/utils/favorites';
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
	import { env } from '$env/dynamic/public';
	import { documentVisitGate } from '$lib/antibot/visit-gate';
	import { documentEngagementBudget, checkEngagement } from '$lib/antibot/engagement';
	import { page } from '$app/state';
	import { observeScenarioButtons } from '$lib/yandex-direct/tracking';
	import { formGoalForReceipt } from '$lib/yandex-direct/form-goals';
	import { onFormAccepted } from '$lib/utils/form-submission';
	import { installSiteBehavior } from '$lib/yandex-direct/site-behavior';
	import { afterNavigate, beforeNavigate } from '$app/navigation';
	import {
		goalPauseKey,
		normalizeGoogleTagId,
		normalizeYandexCounterId
	} from '$lib/site-settings/analytics';

	import {
		isPrivateAnalyticsUrl,
		stopSiteAnalytics,
		type AnalyticsWindow
	} from '$lib/growth/analytics-lifecycle';

	let {
		data = null,
		enabled = true
	}: { data?: Record<string, unknown> | null; enabled?: boolean } = $props();
	type AnalyticsSite = {
		templateId?: number | null;
		header?: { data?: { disabledRubrics?: unknown } } | null;
	};
	const siteData = $derived(
		page.data as {
			pageData?: {
				site?: AnalyticsSite | null;
				page?: { licenseId?: string; requestedSlug?: string };
			};
			site?: AnalyticsSite | null;
			backendUnavailable?: boolean;
		}
	);
	// Public pages use renderPage; calculator/university expose site directly.
	const template = $derived(siteData.pageData?.site?.templateId ?? siteData.site?.templateId);
	const trackingEnabled = $derived(enabled && !isPrivateAnalyticsUrl(page.url));
	// Favorites stay private. Only local visit state and the outgoing project link
	// are read there, then the destination can report the visit goal.
	const catalogFavorites = $derived(
		enabled &&
			template === 1 &&
			page.url.pathname === '/favorites' &&
			!isPrivateAnalyticsUrl(new URL('/' + page.url.search, page.url))
	);
	const protectedAnalytics = () => env.PUBLIC_ANTIBOT_ENABLED !== 'false';
	let visitGate: ReturnType<typeof documentVisitGate> | undefined;
	let unsubscribeVisit: (() => void) | undefined;
	let pendingGoals = new AbortController();
	let behavior: ReturnType<typeof installSiteBehavior> | undefined;
	let navigationFrom: URL | undefined;
	onMount(() => {
		const [entry] = window.performance?.getEntriesByType('navigation') ?? [];
		if (
			(entry as PerformanceNavigationTiming | undefined)?.type === 'navigate' &&
			document.referrer
		) {
			navigationFrom = new URL(document.referrer);
		}
		visitGate = documentVisitGate(document);
		const takeBudget = documentEngagementBudget(document);
		syncTracking();

		function send(counter: number, method: string, goal: string) {
			(window as unknown as AnalyticsWindow).ym?.(counter, method, goal);
		}

		function guard(
			event: Event,
			goalTemplate: string,
			goal: string,
			deliver: () => void,
			signal = pendingGoals.signal,
			skip?: (reason: string) => void
		) {
			if (data?.[goalPauseKey(yandexId, goal)] === true) return skip?.('paused');
			if (!protectedAnalytics()) {
				deliver();
				return;
			}
			if (!visitGate?.activate(event)) return skip?.('visit');
			// Activate/init synchronously so the first interaction follows the page hit.
			syncTracking();
			if (!takeBudget(`${page.url.host}:${yandexId}`, goal)) return skip?.('budget');
			const context = `${page.url.host}:${yandexId}:${template}`;
			return checkEngagement(goalTemplate, goal, signal).then((allowed) => {
				if (signal.aborted || context !== `${page.url.host}:${yandexId}:${template}`)
					return skip?.('navigation');
				if (!trackingEnabled || data?.[goalPauseKey(yandexId, goal)] === true)
					return skip?.('disabled');
				if (!allowed) return skip?.('engagement');
				try {
					deliver();
				} catch {
					skip?.('error');
				}
			});
		}

		const goalTemplate = () =>
			template && [1, 2, 3].includes(template) ? `Promo-${template}` : 'Test';
		behavior = installSiteBehavior(
			document,
			() =>
				(trackingEnabled || catalogFavorites) && yandexId
					? {
							counterId: yandexId,
							template: goalTemplate(),
							url: page.url,
							from: navigationFrom,
							disabledRubrics: siteData.pageData?.site?.header?.data?.disabledRubrics,
							licenseId: siteData.pageData?.page?.licenseId,
							publicPage:
								page.status === 200 &&
								!siteData.backendUnavailable &&
								siteData.pageData?.page?.requestedSlug === page.url.pathname
						}
					: null,
			async (event, goalTemplate, goal, signal) => {
				if (!yandexId || !trackingEnabled || signal.aborted) return false;
				const landing = page.url.pathname;
				let sent = false;
				try {
					await guard(
						event,
						goalTemplate,
						goal,
						() => {
							if (signal.aborted || landing !== page.url.pathname) return;
							send(Number(yandexId), 'reachGoal', goal);
							sent = true;
						},
						signal
					);
				} catch {
					/* Analytics never blocks the UI. */
				}
				return sent;
			},
			favoriteProjectSavedAt
		);
		const remove = observeScenarioButtons(
			document,
			() => ({ counterId: yandexId, template: goalTemplate(), enabled: trackingEnabled }),
			(event, key) => behavior?.click(event, key)
		);
		const removeFormListener = onFormAccepted((formId, { event, goalEligible, claimDelivery }) => {
			if (!goalEligible) return;
			const report = claimDelivery?.();
			const counter = yandexId;
			const record = (outcome: string) => {
				report?.(outcome, counter);
			};
			if (!trackingEnabled) return record('disabled');
			if (!counter) return record('no_counter');
			if (event?.isTrusted !== true) return record('untrusted');
			const template = goalTemplate();
			const goal = formGoalForReceipt(template, formId);
			if (!goal) return record('unmapped');
			function deliver() {
				const tag = (window as unknown as AnalyticsWindow).ym;
				if (!tag) return record('no_tag');
				if (!report) {
					tag(Number(counter), 'reachGoal', goal);
					return;
				}
				let confirmed = false;
				const timeout = () => {
					window.clearTimeout(timer);
					window.removeEventListener('pagehide', timeout);
					if (!confirmed) record('unconfirmed');
				};
				const timer = window.setTimeout(timeout, 10000);
				window.addEventListener('pagehide', timeout, { once: true });
				try {
					tag(Number(counter), 'reachGoal', goal, {}, () => {
						if (confirmed) return;
						confirmed = true;
						window.clearTimeout(timer);
						window.removeEventListener('pagehide', timeout);
						record('sent');
					});
				} catch {
					window.clearTimeout(timer);
					window.removeEventListener('pagehide', timeout);
					if (!confirmed) record('error');
				}
			}
			try {
				void guard(event, template, goal, deliver, pendingGoals.signal, record)?.catch(() =>
					record('error')
				);
			} catch {
				record('error');
			}
		});
		return () => {
			removeFormListener();
			remove();
			behavior?.destroy();
			behavior = undefined;
			unsubscribeVisit?.();
			unsubscribeVisit = undefined;
		};
	});

	const yandexId = $derived(normalizeYandexCounterId(data?.yandexMetrica));
	const googleId = $derived(normalizeGoogleTagId(data?.googleAnalytics));
	let lastYandexHit = '';
	let lastGoogleHit = '';
	let configuredIds = '';

	function stop(resetVisit = true) {
		if (!browser) return;
		stopLead();
		behavior?.reset();
		pendingGoals.abort();
		pendingGoals = new AbortController();
		unsubscribeVisit?.();
		unsubscribeVisit = undefined;
		if (resetVisit) visitGate?.reset();
		if (resetVisit) stopSiteAnalytics(window as unknown as AnalyticsWindow);
		lastYandexHit = '';
		lastGoogleHit = '';
		configuredIds = '';
	}

	// Synchronous teardown runs before pushState and third-party history observers.
	beforeNavigate((navigation) => {
		const destination = navigation.to?.url;
		if (navigation.type === 'link' && destination && !navigation.willUnload)
			behavior?.catalogDeparture(navigation.event, destination);
		const privateDestination = Boolean(destination && isPrivateAnalyticsUrl(destination));
		const target = window as unknown as AnalyticsWindow;
		const hasLoadedTags =
			Object.keys(target.__legetYandexCounters ?? {}).length > 0 ||
			Object.keys(target.__legetGoogleTags ?? {}).length > 0;
		if (!destination || !enabled || privateDestination) stop();
		// A clean document also clears automatic history/referrer observers inside
		// downloaded third-party libraries, which have no complete unload API.
		if (destination && privateDestination && hasLoadedTags && !navigation.willUnload) {
			navigation.cancel();
			window.location.assign(destination.href);
		}
	});
	onDestroy(() => stop(false));

	function ensureScript(id: string, source: string) {
		if (document.getElementById(id)) return;
		const script = document.createElement('script');
		script.id = id;
		script.async = true;
		script.src = source;
		document.head.appendChild(script);
	}

	function installYandex(counterId: string, url: string, referrer: string) {
		const analyticsWindow = window as unknown as AnalyticsWindow;
		analyticsWindow.ym ??= Object.assign(
			(...args: unknown[]) => {
				analyticsWindow.ym!.a ??= [];
				analyticsWindow.ym!.a!.push(args);
			},
			{ l: Date.now() }
		);
		ensureScript('leget-yandex-metrica', 'https://mc.yandex.ru/metrika/tag.js');

		analyticsWindow.__legetYandexCounters ??= {};
		if (!analyticsWindow.__legetYandexCounters[counterId]) {
			analyticsWindow.ym(Number(counterId), 'init', {
				defer: true,
				clickmap: true,
				trackLinks: true,
				accurateTrackBounce: true,
				webvisor: true
			});
			analyticsWindow.__legetYandexCounters[counterId] = true;
		}
		analyticsWindow.ym(Number(counterId), 'hit', url, { referer: referrer });
	}

	function installGoogle(tagId: string) {
		const analyticsWindow = window as unknown as AnalyticsWindow;
		analyticsWindow[`ga-disable-${tagId}`] = false;
		analyticsWindow.dataLayer ??= [];
		// gtag.js recognizes Arguments as commands; plain arrays use another protocol.
		analyticsWindow.gtag ??= function () {
			analyticsWindow.dataLayer!.push(arguments);
		};
		ensureScript(
			`leget-google-tag-${tagId}`,
			`https://www.googletagmanager.com/gtag/js?id=${tagId}`
		);

		analyticsWindow.__legetGoogleTags ??= {};
		if (!analyticsWindow.__legetGoogleTags[tagId]) {
			analyticsWindow.gtag('js', new Date());
			analyticsWindow.__legetGoogleTags[tagId] = true;
		}
		analyticsWindow.gtag('config', tagId, { page_location: page.url.href });
	}

	function syncTracking() {
		if (!browser) return;
		if (!trackingEnabled) {
			stop();
			return;
		}
		const ids = `${yandexId ?? ''}:${googleId ?? ''}`;
		if (configuredIds && configuredIds !== ids) stop();
		configuredIds = ids;
		const yandexHit = `${yandexId}:${page.url.href}`;
		const googleHit = `${googleId}:${page.url.href}`;
		if (yandexId && visitGate) {
			const key = `${page.url.host}:${yandexId}`;
			if (visitGate.key && visitGate.key !== key) {
				stop();
				configuredIds = ids;
			}
			const landing = visitGate.remember(key, page.url.href, isSafeReferrer(document.referrer));
			lastYandexHit = visitGate.lastHit ? `${yandexId}:${visitGate.lastHit}` : '';
			if (protectedAnalytics() && !unsubscribeVisit)
				unsubscribeVisit = visitGate.subscribe(syncTracking);
			if ((!protectedAnalytics() || visitGate.ready) && yandexHit !== lastYandexHit) {
				if (!lastYandexHit) installYandex(yandexId, landing.url, landing.referrer);
				if (lastYandexHit || landing.url !== page.url.href)
					installYandex(yandexId, page.url.href, visitGate.lastHit || landing.url);
				startLead(yandexId, !lastYandexHit && !page.url.searchParams.has('yclid') ? landing.url : page.url.href);
				lastYandexHit = yandexHit;
				visitGate.sent(page.url.href);
			}
		}
		if (googleId && googleHit !== lastGoogleHit) {
			installGoogle(googleId);
			lastGoogleHit = googleHit;
		}
	}
	function isSafeReferrer(value: string) {
		try {
			return isPrivateAnalyticsUrl(new URL(value)) ? '' : value;
		} catch {
			return '';
		}
	}
	$effect(syncTracking);
	afterNavigate((navigation) => {
		const from = navigation?.from?.url;
		if (from && from.pathname !== navigation.to?.url.pathname) {
			navigationFrom = from;
			behavior?.reset();
			behavior?.pageView();
		}
		syncTracking();
		if (navigation?.type === 'link' && from && page.status === 200) {
			behavior?.catalogArrival(navigation.event, from);
			behavior?.galleryArrival(navigation.event, from);
		}
	});
</script>
