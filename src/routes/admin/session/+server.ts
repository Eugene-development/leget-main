import { json } from '@sveltejs/kit';
import { readSessionProfile } from '$lib/server/client-session';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, request }) => {
	const reply = (authenticated: boolean, status = 200) =>
		json({ authenticated }, { status, headers: { 'Cache-Control': 'private, no-store' } });

	const token = cookies.get('leget_admin_jwt');
	if (!token) return reply(false);

	try {
		const profile = await readSessionProfile(token, request.signal);
		return reply(profile?.role === 'superadmin');
	} catch {
		return reply(false, 503);
	}
};
