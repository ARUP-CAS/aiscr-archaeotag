import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, photo, photoCategory, userProfile } from '$lib/server/db/schema';
import { and, eq, ne, sql } from 'drizzle-orm';
import { pickTerm, pickCategory } from '$lib/locale';

const TUTORIAL_SIZE = 10;
const NUM_OPTIONS = 3;

type TutorialPhoto = {
	id: number;
	rawUrl: string;
	correct: { id: string; term: string; category: string };
	options: { id: string; term: string }[];
	samples: { id: number; rawUrl: string }[];
};

async function buildOptionsFor(p: {
	id: string;
	termCs: string;
	termEn: string;
	categoryCs: string;
}) {
	const distinctCats = await db
		.selectDistinct({ categoryCs: photoCategory.categoryCs })
		.from(photoCategory)
		.where(ne(photoCategory.categoryCs, p.categoryCs));

	const picked = distinctCats
		.map((c) => ({ ...c, _r: Math.random() }))
		.sort((a, b) => a._r - b._r)
		.slice(0, NUM_OPTIONS - 1);

	const opts: { id: string; term: string }[] = [];
	for (const c of picked) {
		const [pick] = await db
			.select({ id: photoCategory.id, termCs: photoCategory.termCs, termEn: photoCategory.termEn })
			.from(photoCategory)
			.where(eq(photoCategory.categoryCs, c.categoryCs))
			.orderBy(sql`random()`)
			.limit(1);
		if (pick) opts.push({ id: pick.id, term: pickTerm(pick) });
	}
	return [{ id: p.id, term: pickTerm(p) }, ...opts]
		.map((o) => ({ o, r: Math.random() }))
		.sort((a, b) => a.r - b.r)
		.map(({ o }) => o);
}

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (!event.locals.profile?.onboardedAt) return redirect(302, '/onboarding');

	const alreadyCompleted = Boolean(event.locals.profile?.tutorialCompletedAt);

	// Pick 10 photos for the tutorial.
	// Prefer categories with relatively small total → more diverse / interesting.
	// Simpler: just random photos from across the catalog.
	const rows = await db
		.select({
			id: photo.id,
			categoryId: photo.categoryId,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			categoryCs: photoCategory.categoryCs,
			categoryEn: photoCategory.categoryEn
		})
		.from(photo)
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(eq(photo.isExcluded, false))
		.orderBy(sql`random()`)
		.limit(TUTORIAL_SIZE);

	const photos: TutorialPhoto[] = [];
	for (const r of rows) {
		const options = await buildOptionsFor({
			id: r.categoryId,
			termCs: r.termCs,
			termEn: r.termEn,
			categoryCs: r.categoryCs
		});
		// 3 sample photos of the same category for reveal.
		const samples = await db
			.select({ id: photo.id })
			.from(photo)
			.where(and(eq(photo.categoryId, r.categoryId), ne(photo.id, r.id)))
			.orderBy(sql`random()`)
			.limit(3);

		photos.push({
			id: r.id,
			rawUrl: `/api/photos/${r.id}/raw`,
			correct: { id: r.categoryId, term: pickTerm(r), category: pickCategory(r) },
			options,
			samples: samples.map((s) => ({ id: s.id, rawUrl: `/api/photos/${s.id}/raw` }))
		});
	}

	return { alreadyCompleted, photos, total: TUTORIAL_SIZE };
};

export const actions: Actions = {
	answer: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });

		const fd = await event.request.formData();
		const photoId = Number(fd.get('photoId'));
		const value = fd.get('value')?.toString() ?? '';
		const distractorIds = fd.getAll('distractor').map((v) => v.toString());
		const durationMs = Number(fd.get('durationMs')) || null;

		if (!Number.isInteger(photoId) || photoId <= 0) {
			return fail(400, { message: 'Invalid photoId' });
		}
		if (!value) return fail(400, { message: 'Missing value' });
		// Bound/validate: a real category id (HES-######) or 'unknown'.
		if (value !== 'unknown' && !/^HES-\d{6}$/.test(value)) {
			return fail(400, { message: 'Invalid category value' });
		}

		// Re-derive correct category server-side. Never trust client-submitted correctId.
		const [photoRow] = await db
			.select({ categoryId: photo.categoryId })
			.from(photo)
			.where(and(eq(photo.id, photoId), eq(photo.isExcluded, false)))
			.limit(1);
		if (!photoRow) return fail(400, { message: 'Invalid photoId' });
		const correctId = photoRow.categoryId;

		const isCorrect = value !== 'unknown' && value === correctId;

		await db.insert(answer).values({
			userId: event.locals.user.id,
			photoId,
			field: 'category',
			value,
			isCorrect,
			wasGold: true,
			distractors: distractorIds,
			durationMs
		});

		return { ok: true as const, isCorrect };
	},

	finish: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });
		await db
			.update(userProfile)
			.set({ tutorialCompletedAt: new Date() })
			.where(eq(userProfile.userId, event.locals.user.id));
		return { ok: true as const };
	},

	skip: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });
		await db
			.update(userProfile)
			.set({ tutorialCompletedAt: new Date() })
			.where(eq(userProfile.userId, event.locals.user.id));
		throw redirect(302, '/');
	}
};
