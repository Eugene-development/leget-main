<script lang="ts">
	import { reveal } from '$lib/components/templates/Promo-2/reveal';
	import ContentText from '$lib/components/templates/Promo-2/ContentText.svelte';
	import { openPromo2Form } from '$lib/components/templates/Promo-2/forms/request';
	// Артикул: 2.11.2.1 — см. docs/architecture/component-articles-map.md
	import { onMount } from 'svelte';
	import { showroomAddresses } from './showroom-addresses';
	import { showroomCoordinates } from './showroom-coordinates';
	import { saveComponentData, type EditContext } from '$lib/utils/page-edit';

	let {
		data = $bindable(),
		editContext = null,
		isEditable = false
	}: {
		data: Record<string, unknown>;
		editContext?: EditContext | null;
		isEditable?: boolean;
	} = $props();

	let visible = $state(false);
	let sectionEl: HTMLElement;
	let mapContainer: HTMLElement;
	let mapInstance: any = $state(null);
	let searchQuery = $state('');
	let selectedPlace: any = $state(null);
	let selectedCity = $state('Россия/Москва и МО');

	$effect(() => {
		selectedCity;
		searchQuery;
		showrooms;
		selectedPlace = null;
	});

	type Place = { address: string; coords: [number, number] };
	const defaultShowrooms = Object.entries(showroomAddresses).flatMap(([country, cities]) =>
		Object.entries(cities).map(([city, addresses]) => ({
			country,
			city,
			key: `${country}/${city}`,
			places: addresses.map((address): Place => ({ address, coords: showroomCoordinates[address] }))
		}))
	);

	const showrooms = $derived(
		Array.isArray(data?.showrooms) ? (data.showrooms as typeof defaultShowrooms) : defaultShowrooms
	);

	const filteredShowrooms = $derived(
		showrooms
			.filter((group) => group.key === selectedCity)
			.map((group) => ({
				...group,
				places: group.places.filter((place) =>
					place.address.toLowerCase().includes(searchQuery.toLowerCase())
				)
			}))
			.filter((group) => group.places.length > 0)
	);

	const totalPlaces = $derived(filteredShowrooms.reduce((acc, c) => acc + c.places.length, 0));

	$effect(() => {
		if (
			!mapInstance ||
			typeof window === 'undefined' ||
			typeof (window as any).ymaps === 'undefined'
		)
			return;

		const ymaps = (window as any).ymaps;
		mapInstance.geoObjects.removeAll();

		const placesToShow = selectedPlace
			? [selectedPlace]
			: filteredShowrooms.flatMap((c) => c.places);

		placesToShow.forEach((place: any) => {
			if (place.coords && place.coords.length === 2) {
				const placemark = new ymaps.Placemark(
					place.coords,
					{
						balloonContentHeader: 'Салон',
						balloonContentBody: place.address
					},
					{
						preset: 'islands#brownIcon',
						hideIconOnBalloonOpen: false,
						balloonOffset: [0, -30],
						balloonAutoPan: false
					}
				);
				mapInstance.geoObjects.add(placemark);
				if (selectedPlace) placemark.balloon.open();
			}
		});

		if (selectedPlace) {
			mapInstance.setCenter(selectedPlace.coords, 16, { duration: 400 });
		} else {
			const bounds = mapInstance.geoObjects.getBounds();
			if (bounds) {
				mapInstance
					.setBounds(bounds, { checkZoomRange: true, zoomMargin: 50, duration: 400 })
					.then(() => {
						if (mapInstance.getZoom() > 15) mapInstance.setZoom(15);
					});
			} else {
				mapInstance.setCenter([54.5, 31.0], 5);
			}
		}
	});

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) visible = true;
				});
			},
			{ threshold: 0.1 }
		);
		if (sectionEl) observer.observe(sectionEl);

		function initMap() {
			if (!mapContainer || typeof (window as any).ymaps === 'undefined') return;
			const ymaps = (window as any).ymaps;
			mapInstance = new ymaps.Map(mapContainer, {
				center: [54.5, 31.0],
				zoom: 5,
				controls: ['zoomControl', 'fullscreenControl']
			});
		}

		if (typeof window !== 'undefined') {
			if ((window as any).ymaps) {
				(window as any).ymaps.ready(initMap);
			} else {
				let script = document.querySelector(
					'script[src*="api-maps.yandex.ru"]'
				) as HTMLScriptElement | null;
				if (!script) {
					script = document.createElement('script');
					script.src = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU';
					document.head.appendChild(script);
				}
				script.addEventListener('load', () => {
					(window as any).ymaps.ready(initMap);
				});
			}
		}

		return () => {
			observer.disconnect();
			if (mapInstance) mapInstance.destroy();
		};
	});
</script>

<section
	bind:this={sectionEl}
	class="relative -scroll-mt-6 bg-surface py-14 sm:py-20 lg:py-section"
	id="network-section"
>
	<div class="p2-container mx-auto">
		<div class="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
			<!-- Left Column: Locations List -->
			<div class="flex flex-col opacity-0 lg:col-span-5" use:reveal={"animate-fade-up"}>
				<h2 class="text-section-title text-primary" style="font-family: var(--font-heading);">
					<ContentText
						bind:data
						{editContext}
						{isEditable}
						componentType="ShowroomsMap"
						path={['copy', 'heading']}
						fallback={'Дилерская сеть салонов'}
						label="Дилерская сеть салонов"
					/>
				</h2>

				<div
					class="mt-6 flex flex-col items-stretch gap-3 border-b border-border-light pb-6 sm:mt-8 sm:flex-row sm:items-center sm:gap-4"
				>
					<!-- City selector -->
					<div class="relative w-full min-w-0 sm:w-auto">
						<select
							bind:value={selectedCity}
							class="h-12 w-full max-w-full cursor-pointer appearance-none rounded-sm border border-border-medium bg-white pr-10 pl-4 text-base tracking-[0.04em] text-primary transition-all duration-300 hover:border-secondary focus:border-secondary focus:outline-none sm:text-xs sm:tracking-[0.1em]"
						>
							{#each Object.keys(showroomAddresses) as country}
								<optgroup label={country}>
									{#each showrooms.filter((group) => group.country === country) as group}
										<option value={group.key}>{group.city}</option>
									{/each}
								</optgroup>
							{/each}
						</select>
						<div class="pointer-events-none absolute inset-y-0 right-3 flex items-center">
							<svg
								class="h-4 w-4 text-muted"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M19.5 8.25l-7.5 7.5-7.5-7.5"
								/>
							</svg>
						</div>
					</div>

					<!-- Search -->
					<div class="relative w-full max-w-sm">
						<div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
							<svg
								class="h-4 w-4 text-muted"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
								/>
							</svg>
						</div>
						<input
							type="text"
							bind:value={searchQuery}
							placeholder="Поиск по адресу..."
							class="h-12 w-full rounded-sm border border-border-medium bg-transparent pr-4 pl-10 text-base text-primary transition-all duration-300 placeholder:text-muted focus:border-secondary focus:outline-none sm:text-sm"
						/>
					</div>
				</div>

				<!-- Cities List -->
				<div class="relative -mx-2 mt-6 px-2 sm:mt-8">
					<div
						class="flex flex-col gap-8 sm:gap-10 {totalPlaces > 3
							? 'max-h-[300px] overflow-y-auto pr-4 pb-10 lg:max-h-[400px] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border-light/80 [&::-webkit-scrollbar-track]:bg-transparent'
							: ''}"
					>
						{#each filteredShowrooms as cityData (cityData.city)}
							<div>
								<h3
									class="flex items-center gap-3 text-card-title text-primary"
									style="font-family: var(--font-heading);"
								>
									<svg
										class="h-5 w-5 text-secondary"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										stroke-width="1.5"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
										/>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
										/>
									</svg>
									<ContentText
										bind:data
										{editContext}
										{isEditable}
										componentType="ShowroomsMap"
										path={[
											'showrooms',
											showrooms.findIndex((group) => group.key === cityData.key),
											'city'
										]}
										fallback={cityData.city}
										label="Город"
										richText={false}
										defaults={{ showrooms }}
									/>
								</h3>

								<div class="mt-4 flex flex-col gap-2 sm:mt-6 sm:gap-3">
									{#each cityData.places as place, i (place.address + i)}
										<button
											class="group flex min-h-11 w-full cursor-pointer items-center border-l-2 border-border-light py-2 pl-4 text-left transition-colors duration-300 hover:border-secondary sm:pl-6"
											class:!border-secondary={selectedPlace === place}
											onclick={() => {
												selectedPlace = selectedPlace === place ? null : place;
											}}
										>
											<p class="text-sm text-secondary">
												<ContentText
													bind:data
													{editContext}
													{isEditable}
													componentType="ShowroomsMap"
													path={[
														'showrooms',
														showrooms.findIndex((group) => group.key === cityData.key),
														'places',
														showrooms
															.find((group) => group.key === cityData.key)!
															.places.indexOf(place),
														'address'
													]}
													fallback={place.address}
													label="Адрес салона"
													richText={false}
													defaults={{ showrooms }}
												/>
											</p>
										</button>
									{/each}
								</div>
							</div>
						{/each}

						{#if filteredShowrooms.length === 0}
							<div class="flex flex-col items-center py-12 text-center">
								<svg
									class="h-10 w-10 text-border-medium"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									stroke-width="1.5"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
									/>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
									/>
								</svg>
								<p class="mt-4 text-sm text-secondary">
									<ContentText
										bind:data
										{editContext}
										{isEditable}
										componentType="ShowroomsMap"
										path={['copy', 'body1']}
										fallback={'В выбранном городе пока нет наших фирменных салонов.'}
										label="В выбранном городе пока нет наших фирменных салонов."
										multiline
									/>
								</p>
								<p class="mt-2 text-xs text-muted">
									<ContentText
										bind:data
										{editContext}
										{isEditable}
										componentType="ShowroomsMap"
										path={['copy', 'body2']}
										fallback={'Вы можете оформить заявку на выездной расчет.'}
										label="Вы можете оформить заявку на выездной расчет."
										multiline
									/>
								</p>
							</div>
						{/if}
					</div>
					{#if totalPlaces > 3}
						<div
							class="pointer-events-none absolute bottom-0 left-0 h-16 w-full bg-gradient-to-t from-surface to-transparent lg:h-24"
						></div>
					{/if}
				</div>

				<div class="mt-8 flex sm:mt-10">
					<button
						class="group inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-sm border border-secondary bg-secondary px-6 py-3 text-center text-xs tracking-[0.15em] text-white uppercase transition-colors duration-300 hover:border-primary hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:w-auto"
						type="button"
						data-metrika-goal="pages_showrooms_showroomsmap_open"
						data-goal-action="open"
						onclick={() => {
							if (!isEditable) openPromo2Form('showroom', '');
						}}
					>
						<ContentText
							bind:data
							{editContext}
							{isEditable}
							componentType="ShowroomsMap"
							path={['copy', 'ctaText']}
							fallback={'Запись в салон'}
							label="Запись в салон"
							richText={false}
						/>
						<svg
							class="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="1.5"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
							/>
						</svg>
					</button>
				</div>
			</div>

			<!-- Right Column: Yandex Map -->
			<div
				class="h-[340px] opacity-0 sm:h-[420px] lg:sticky lg:top-32 lg:col-span-7 lg:h-[750px]"
				use:reveal={"animate-fade-up"}
				style="animation-delay: 0.3s"
			>
				<div class="relative h-full w-full overflow-hidden bg-surface-warm shadow-soft">
					<div bind:this={mapContainer} class="absolute inset-0 transition-all duration-1000"></div>
				</div>
			</div>
		</div>
	</div>
</section>
