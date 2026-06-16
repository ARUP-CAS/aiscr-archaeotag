import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { userProfile } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { isLocale } from '$lib/paraglide/runtime';

/**
 * Persist the user's UI language to their profile. The Paraglide cookie is the source of
 * truth for rendering; this just keeps the profile in sync (e.g. for cross-device defaults
 * and analytics). No-op for logged-out visitors — the cookie still carries their choice.
 */
export const POST: RequestHandler = async (event) => {
	const { locale } = await event.request.json().catch(() => ({ locale: null }));
	if (!isLocale(locale)) return json({ ok: false }, { status: 400 });

	if (event.locals.user) {
		await db
			.update(userProfile)
			.set({ uiLanguage: locale })
			.where(eq(userProfile.userId, event.locals.user.id));
	}
	return json({ ok: true });
};
