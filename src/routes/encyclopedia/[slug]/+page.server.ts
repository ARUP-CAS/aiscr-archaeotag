import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { photo, photoCategory } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { slugifyCategory } from '$lib/server/slug';
import { pickCategory, pickTerm } from '$lib/locale';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	// Find category by slug (compare slugified name).
	const allCats = await db
		.selectDistinct({
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn
		})
		.from(photoCategory);

	const matchedCat = allCats.find((c) => slugifyCategory(c.categoryCs) === event.params.slug);
	if (!matchedCat) throw error(404, 'Kategorie nenalezena');

	// Terms in this category that have photos.
	const terms = await db
		.select({
			id: photoCategory.id,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			photoCount: sql<number>`count(${photo.id})::int`
		})
		.from(photoCategory)
		.innerJoin(photo, and(eq(photo.categoryId, photoCategory.id), eq(photo.isExcluded, false)))
		.where(eq(photoCategory.categoryCs, matchedCat.categoryCs))
		.groupBy(photoCategory.id, photoCategory.termCs, photoCategory.termEn)
		.orderBy(sql`count(${photo.id}) DESC`);

	// One cover photo per term.
	const termsWithCover = [];
	for (const t of terms) {
		const [cover] = await db
			.select({ id: photo.id })
			.from(photo)
			.where(and(eq(photo.categoryId, t.id), eq(photo.isExcluded, false)))
			.orderBy(sql`random()`)
			.limit(1);
		termsWithCover.push({
			id: t.id,
			term: pickTerm(t),
			photoCount: t.photoCount,
			coverUrl: cover ? `/api/photos/${cover.id}/raw` : null
		});
	}

	return {
		category: { ...matchedCat, category: pickCategory(matchedCat) },
		terms: termsWithCover
	};
};
