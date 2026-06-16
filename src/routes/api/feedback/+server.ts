import { error, json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { feedback } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';
import { checkRateLimit } from '$lib/server/rateLimit';

const MAX_TEXT_LEN = 2000;

export const POST: RequestHandler = async ({ request, locals, getClientAddress }) => {
	if (!locals.user) throw error(401, 'Unauthorized');

	const rlKey = locals.user?.id ?? getClientAddress();
	if (!checkRateLimit(`feedback:${rlKey}`, { max: 10, windowMs: 10 * 60 * 1000 })) {
		return json({ ok: false, error: 'rate_limited' }, { status: 429 });
	}

	let body: { rating?: unknown; text?: unknown; context?: unknown };
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON');
	}

	const rating = Number(body.rating);
	if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
		throw error(400, 'Rating must be 1..5');
	}

	const text =
		typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT_LEN) || null : null;
	const context = typeof body.context === 'string' ? body.context.slice(0, 64) : null;

	await db.insert(feedback).values({
		userId: locals.user.id,
		rating,
		text,
		context
	});

	return json({ ok: true });
};
