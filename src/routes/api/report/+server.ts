import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { photo, photoReport } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { checkRateLimit } from '$lib/server/rateLimit';

const REASONS = new Set(['nonsense', 'placeholder', 'wrong_category', 'other']);

/** Report a problematic photo (nonsense content, placeholder image, wrong category, …). */
export const POST: RequestHandler = async (event) => {
	if (!event.locals.user) return json({ ok: false }, { status: 401 });

	const rlKey = event.locals.user?.id ?? event.getClientAddress();
	if (!checkRateLimit(`report:${rlKey}`, { max: 20, windowMs: 10 * 60 * 1000 })) {
		return json({ ok: false, error: 'rate_limited' }, { status: 429 });
	}

	const body = await event.request.json().catch(() => null);
	const photoId = Number(body?.photoId);
	const reason = String(body?.reason ?? '');
	const note = body?.note ? String(body.note).slice(0, 500) : null;

	if (!Number.isInteger(photoId) || photoId <= 0) return json({ ok: false }, { status: 400 });
	if (!REASONS.has(reason)) return json({ ok: false }, { status: 400 });

	// Ensure the photo exists (cheap guard against bogus ids).
	const [p] = await db.select({ id: photo.id }).from(photo).where(eq(photo.id, photoId)).limit(1);
	if (!p) return json({ ok: false }, { status: 404 });

	await db.insert(photoReport).values({
		photoId,
		userId: event.locals.user.id,
		reason,
		note
	});

	return json({ ok: true });
};
