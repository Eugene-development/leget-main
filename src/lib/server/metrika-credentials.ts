import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '$env/dynamic/private';
import type { GoalsSite } from './goals-access';
import { MetrikaError } from './metrika-api';

type Credentials = { clientId: string; token: string };

export function credentialsFor(site: GoalsSite, directory = '.cache/metrika') {
	const scope = JSON.stringify([site.userId, site.id, site.domain.toLowerCase()]);
	const file = join(directory, createHash('sha256').update(scope).digest('hex'));
	function key() {
		const secret = env.FORM_CONTEXT_SECRET;
		if (!secret || secret.length < 32)
			throw new MetrikaError(503, 'Хранилище Метрики недоступно. Обратитесь в поддержку LEGET.');
		return Buffer.from(hkdfSync('sha256', secret, 'leget-metrika-v1', scope, 32));
	}
	return {
		async read(): Promise<Credentials | null> {
			try {
				const bytes = await readFile(file);
				const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
				decipher.setAuthTag(bytes.subarray(12, 28));
				return JSON.parse(
					Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()
				);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
				throw new MetrikaError(
					503,
					'Не удалось прочитать подключение. Введите данные заново или обратитесь в поддержку.'
				);
			}
		},
		async save(credentials: Credentials) {
			const iv = randomBytes(12);
			const cipher = createCipheriv('aes-256-gcm', key(), iv);
			const encrypted = Buffer.concat([cipher.update(JSON.stringify(credentials)), cipher.final()]);
			const temp = file + '.' + iv.toString('hex');
			await mkdir(directory, { recursive: true, mode: 0o700 });
			try {
				await writeFile(temp, Buffer.concat([iv, cipher.getAuthTag(), encrypted]), {
					mode: 0o600,
					flag: 'wx'
				});
				await rename(temp, file);
			} finally {
				await rm(temp, { force: true });
			}
		},
		remove: () => rm(file, { force: true })
	};
}
