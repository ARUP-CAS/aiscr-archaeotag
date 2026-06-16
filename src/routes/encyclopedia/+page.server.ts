import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { photo, photoCategory } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { slugifyCategory } from '$lib/server/slug';
import { pickCategory } from '$lib/locale';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	// All categories that have at least one photo, with term counts and one cover photo.
	const cats = await db
		.select({
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn,
			termCount: sql<number>`count(DISTINCT ${photoCategory.id})::int`,
			photoCount: sql<number>`count(${photo.id})::int`
		})
		.from(photoCategory)
		.innerJoin(photo, and(eq(photo.categoryId, photoCategory.id), eq(photo.isExcluded, false)))
		.groupBy(photoCategory.categoryCs, photoCategory.categoryEn)
		.orderBy(sql`count(${photo.id}) DESC`);

	// One cover photo per category (random).
	const categories = [];
	for (const c of cats) {
		const [cover] = await db
			.select({ id: photo.id })
			.from(photo)
			.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
			.where(and(eq(photoCategory.categoryCs, c.categoryCs), eq(photo.isExcluded, false)))
			.orderBy(sql`random()`)
			.limit(1);
		categories.push({
			category: pickCategory(c),
			categoryCs: c.categoryCs,
			slug: slugifyCategory(c.categoryCs),
			termCount: c.termCount,
			photoCount: c.photoCount,
			coverUrl: cover ? `/api/photos/${cover.id}/raw` : null
		});
	}

	return { categories };
};
