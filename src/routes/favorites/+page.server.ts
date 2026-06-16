import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { favorite, photo, photoCategory } from '$lib/server/db/schema';
import { desc, eq } from 'drizzle-orm';
import { pickTerm, pickCategory } from '$lib/locale';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	const rows = await db
		.select({
			photoId: favorite.photoId,
			note: favorite.note,
			createdAt: favorite.createdAt,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn
		})
		.from(favorite)
		.innerJoin(photo, eq(photo.id, favorite.photoId))
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(eq(favorite.userId, event.locals.user.id))
		.orderBy(desc(favorite.createdAt))
		.limit(100);

	const favorites = rows.map((row) => ({
		photoId: row.photoId,
		note: row.note,
		createdAt: row.createdAt,
		term: pickTerm(row),
		category: pickCategory(row)
	}));

	return { favorites };
};
