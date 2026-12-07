/** Three catalog forms use their existing dedicated intake identifiers. */
export function serviceOrderFormId(service: string): string {
	return ['countertop-estimate', 'appliance-selection', 'plumbing-selection'].includes(service)
		? `promo1-${service}`
		: `service-order-${service}`;
}
