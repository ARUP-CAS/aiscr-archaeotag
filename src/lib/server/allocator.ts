/**
 * Shared photo + option allocator for all game modes (play, speed, daily, tutorial).
 *
 * Replaces the previously-duplicated logic in each route and fixes the scale hot-spots:
 *   - "seen" filtering uses a SQL `NOT EXISTS` anti-join instead of loading every answered
 *     photo id into the app and passing a giant `NOT IN (...)` list (was O(answers) per pick).
 *   - random selection uses count + random OFFSET instead of `ORDER BY random()` (no full sort).
 *   - distractor categories are fetched in ONE `DISTINCT ON` query instead of N round-trips.
 */
import { db } from '$lib/server/db';
import { answer, photo, photoCategory } from '$lib/server/db/schema';
import { and, eq, inArray, ne, sql, type SQL } from 'drizzle-orm';
import { pickTerm } from '$lib/locale';

export const photoRowCols = {
	id: photo.id,
	categoryId: photo.categoryId,
	termCs: photoCategory.termCs,
	categoryCs: photoCategory.categoryCs,
	termEn: photoCategory.termEn,
	categoryEn: photoCategory.categoryEn,
	provider: photo.provider,
	recordId: photo.recordId,
	sourceUrl: photo.sourceUrl,
	attributionAuthor: photo.attributionAuthor,
	attributionTitle: photo.attributionTitle
};

export type PhotoRow = {
	id: number;
	categoryId: string;
	termCs: string;
	categoryCs: string;
	termEn: string;
	categoryEn: string;
	provider: string;
	recordId: string | null;
	sourceUrl: string | null;
	attributionAuthor: string | null;
	attributionTitle: string | null;
};

type PickOpts = {
	userId: string;
	/** Restrict to these category_cs values (specialty mode). */
	interests?: string[];
	/** Exclude already-answered photos (default true). Learn mode passes false. */
	excludeSeen?: boolean;
	/** Additional photo id to exclude (e.g. the current one when prefetching the next). */
	excludeId?: number;
};

/** Anti-join condition: photo not yet answered (category) by this user. */
function notSeen(userId: string): SQL {
	return sql`NOT EXISTS (SELECT 1 FROM ${answer} a WHERE a.user_id = ${userId} AND a.photo_id = ${photo.id} AND a.field = 'category')`;
}

/**
 * Pick one random eligible photo for a user. Returns null if none match.
 * Specialty falls back to the unrestricted pool when no interest photos remain.
 */
export async function pickPhoto(opts: PickOpts): Promise<PhotoRow | null> {
	const conds: SQL[] = [eq(photo.isExcluded, false)];
	if (opts.excludeSeen !== false) conds.push(notSeen(opts.userId));
	if (opts.excludeId != null) conds.push(ne(photo.id, opts.excludeId));
	if (opts.interests && opts.interests.length > 0) {
		conds.push(inArray(photoCategory.categoryCs, opts.interests));
	}
	const where = and(...conds);

	const [countRow] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(photo)
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(where);
	const n = countRow?.n ?? 0;

	if (n === 0) {
		// Specialty fallback: retry without the interest filter.
		if (opts.interests && opts.interests.length > 0) {
			return pickPhoto({ ...opts, interests: undefined });
		}
		return null;
	}

	const offset = Math.floor(Math.random() * n);
	const rows = await db
		.select(photoRowCols)
		.from(photo)
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(where)
		.orderBy(photo.id)
		.limit(1)
		.offset(offset);
	return rows[0] ?? null;
}

/** Fetch a specific non-excluded photo by id (e.g. a pre-picked "next"). */
export async function fetchPhotoById(id: number): Promise<PhotoRow | null> {
	const rows = await db
		.select(photoRowCols)
		.from(photo)
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(and(eq(photo.id, id), eq(photo.isExcluded, false)))
		.limit(1);
	return rows[0] ?? null;
}

/** Has this user already answered the category for this photo? */
export async function isSeen(userId: string, photoId: number): Promise<boolean> {
	const rows = await db
		.select({ one: sql<number>`1` })
		.from(answer)
		.where(
			and(eq(answer.userId, userId), eq(answer.photoId, photoId), eq(answer.field, 'category'))
		)
		.limit(1);
	return rows.length > 0;
}

export type Option = { id: string; term: string };

/**
 * Build the multiple-choice options for a photo: the correct term + (numOptions-1) distractor
 * terms from distinct other categories. One query (DISTINCT ON) instead of N round-trips.
 * Terms are localized for the active locale.
 */
export async function buildOptions(
	correct: { categoryId: string; categoryCs: string; termCs: string; termEn: string },
	numOptions = 3
): Promise<Option[]> {
	// One random term per *other* category (DISTINCT ON requires the leading ORDER BY column).
	const perCategory = await db
		.selectDistinctOn([photoCategory.categoryCs], {
			id: photoCategory.id,
			categoryCs: photoCategory.categoryCs,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn
		})
		.from(photoCategory)
		.where(ne(photoCategory.categoryCs, correct.categoryCs))
		.orderBy(photoCategory.categoryCs, sql`random()`);

	const distractors = perCategory
		.map((c) => ({ c, r: Math.random() }))
		.sort((a, b) => a.r - b.r)
		.slice(0, numOptions - 1)
		.map(({ c }) => ({ id: c.id, term: pickTerm(c) }));

	return [{ id: correct.categoryId, term: pickTerm(correct) }, ...distractors]
		.map((o) => ({ o, r: Math.random() }))
		.sort((a, b) => a.r - b.r)
		.map(({ o }) => o);
}
