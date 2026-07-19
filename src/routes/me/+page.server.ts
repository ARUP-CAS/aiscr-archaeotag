import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, photoCategory } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import { fullSignOut } from '$lib/server/auth';
import * as m from '$lib/paraglide/messages';
import { pickCategory, pickTerm } from '$lib/locale';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	const userId = event.locals.user.id;

	// Overall + last 50 answers
	const [totals] = await db
		.select({
			total: sql<number>`count(*)::int`,
			correct: sql<number>`count(*) FILTER (WHERE ${answer.isCorrect} = true)::int`,
			unknown: sql<number>`count(*) FILTER (WHERE ${answer.value} = 'unknown')::int`
		})
		.from(answer)
		.where(and(eq(answer.userId, userId), eq(answer.field, 'category')));

	const perCategoryRows = await db
		.select({
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn,
			total: sql<number>`count(*)::int`,
			correct: sql<number>`count(*) FILTER (WHERE ${answer.isCorrect} = true)::int`
		})
		.from(answer)
		.innerJoin(photoCategory, eq(photoCategory.id, answer.value))
		.where(and(eq(answer.userId, userId), eq(answer.field, 'category')))
		.groupBy(photoCategory.categoryCs, photoCategory.categoryEn)
		.orderBy(sql`count(*) desc`);

	// Localize the category label for the active request locale; keep `categoryCs` as the grouping key.
	const perCategory = perCategoryRows.map((c) => ({ ...c, category: pickCategory(c) }));

	const recentRows = await db
		.select({
			id: answer.id,
			photoId: answer.photoId,
			value: answer.value,
			isCorrect: answer.isCorrect,
			createdAt: answer.createdAt,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn
		})
		.from(answer)
		.leftJoin(photoCategory, eq(photoCategory.id, answer.value))
		.where(and(eq(answer.userId, userId), eq(answer.field, 'category')))
		.orderBy(desc(answer.id))
		.limit(20);

	// Localize the artifact term for the active request locale (null when the join missed, e.g. 'unknown').
	const recent = recentRows.map((r) => ({
		...r,
		term:
			r.termCs != null && r.termEn != null ? pickTerm({ termCs: r.termCs, termEn: r.termEn }) : null
	}));

	return {
		userName: event.locals.user.name,
		totals: totals ?? { total: 0, correct: 0, unknown: 0 },
		perCategory,
		recent
	};
};

export const actions: Actions = {
	signOut: async (event) => {
		await fullSignOut(event);
		return redirect(302, '/login');
	},

	/**
	 * GDPR right to be forgotten. Cascades:
	 *   user_profile / session / account / verification / favorite → CASCADE delete
	 *   answer / round_session.user_id → SET NULL (anonymisation, kept for stats)
	 *
	 * Requires the user to type their nickname verbatim to avoid accidents.
	 */
	deleteAccount: async (event) => {
		if (!event.locals.user) return fail(401, { message: m.err_unauthorized() });

		const fd = await event.request.formData();
		const confirm = fd.get('confirm')?.toString().trim() ?? '';
		const expected = event.locals.user.name?.trim() ?? '';
		if (!expected || confirm !== expected) {
			return fail(400, {
				message: m.me_delete_confirm_mismatch({ name: expected })
			});
		}

		const userId = event.locals.user.id;
		// Delete the user — FK constraints handle the rest.
		await db.delete(user).where(eq(user.id, userId));

		// Clear the session cookie locally; server-side session row was cascaded.
		await fullSignOut(event);
		return redirect(303, '/about');
	}
};
