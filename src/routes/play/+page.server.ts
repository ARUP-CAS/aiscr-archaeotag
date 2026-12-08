import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, favorite, photo, roundSession, userProfile } from '$lib/server/db/schema';
import { and, eq, gte, ne, sql } from 'drizzle-orm';
import {
	FIELD_META,
	followUpsForRole,
	isValidAnswer,
	localizeField,
	preQuestions
} from '$lib/fieldQuestions';
import { pickTerm, pickCategory } from '$lib/locale';
import { attributionFor } from '$lib/license';
import {
	buildOptions,
	fetchPhotoById,
	isSeen,
	pickPhoto,
	type PhotoRow
} from '$lib/server/allocator';

const NUM_OPTIONS = 3; // 1 correct + 2 distractors (kept low for faster decisions / less cognitive load)
const ALLOWED_MODES = new Set(['random', 'specialty', 'learn'] as const);
type Mode = 'random' | 'specialty' | 'learn';
const ALLOWED_FIELDS = new Set(['category', ...Object.keys(FIELD_META)]);

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (!event.locals.profile?.onboardedAt) return redirect(302, '/onboarding');

	const userId = event.locals.user.id;
	const requestedMode = event.url.searchParams.get('mode') ?? 'random';
	const mode: Mode = ALLOWED_MODES.has(requestedMode as Mode) ? (requestedMode as Mode) : 'random';
	const isLearn = mode === 'learn';

	const [profileRow] = await db
		.select({
			nextPhotoId: userProfile.nextPhotoId,
			interestsCategories: userProfile.interestsCategories
		})
		.from(userProfile)
		.where(eq(userProfile.userId, userId))
		.limit(1);

	const interests = mode === 'specialty' ? (profileRow?.interestsCategories ?? []) : undefined;
	const pickOpts = { userId, excludeSeen: !isLearn, interests };

	// Prefer the pre-picked "next" (so the prefetched image matches), if still valid/unseen.
	let current: PhotoRow | null = null;
	if (!isLearn && profileRow?.nextPhotoId && !(await isSeen(userId, profileRow.nextPhotoId))) {
		current = await fetchPhotoById(profileRow.nextPhotoId);
	}
	if (!current) current = await pickPhoto(pickOpts);
	if (!current) {
		await db.update(userProfile).set({ nextPhotoId: null }).where(eq(userProfile.userId, userId));
		return { exhausted: true as const, mode };
	}

	// Pre-pick a new "next" for prefetch. For learn mode we don't persist (allows repeats).
	const nextCandidate = await pickPhoto({ ...pickOpts, excludeId: current.id });
	if (!isLearn) {
		await db
			.update(userProfile)
			.set({ nextPhotoId: nextCandidate?.id ?? null })
			.where(eq(userProfile.userId, userId));
	}

	const options = await buildOptions(current, NUM_OPTIONS);

	// Favorite state for current photo.
	const fav = await db
		.select({ photoId: favorite.photoId })
		.from(favorite)
		.where(and(eq(favorite.userId, userId), eq(favorite.photoId, current.id)))
		.limit(1);

	// For learn mode, also fetch sample photos for the reveal panel.
	let samples: { id: number; rawUrl: string }[] = [];
	if (isLearn) {
		const sampleRows = await db
			.select({ id: photo.id })
			.from(photo)
			.where(and(eq(photo.categoryId, current.categoryId), ne(photo.id, current.id)))
			.orderBy(sql`random()`)
			.limit(3);
		samples = sampleRows.map((s) => ({ id: s.id, rawUrl: `/api/photos/${s.id}/raw` }));
	}

	// Pre-category questions (asked before the category, role-independent) and role-based
	// follow-ups (asked after). Localize so the client renders ready-to-show strings.
	const preQs = (isLearn ? [] : preQuestions()).map(localizeField);
	const followUps = (isLearn ? [] : followUpsForRole(event.locals.profile?.role)).map(
		localizeField
	);

	return {
		exhausted: false as const,
		mode,
		photo: { id: current.id, rawUrl: `/api/photos/${current.id}/raw` },
		attribution: attributionFor(current, { hideTitle: !isLearn }),
		// Anti-cheat: scored modes do NOT receive the correct answer up front (it would let a
		// player read it from devtools and game the leaderboard). It's revealed by the `answer`
		// action's response. Learn mode is unscored, so it gets `correct` for local evaluation.
		correct: isLearn
			? { id: current.categoryId, term: pickTerm(current), category: pickCategory(current) }
			: null,
		options,
		isFavorite: fav.length > 0,
		nextPhotoUrl: nextCandidate ? `/api/photos/${nextCandidate.id}/raw` : null,
		learnSamples: samples,
		preQuestions: preQs,
		followUps
	};
};

export const actions: Actions = {
	answer: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });

		const fd = await event.request.formData();
		const photoIdRaw = fd.get('photoId')?.toString() ?? '';
		const field = fd.get('field')?.toString() ?? '';
		const value = fd.get('value')?.toString() ?? '';
		const durationMsRaw = fd.get('durationMs')?.toString() ?? '0';
		const distractorIds = fd.getAll('distractor').map((v) => v.toString());

		const photoId = Number(photoIdRaw);
		if (!Number.isInteger(photoId) || photoId <= 0) {
			return fail(400, { message: 'Invalid photoId' });
		}
		if (!ALLOWED_FIELDS.has(field)) return fail(400, { message: 'Invalid field' });
		if (!value) return fail(400, { message: 'Missing value' });

		// Re-derive the correct category server-side. Never trust client-submitted correctId.
		const current = await fetchPhotoById(photoId);
		if (!current) return fail(400, { message: 'Invalid photoId' });
		const correctId = current.categoryId;

		let isCorrect: boolean | null = null;
		let wasGold = false;
		const confidence: number | null = null;

		if (field === 'category') {
			// Bound/validate the stored value: a real category id (HES-######) or 'unknown'.
			// Prevents arbitrary text being written to the append-only answer log and shown
			// to other users on the photo page.
			if (value !== 'unknown' && !/^HES-\d{6}$/.test(value)) {
				return fail(400, { message: 'Invalid category value' });
			}
			wasGold = true;
			isCorrect = value !== 'unknown' && value === correctId;
		} else {
			// All other fields are validated against FIELD_META (binary or enum).
			if (!isValidAnswer(field, value)) {
				return fail(400, { message: `Invalid value for ${field}` });
			}
		}

		await db.insert(answer).values({
			userId: event.locals.user.id,
			photoId,
			field,
			value,
			isCorrect,
			wasGold,
			confidence,
			distractors: distractorIds.length > 0 ? distractorIds : null,
			durationMs: Number(durationMsRaw) || null
		});

		// For category, reveal the correct term/category (server-derived, not pre-sent) + 3 examples.
		if (field === 'category') {
			const samples = await db
				.select({ id: photo.id })
				.from(photo)
				.where(and(eq(photo.categoryId, correctId), ne(photo.id, photoId)))
				.orderBy(sql`random()`)
				.limit(3);

			return {
				ok: true as const,
				field: 'category' as const,
				isCorrect,
				isUnknown: value === 'unknown',
				correctTerm: pickTerm(current),
				correctCategory: pickCategory(current),
				samples: samples.map((s) => ({ id: s.id, rawUrl: `/api/photos/${s.id}/raw` }))
			};
		}

		return { ok: true as const, field: field as 'type' };
	},

	toggleFavorite: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });
		const fd = await event.request.formData();
		const photoId = Number(fd.get('photoId')?.toString() ?? '');
		if (!Number.isInteger(photoId) || photoId <= 0) {
			return fail(400, { message: 'Invalid photoId' });
		}

		const existing = await db
			.select({ photoId: favorite.photoId })
			.from(favorite)
			.where(and(eq(favorite.userId, event.locals.user.id), eq(favorite.photoId, photoId)))
			.limit(1);

		if (existing.length > 0) {
			await db
				.delete(favorite)
				.where(and(eq(favorite.userId, event.locals.user.id), eq(favorite.photoId, photoId)));
			return { favorited: false as const };
		}
		await db.insert(favorite).values({ userId: event.locals.user.id, photoId });
		return { favorited: true as const };
	},

	finishRound: async (event) => {
		if (!event.locals.user) return fail(401, { message: 'Unauthorized' });

		const fd = await event.request.formData();
		const requestedMode = fd.get('mode')?.toString() ?? 'random';
		const isSpeedMode = requestedMode === 'speed';
		const mode = isSpeedMode
			? 'speed'
			: ALLOWED_MODES.has(requestedMode as Mode)
				? (requestedMode as Mode)
				: 'random';
		const claimedPhotos = Math.max(0, Math.min(200, Number(fd.get('photosCompleted')) || 0));
		const userId = event.locals.user.id;

		// #8: derive round summary from the answer table, NOT from client-submitted counts.
		// Learn mode is special — it doesn't save answers, so just bound the client count.
		let photosCompleted: number;
		let totalScored = 0;
		let correctCount = 0;
		let unknownCount = 0;

		if (mode === 'learn') {
			photosCompleted = Math.min(claimedPhotos, 50);
		} else {
			let recent: { value: string; isCorrect: boolean | null }[] = [];
			if (isSpeedMode) {
				const since = new Date(Date.now() - 70_000);
				recent = await db
					.select({ value: answer.value, isCorrect: answer.isCorrect })
					.from(answer)
					.where(
						and(
							eq(answer.userId, userId),
							eq(answer.field, 'category'),
							// gte() maps the Date through the column type; a raw sql`` template would send
							// Date.toString() ("Tue Dec 08 2026 … GMT+0000 (…)"), which Postgres rejects (#4).
							gte(answer.createdAt, since)
						)
					);
			} else if (claimedPhotos > 0) {
				recent = await db
					.select({ value: answer.value, isCorrect: answer.isCorrect })
					.from(answer)
					.where(and(eq(answer.userId, userId), eq(answer.field, 'category')))
					.orderBy(sql`${answer.id} DESC`)
					.limit(claimedPhotos);
			}
			unknownCount = recent.filter((r) => r.value === 'unknown').length;
			totalScored = recent.length - unknownCount;
			correctCount = recent.filter((r) => r.isCorrect === true).length;
			photosCompleted = recent.length;
		}

		// Log the round (server-derived counts).
		await db.insert(roundSession).values({
			userId,
			mode,
			photosCompleted,
			totalScored,
			correctCount,
			unknownCount
		});

		// Update the streak atomically in a single statement (no read-modify-write race).
		// "Today" is UTC to match the rest of the app. Yesterday → +1, gap → reset to 1.
		const [row] = await db.execute<{ streak_count: number }>(sql`
			UPDATE user_profile SET
				streak_count = CASE
					WHEN streak_last_date = (now() AT TIME ZONE 'utc')::date THEN streak_count
					WHEN streak_last_date = ((now() AT TIME ZONE 'utc')::date - 1) THEN streak_count + 1
					ELSE 1
				END,
				streak_last_date = (now() AT TIME ZONE 'utc')::date
			WHERE user_id = ${userId}
			RETURNING streak_count
		`);

		return { ok: true as const, streak: row?.streak_count ?? 1 };
	}
};
