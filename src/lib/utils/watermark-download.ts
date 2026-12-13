import { galleryImageDownloadUrl, publicMediaUrl } from '$lib/utils/public-media';

/**
 * Наложение логотипа на блоке с эффектом «жидкого стекла» в правом нижнем углу
 * при скачивании изображения (по стилю `.h2-logo-plate` из Promo-2 Hero).
 */

type PageDataLike = {
	pageData?: {
		site?: {
			watermarkLogoUrl?: string | null;
			header?: { data?: Record<string, unknown> } | null;
			footer?: { data?: Record<string, unknown> } | null;
		};
		page?: {
			componentsData?: Array<{ type?: string; data?: Record<string, unknown> } | null>;
		};
	};
};

function readNonEmptyString(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

export function resolveSiteLogoUrl(pageData: unknown, overrideLogoUrl?: string | null): string {
	const explicit = readNonEmptyString(overrideLogoUrl);
	if (explicit) return explicit;

	const data = (pageData as PageDataLike | null | undefined)?.pageData;
	const siteWatermark = readNonEmptyString(data?.site?.watermarkLogoUrl);
	if (siteWatermark) return siteWatermark;

	const hero = data?.page?.componentsData?.find((component) => component?.type === 'Hero');
	const heroLogo = readNonEmptyString(hero?.data?.logoUrl);
	if (heroLogo) return heroLogo;

	const headerLogo = readNonEmptyString(data?.site?.header?.data?.logoUrl);
	if (headerLogo) return headerLogo;

	return readNonEmptyString(data?.site?.footer?.data?.logoUrl);
}

async function normalizeSvgBlob(blob: Blob): Promise<Blob> {
	if (!blob.type.startsWith('image/svg+xml')) return blob;
	const text = await blob.text();
	const match = text.match(/<svg\b([^>]*)>/i);
	if (!match) return blob;
	const attrs = match[1];
	const hasPixelWidth = /\bwidth\s*=\s*["']\s*[\d.]+(?:px)?\s*["']/i.test(attrs);
	const hasPixelHeight = /\bheight\s*=\s*["']\s*[\d.]+(?:px)?\s*["']/i.test(attrs);
	if (hasPixelWidth && hasPixelHeight) return blob;

	const viewBoxMatch = attrs.match(
		/\bviewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i
	);
	let targetW = 600;
	let targetH = 200;
	if (viewBoxMatch) {
		const vbW = Number(viewBoxMatch[3]);
		const vbH = Number(viewBoxMatch[4]);
		if (vbW > 0 && vbH > 0) {
			targetW = 600;
			targetH = Math.max(1, Math.round((600 * vbH) / vbW));
		}
	}

	const cleanedAttrs = attrs
		.replace(/\s+\bwidth\s*=\s*["'][^"']*["']/gi, '')
		.replace(/\s+\bheight\s*=\s*["'][^"']*["']/gi, '');
	const patched = text.replace(
		match[0],
		`<svg${cleanedAttrs} width="${targetW}" height="${targetH}">`
	);
	return new Blob([patched], { type: 'image/svg+xml' });
}

async function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
	const prepared = await normalizeSvgBlob(blob);
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(prepared);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(url);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('Failed to decode image'));
		};
		img.src = url;
	});
}

function traceRoundedRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number
) {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	if (typeof ctx.roundRect === 'function') {
		ctx.roundRect(x, y, w, h, radius);
		return;
	}
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
}

function canvasToBlob(
	canvas: HTMLCanvasElement,
	mime: string,
	quality?: number
): Promise<Blob | null> {
	return new Promise((resolve) => {
		canvas.toBlob((result) => resolve(result), mime, quality);
	});
}

export async function fetchImageBlob(url: string, signal?: AbortSignal): Promise<Blob | null> {
	const trimmed = url.trim();
	if (!trimmed || typeof window === 'undefined') return null;
	const mapped = publicMediaUrl(trimmed);
	const resolved = new URL(mapped, window.location.origin);
	const candidates =
		resolved.origin === window.location.origin
			? [resolved.href]
			: [galleryImageDownloadUrl(trimmed, window.location.origin), resolved.href];

	for (const candidate of candidates) {
		try {
			const response = await fetch(candidate, { signal });
			if (!response.ok) continue;
			const blob = await response.blob();
			if (blob.type.startsWith('image/')) return blob;
		} catch {
			if (signal?.aborted) return null;
		}
	}
	return null;
}

export async function composeImageWithLogoPlate(imageBlob: Blob, logoBlob: Blob): Promise<Blob> {
	const [baseImg, logoImg] = await Promise.all([
		loadImageFromBlob(imageBlob),
		loadImageFromBlob(logoBlob)
	]);

	const width = baseImg.naturalWidth;
	const height = baseImg.naturalHeight;
	const logoNaturalW = logoImg.naturalWidth;
	const logoNaturalH = logoImg.naturalHeight;
	if (!width || !height || !logoNaturalW || !logoNaturalH) {
		return imageBlob;
	}

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) return imageBlob;

	// 1. Исходное изображение
	ctx.drawImage(baseImg, 0, 0, width, height);

	// 2. Пропорциональные размеры плашки и логотипа в правом нижнем углу
	const minSide = Math.min(width, height);
	const margin = Math.round(Math.max(16, minSide * 0.032));
	const maxLogoW = Math.round(Math.min(280, Math.max(72, width * 0.16)));
	const maxLogoH = Math.round(Math.min(96, Math.max(28, height * 0.075)));
	const scale = Math.min(maxLogoW / logoNaturalW, maxLogoH / logoNaturalH);
	const drawLogoW = Math.max(1, Math.round(logoNaturalW * scale));
	const drawLogoH = Math.max(1, Math.round(logoNaturalH * scale));

	const padX = Math.round(Math.max(14, drawLogoH * 0.44));
	const padY = Math.round(Math.max(10, drawLogoH * 0.28));
	const plateW = drawLogoW + padX * 2;
	const plateH = drawLogoH + padY * 2;
	const plateX = Math.max(margin, width - margin - plateW);
	const plateY = Math.max(margin, height - margin - plateH);
	const radius = Math.round(Math.min(plateH * 0.36, Math.max(12, minSide * 0.022)));
	const borderWidth = Math.max(1, minSide * 0.0014);

	// 3. Внешняя мягкая тень под блоком жидкого стекла
	ctx.save();
	ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
	ctx.shadowBlur = Math.round(Math.max(16, minSide * 0.03));
	ctx.shadowOffsetX = 0;
	ctx.shadowOffsetY = Math.round(Math.max(4, minSide * 0.009));
	traceRoundedRect(ctx, plateX, plateY, plateW, plateH, radius);
	ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
	ctx.fill();
	ctx.restore();

	// 4. Внутренний слой «жидкого стекла»: размытие подлежащего фото + молочный слой + specular-блик
	ctx.save();
	traceRoundedRect(ctx, plateX, plateY, plateW, plateH, radius);
	ctx.clip();

	const blurPx = Math.round(Math.max(10, minSide * 0.018));
	if ('filter' in ctx) {
		ctx.filter = `blur(${blurPx}px) saturate(145%)`;
		ctx.drawImage(baseImg, 0, 0, width, height);
		ctx.filter = 'none';
	}

	// Полупрозрачная подложка стекла
	ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
	ctx.fillRect(plateX, plateY, plateW, plateH);

	// Диагональный блик (145deg, как в Hero `.h2-logo-plate::before`)
	const specular = ctx.createLinearGradient(plateX, plateY, plateX + plateW, plateY + plateH);
	specular.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
	specular.addColorStop(0.52, 'rgba(255, 255, 255, 0.04)');
	specular.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
	ctx.fillStyle = specular;
	ctx.fillRect(plateX, plateY, plateW, plateH);

	// Верхний внутренний блик кромки
	const topRimH = Math.max(3, borderWidth * 2.5);
	const topRim = ctx.createLinearGradient(plateX, plateY, plateX, plateY + topRimH);
	topRim.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
	topRim.addColorStop(1, 'rgba(255, 255, 255, 0)');
	ctx.fillStyle = topRim;
	ctx.fillRect(plateX, plateY, plateW, topRimH);

	// Нижняя мягкая внутренняя кромка
	const bottomRimH = Math.max(3, borderWidth * 2.5);
	const bottomRim = ctx.createLinearGradient(
		plateX,
		plateY + plateH - bottomRimH,
		plateX,
		plateY + plateH
	);
	bottomRim.addColorStop(0, 'rgba(0, 0, 0, 0)');
	bottomRim.addColorStop(1, 'rgba(0, 0, 0, 0.10)');
	ctx.fillStyle = bottomRim;
	ctx.fillRect(plateX, plateY + plateH - bottomRimH, plateW, bottomRimH);

	ctx.restore();

	// 5. Тонкая стеклянная рамка по контуру
	ctx.save();
	traceRoundedRect(
		ctx,
		plateX + borderWidth / 2,
		plateY + borderWidth / 2,
		plateW - borderWidth,
		plateH - borderWidth,
		radius
	);
	ctx.lineWidth = borderWidth;
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
	ctx.stroke();
	ctx.restore();

	// 6. Логотип поверх стекла
	ctx.drawImage(logoImg, plateX + padX, plateY + padY, drawLogoW, drawLogoH);

	const supportedOutput = ['image/png', 'image/jpeg', 'image/webp'];
	const targetMime = supportedOutput.includes(imageBlob.type) ? imageBlob.type : 'image/png';
	const composed =
		(await canvasToBlob(canvas, targetMime, targetMime === 'image/png' ? undefined : 0.92)) ??
		(await canvasToBlob(canvas, 'image/png'));

	return composed ?? imageBlob;
}

export async function downloadImageWithLogo({
	imageUrl,
	filename,
	logoUrl,
	signal
}: {
	imageUrl: string;
	filename: string;
	logoUrl?: string | null;
	signal?: AbortSignal;
}): Promise<void> {
	const [imageBlob, logoBlob] = await Promise.all([
		fetchImageBlob(imageUrl, signal),
		logoUrl ? fetchImageBlob(logoUrl, signal) : Promise.resolve(null)
	]);
	if (signal?.aborted) return;
	if (!imageBlob) throw new Error('Download failed');

	let finalBlob = imageBlob;
	if (logoBlob) {
		try {
			finalBlob = await composeImageWithLogoPlate(imageBlob, logoBlob);
		} catch {
			finalBlob = imageBlob;
		}
	}
	if (signal?.aborted) return;

	const extension = (finalBlob.type.split('/')[1] ?? 'png').split('+')[0].replace('jpeg', 'jpg');
	const safeName = filename.replace(/[\\/:*?"<>|]/g, '-').trim() || 'image';
	const blobUrl = URL.createObjectURL(finalBlob);
	const link = document.createElement('a');
	link.href = blobUrl;
	link.download = `${safeName}.${extension}`;
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}
