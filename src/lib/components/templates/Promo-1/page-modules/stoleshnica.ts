import type { ComponentMap } from '../../types';
import StoleshnicaSidebar from '../pages/stoleshnica/StoleshnicaSidebar.svelte';
import StoleshnicaHero from '../pages/stoleshnica/StoleshnicaHero.svelte';
import StoleshnicaBrands from '../pages/stoleshnica/StoleshnicaBrands/index.svelte';
import StoleshnicaMaterials from '../pages/stoleshnica/StoleshnicaMaterials/index.svelte';
import StoleshnicaBenefits from '../pages/stoleshnica/StoleshnicaBenefits/index.svelte';
import StoleshnicaSolutions from '../pages/stoleshnica/StoleshnicaSolutions.svelte';
import StoleshnicaServices from '../pages/stoleshnica/StoleshnicaServices/index.svelte';
import StoleshnicaCTA from '../pages/stoleshnica/StoleshnicaCTA.svelte';

export default {
	StoleshnicaSidebar,
	StoleshnicaHero,
	StoleshnicaBrands,
	StoleshnicaMaterials,
	StoleshnicaBenefits,
	StoleshnicaSolutions,
	StoleshnicaServices,
	StoleshnicaCTA
} satisfies ComponentMap;
