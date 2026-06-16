import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { photo, photoCategory } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { slugifyCategory } from '$lib/server/slug';
import { pickCategory, pickTerm } from '$lib/locale';
import * as m from '$lib/paraglide/messages';

const GRID_SIZE = 30;

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	const id = event.params.id; // HES-xxxxxx
	// Cheap shape guard — prevents wide-string DoS or weird inputs from hitting the DB.
	if (!/^HES-\d{6}$/.test(id)) throw error(404, m.enc_term_not_found());

	const [term] = await db
		.select({
			id: photoCategory.id,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn
		})
		.from(photoCategory)
		.where(eq(photoCategory.id, id))
		.limit(1);
	if (!term) throw error(404, m.enc_term_not_found());

	const photos = await db
		.select({ id: photo.id })
		.from(photo)
		.where(and(eq(photo.categoryId, id), eq(photo.isExcluded, false)))
		.orderBy(sql`random()`)
		.limit(GRID_SIZE);

	const totalCount = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(photo)
		.where(and(eq(photo.categoryId, id), eq(photo.isExcluded, false)))
		.then((r) => r[0]?.n ?? 0);

	return {
		term: { ...term, term: pickTerm(term), category: pickCategory(term) },
		categorySlug: slugifyCategory(term.categoryCs),
		photos: photos.map((p) => ({ id: p.id, rawUrl: `/api/photos/${p.id}/raw` })),
		totalCount
	};
};
