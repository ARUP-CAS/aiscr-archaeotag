import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { institution } from '$lib/server/db/schema';
import { and, eq } from 'drizzle-orm';
import { normalizeInstitutionName } from '$lib/institutions';
import { isCountryCode } from '$lib/countries';
import { checkRateLimit } from '$lib/server/rateLimit';

/**
 * Create (or match) a user-submitted institution. Shared across users — anyone can then pick it.
 * Dedup: an existing institution with the same normalized name in the same country is reused
 * instead of creating a duplicate (returns status 'exists').
 */
export const POST: RequestHandler = async (event) => {
	if (!event.locals.user) return json({ ok: false }, { status: 401 });

	// Institution rows are shared/global — throttle creation to prevent spam.
	const rlKey = event.locals.user?.id ?? event.getClientAddress();
	if (!checkRateLimit(`institutions:${rlKey}`, { max: 10, windowMs: 10 * 60 * 1000 })) {
		return json({ ok: false, error: 'rate_limited' }, { status: 429 });
	}

	const body = await event.request.json().catch(() => null);
	const name = String(body?.name ?? '').trim();
	const country = String(body?.country ?? '').toUpperCase();

	if (name.length < 2 || name.length > 200)
		return json({ ok: false, error: 'name' }, { status: 400 });
	if (!isCountryCode(country)) return json({ ok: false, error: 'country' }, { status: 400 });

	const nameNormalized = normalizeInstitutionName(name);
	if (!nameNormalized) return json({ ok: false, error: 'name' }, { status: 400 });

	// Reuse an existing match (dedup).
	const [existing] = await db
		.select({
			id: institution.id,
			name: institution.name,
			shortName: institution.shortName,
			country: institution.country
		})
		.from(institution)
		.where(and(eq(institution.country, country), eq(institution.nameNormalized, nameNormalized)))
		.limit(1);

	if (existing) {
		return json({ ok: true, status: 'exists', institution: existing });
	}

	const [created] = await db
		.insert(institution)
		.values({
			name,
			country,
			nameNormalized,
			source: 'user',
			createdByUserId: event.locals.user.id
		})
		.returning({
			id: institution.id,
			name: institution.name,
			shortName: institution.shortName,
			country: institution.country
		});

	return json({ ok: true, status: 'created', institution: created });
};
