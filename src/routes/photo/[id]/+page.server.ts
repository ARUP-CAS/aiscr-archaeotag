import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, favorite, photo, photoCategory } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { pickTerm, pickCategory } from '$lib/locale';
import { attributionFor } from '$lib/license';
import * as m from '$lib/paraglide/messages';

const FIELD_LABELS: Record<string, () => string> = {
	category: m.photo_field_category,
	type: m.photo_field_type,
	scale: m.photo_field_scale
};

const VALUE_LABELS: Record<string, Record<string, () => string>> = {
	type: {
		photo: m.photo_val_type_photo,
		drawing: m.photo_val_type_drawing,
		unknown: m.common_unknown
	},
	scale: { true: m.photo_val_scale_yes, false: m.photo_val_scale_no, unknown: m.common_unknown }
};

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	const id = Number(event.params.id);
	if (!Number.isInteger(id) || id <= 0) throw error(400, 'Invalid id');

	const [p] = await db
		.select({
			id: photo.id,
			pasFolder: photo.pasFolder,
			relativePath: photo.relativePath,
			isExcluded: photo.isExcluded,
			categoryId: photoCategory.id,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn,
			provider: photo.provider,
			recordId: photo.recordId,
			sourceUrl: photo.sourceUrl,
			attributionAuthor: photo.attributionAuthor,
			attributionTitle: photo.attributionTitle
		})
		.from(photo)
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(eq(photo.id, id))
		.limit(1);

	if (!p || p.isExcluded) throw error(404, 'Not found');

	// User's own answers for this photo, all fields.
	const myAnswers = await db
		.select({
			field: answer.field,
			value: answer.value,
			isCorrect: answer.isCorrect,
			confidence: answer.confidence,
			createdAt: answer.createdAt
		})
		.from(answer)
		.where(and(eq(answer.userId, event.locals.user.id), eq(answer.photoId, id)))
		.orderBy(answer.id);

	// Community stats per field (aggregated counts).
	const stats = await db
		.select({
			field: answer.field,
			value: answer.value,
			count: sql<number>`count(*)::int`,
			correct: sql<number>`count(*) FILTER (WHERE ${answer.isCorrect} = true)::int`
		})
		.from(answer)
		.where(eq(answer.photoId, id))
		.groupBy(answer.field, answer.value)
		.orderBy(answer.field, sql`count(*) desc`);

	// Favorite state
	const fav = await db
		.select({ photoId: favorite.photoId })
		.from(favorite)
		.where(and(eq(favorite.userId, event.locals.user.id), eq(favorite.photoId, id)))
		.limit(1);

	// For 'category' field, look up term_cs for values so we can label them.
	const categoryValues = stats
		.filter((s) => s.field === 'category' && s.value !== 'unknown')
		.map((s) => s.value);
	const categoryLabelRows =
		categoryValues.length > 0
			? await db
					.select({
						id: photoCategory.id,
						termCs: photoCategory.termCs,
						termEn: photoCategory.termEn
					})
					.from(photoCategory)
					.where(sql`${photoCategory.id} IN ${categoryValues}`)
			: [];
	const categoryLabels = Object.fromEntries(categoryLabelRows.map((r) => [r.id, pickTerm(r)]));

	// Group community stats by field with totals.
	const byField: Record<string, { value: string; label: string; count: number }[]> = {};
	for (const s of stats) {
		const arr = (byField[s.field] ??= []);
		let label: string;
		if (s.field === 'category') {
			label = s.value === 'unknown' ? m.common_unknown() : (categoryLabels[s.value] ?? s.value);
		} else {
			label = VALUE_LABELS[s.field]?.[s.value]?.() ?? s.value;
		}
		arr.push({ value: s.value, label, count: s.count });
	}

	const fieldOrder = ['category', 'type', 'scale'];
	const communityFields = fieldOrder
		.filter((f) => byField[f])
		.map((f) => {
			const items = byField[f];
			const total = items.reduce((acc, x) => acc + x.count, 0);
			return {
				field: f,
				label: FIELD_LABELS[f]?.() ?? f,
				total,
				items: items.map((x) => ({ ...x, pct: total > 0 ? (100 * x.count) / total : 0 }))
			};
		});

	return {
		photo: { id: p.id, rawUrl: `/api/photos/${p.id}/raw` },
		attribution: attributionFor(p),
		category: {
			id: p.categoryId,
			term: pickTerm(p),
			category: pickCategory(p)
		},
		myAnswers: myAnswers.map((a) => {
			let label: string;
			if (a.field === 'category') {
				label = a.value === 'unknown' ? m.common_unknown() : (categoryLabels[a.value] ?? a.value);
			} else {
				label = VALUE_LABELS[a.field]?.[a.value]?.() ?? a.value;
			}
			return {
				field: a.field,
				fieldLabel: FIELD_LABELS[a.field]?.() ?? a.field,
				value: a.value,
				valueLabel: label,
				isCorrect: a.isCorrect,
				confidence: a.confidence,
				createdAt: a.createdAt
			};
		}),
		communityFields,
		isFavorite: fav.length > 0
	};
};

export const actions: Actions = {
	toggleFavorite: async (event) => {
		if (!event.locals.user) return fail(401, { message: m.err_unauthorized() });
		const id = Number(event.params.id);
		if (!Number.isInteger(id) || id <= 0) return fail(400, { message: 'Invalid id' });

		const existing = await db
			.select({ photoId: favorite.photoId })
			.from(favorite)
			.where(and(eq(favorite.userId, event.locals.user.id), eq(favorite.photoId, id)))
			.limit(1);

		if (existing.length > 0) {
			await db
				.delete(favorite)
				.where(and(eq(favorite.userId, event.locals.user.id), eq(favorite.photoId, id)));
			return { favorited: false as const };
		}
		await db.insert(favorite).values({ userId: event.locals.user.id, photoId: id });
		return { favorited: true as const };
	}
};
