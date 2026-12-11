export const HERO_VIDEO_SLOTS = [
	{
		field: 'firstBackgroundVideo',
		label: 'Первое видео',
		fallback: 'https://storage.yandexcloud.net/zovtop/video/videomainkjfhwirj.mp4'
	},
	{
		field: 'secondBackgroundVideo',
		label: 'Второе видео',
		fallback: 'https://storage.yandexcloud.net/zovtop/video/videomain-2kknh.mp4'
	}
] as const;

export type HeroVideoField = (typeof HERO_VIDEO_SLOTS)[number]['field'];
export type HeroBackgroundMedia = 'image' | 'video';

export const DEFAULT_HERO_V2_IMAGE =
	'https://storage.yandexcloud.net/leget-main/templates/promo-2/kitchens-hero-20261105.webp';

export const DEFAULT_LOGO_WIDTH = 80;
export const MIN_LOGO_WIDTH = 24;
export const MAX_LOGO_WIDTH = 320;

export const DEFAULT_LOGO_PLATE_OPACITY = 76;
export const MIN_LOGO_PLATE_OPACITY = 0;
export const MAX_LOGO_PLATE_OPACITY = 100;

export function resolveHeroVideos(data: Record<string, unknown> | null | undefined): string[] {
	return HERO_VIDEO_SLOTS.map(({ field, fallback }) => {
		const value = data?.[field];
		return typeof value === 'string' && value.trim() ? value.trim() : fallback;
	});
}

export function resolveHeroBackgroundMedia(
	data: Record<string, unknown> | null | undefined
): HeroBackgroundMedia {
	return data?.backgroundMedia === 'video' ? 'video' : 'image';
}

export function resolveHeroBackgroundImage(
	data: Record<string, unknown> | null | undefined
): string {
	const value = data?.backgroundImage;
	return typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_HERO_V2_IMAGE;
}

export function resolveHeroLogoWidth(data: Record<string, unknown> | null | undefined): number {
	const width = Number(data?.logoWidth);
	return Number.isFinite(width) && width > 0
		? Math.min(MAX_LOGO_WIDTH, Math.max(MIN_LOGO_WIDTH, Math.round(width)))
		: DEFAULT_LOGO_WIDTH;
}

export function resolveHeroMobileLogoWidth(
	data: Record<string, unknown> | null | undefined
): number {
	const raw = data?.mobileLogoWidth;
	if (raw !== undefined && raw !== null && raw !== '') {
		const width = Number(raw);
		if (Number.isFinite(width) && width > 0) {
			return Math.min(MAX_LOGO_WIDTH, Math.max(MIN_LOGO_WIDTH, Math.round(width)));
		}
	}
	return resolveHeroLogoWidth(data);
}

export function resolveHeroLogoPlateOpacity(
	data: Record<string, unknown> | null | undefined
): number {
	const raw = data?.logoPlateOpacity;
	if (raw === undefined || raw === null || raw === '') return DEFAULT_LOGO_PLATE_OPACITY;
	const value = Number(raw);
	return Number.isFinite(value)
		? Math.min(MAX_LOGO_PLATE_OPACITY, Math.max(MIN_LOGO_PLATE_OPACITY, Math.round(value)))
		: DEFAULT_LOGO_PLATE_OPACITY;
}
