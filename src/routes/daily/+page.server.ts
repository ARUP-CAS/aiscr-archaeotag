import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import {
	answer,
	dailyChallenge,
	dailyChallengePhoto,
	photo,
	photoCategory,
	roundSession,
	userProfile
} from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { buildOptions } from '$lib/server/allocator';
import { attributionFor, type Attribution } from '$lib/license';

const ROUND_SIZE = 10;
const NUM_OPTIONS = 3;

type DailyPhoto = {
	id: number;
	rawUrl: string;
	attribution: Attribution;
	options: { id: string; term: string }[];
};

async function ensureTodayChallenge(today: string): Promise<{ id: number }> {
	// Already exists?
	const [existing] = await db
		.select({ id: dailyChallenge.id })
		.from(dailyChallenge)
		.where(eq(dailyChallenge.challengeDate, today))
		.limit(1);
	if (existing) return existing;

	// Insert challenge — conflict-safe.
	const inserted = await db
		.insert(dailyChallenge)
		.values({ challengeDate: today })
		.onConflictDoNothing({ target: dailyChallenge.challengeDate })
		.returning({ id: dailyChallenge.id });

	const challenge =
		inserted[0] ??
		(
			await db
				.select({ id: dailyChallenge.id })
				.from(dailyChallenge)
				.where(eq(dailyChallenge.challengeDate, today))
				.limit(1)
		)[0];

	// Already populated? (happens if another request already added photos)
	const hasPhotos = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(dailyChallengePhoto)
		.where(eq(dailyChallengePhoto.challengeId, challenge.id));
	if ((hasPhotos[0]?.count ?? 0) >= ROUND_SIZE) return challenge;

	// Pick 10 random non-excluded photos.
	const picks = await db
		.select({ id: photo.id })
		.from(photo)
		.where(eq(photo.isExcluded, false))
		.orderBy(sql`random()`)
		.limit(ROUND_SIZE);

	if (picks.length > 0) {
		await db
			.insert(dailyChallengePhoto)
			.values(picks.map((p, i) => ({ challengeId: challenge.id, photoId: p.id, position: i })))
			.onConflictDoNothing();
	}

	return challenge;
}

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (!event.locals.profile?.onboardedAt) return redirect(302, '/onboarding');

	const today = new Date().toISOString().slice(0, 10);
	const challenge = await ensureTodayChallenge(today);
	const userId = event.locals.user.id;

	// Get the 10 photos in order with category info.
	const rows = await db
		.select({
			id: photo.id,
			categoryId: photo.categoryId,
			termCs: photoCategory.termCs,
			termEn: photoCategory.termEn,
			categoryCs: photoCategory.categoryCs,
			position: dailyChallengePhoto.position,
			provider: photo.provider,
			recordId: photo.recordId,
			sourceUrl: photo.sourceUrl,
			attributionAuthor: photo.attributionAuthor,
			attributionTitle: photo.attributionTitle
		})
		.from(dailyChallengePhoto)
		.innerJoin(photo, eq(photo.id, dailyChallengePhoto.photoId))
		.innerJoin(photoCategory, eq(photoCategory.id, photo.categoryId))
		.where(eq(dailyChallengePhoto.challengeId, challenge.id))
		.orderBy(asc(dailyChallengePhoto.position));

	const dailyPhotos: DailyPhoto[] = [];
	for (const r of rows) {
		const options = await buildOptions(
			{ categoryId: r.categoryId, categoryCs: r.categoryCs, termCs: r.termCs, termEn: r.termEn },
			NUM_OPTIONS
		);
		// Anti-cheat: no correct id sent to the client — the `answer` action returns isCorrect.
		dailyPhotos.push({
			id: r.id,
			rawUrl: `/api/photos/${r.id}/raw`,
			attribution: attributionFor(r, { hideTitle: true }),
			options
		});
	}

	// Has the user already finished today?
	const myCompletions = await db
		.select({
			id: roundSession.id,
			correctCount: roundSession.correctCount,
			totalScored: roundSession.totalScored,
			endedAt: roundSession.endedAt
		})
		.from(roundSession)
		.where(and(eq(roundSession.userId, userId), eq(roundSession.dailyChallengeId, challenge.id)))
		.orderBy(sql`${roundSession.correctCount} DESC, ${roundSession.endedAt} ASC`);

	const myBest = myCompletions[0] ?? null;

	// Today's leaderboard (best attempt per user).
	const lbRows = await db
		.select({
			userId: roundSession.userId,
			name: user.name,
			institutionShort: userProfile.institutionId, // for join, replaced below
			correct: sql<number>`max(${roundSession.correctCount})::int`,
			total: sql<number>`max(${roundSession.totalScored})::int`
		})
		.from(roundSession)
		.innerJoin(user, eq(user.id, roundSession.userId))
		.leftJoin(userProfile, eq(userProfile.userId, roundSession.userId))
		.where(eq(roundSession.dailyChallengeId, challenge.id))
		.groupBy(roundSession.userId, user.name, userProfile.institutionId)
		.orderBy(sql`max(${roundSession.correctCount}) DESC`)
		.limit(20);

	return {
		challenge: { id: challenge.id, date: today },
		photos: dailyPhotos,
		myBest: myBest
			? {
					correctCount: myBest.correctCount,
					totalScored: myBest.totalScored,
					attempts: myCompletions.length
				}
			: null,
		leaderboard: lbRows.map((r, i) => ({
			userId: r.userId,
			name: r.name,
			correct: r.correct,
			total: r.total,
			rank: i + 1
		})),
		me: userId
	};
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

		// #9: verify this photo is part of today's challenge AND #10: derive correctId from DB.
		const today = new Date().toISOString().slice(0, 10);
		const [photoRow] = await db
			.select({ categoryId: photo.categoryId })
			.from(photo)
			.innerJoin(dailyChallengePhoto, eq(dailyChallengePhoto.photoId, photo.id))
			.innerJoin(dailyChallenge, eq(dailyChallenge.id, dailyChallengePhoto.challengeId))
			.where(
				and(
					eq(photo.id, photoId),
					eq(photo.isExcluded, false),
					eq(dailyChallenge.challengeDate, today)
				)
			)
			.limit(1);
		if (!photoRow) {
			return fail(400, { message: "Photo is not part of today's daily challenge" });
		}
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

		const fd = await event.request.formData();
		const challengeId = Number(fd.get('challengeId'));
		if (!Number.isInteger(challengeId) || challengeId <= 0) {
			return fail(400, { message: 'Invalid challenge' });
		}

		const userId = event.locals.user.id;

		// Verify this challenge is today's (don't let users finalize past challenges fresh).
		const today = new Date().toISOString().slice(0, 10);
		const [challenge] = await db
			.select({ id: dailyChallenge.id })
			.from(dailyChallenge)
			.where(and(eq(dailyChallenge.id, challengeId), eq(dailyChallenge.challengeDate, today)))
			.limit(1);
		if (!challenge) return fail(400, { message: "Challenge is not today's" });

		// Get the challenge's photo IDs.
		const challengePhotos = await db
			.select({ photoId: dailyChallengePhoto.photoId })
			.from(dailyChallengePhoto)
			.where(eq(dailyChallengePhoto.challengeId, challengeId));
		const photoIds = challengePhotos.map((p) => p.photoId);

		// #8: derive summary from the user's latest answers on those exact photos.
		// limit = challenge size; ORDER BY id DESC picks the latest attempt's answers.
		const recent =
			photoIds.length > 0
				? await db
						.select({ value: answer.value, isCorrect: answer.isCorrect })
						.from(answer)
						.where(
							and(
								eq(answer.userId, userId),
								eq(answer.field, 'category'),
								inArray(answer.photoId, photoIds)
							)
						)
						.orderBy(sql`${answer.id} DESC`)
						.limit(photoIds.length)
				: [];

		const unknownCount = recent.filter((r) => r.value === 'unknown').length;
		const totalScored = recent.length - unknownCount;
		const correctCount = recent.filter((r) => r.isCorrect === true).length;
		const photosCompleted = recent.length;

		await db.insert(roundSession).values({
			userId,
			mode: 'daily',
			photosCompleted,
			totalScored,
			correctCount,
			unknownCount,
			dailyChallengeId: challengeId
		});

		// Also update streak (same logic as /play finishRound).
		const [profileRow] = await db
			.select({
				streakCount: userProfile.streakCount,
				streakLastDate: userProfile.streakLastDate
			})
			.from(userProfile)
			.where(eq(userProfile.userId, userId))
			.limit(1);

		let newStreak = 1;
		if (profileRow?.streakLastDate) {
			const lastMs = new Date(profileRow.streakLastDate).getTime();
			const todayMs = new Date(today).getTime();
			const diffDays = Math.round((todayMs - lastMs) / 86_400_000);
			if (diffDays <= 0) newStreak = profileRow.streakCount;
			else if (diffDays === 1) newStreak = (profileRow.streakCount ?? 0) + 1;
			else newStreak = 1;
		}
		await db
			.update(userProfile)
			.set({ streakCount: newStreak, streakLastDate: today })
			.where(eq(userProfile.userId, userId));

		return { ok: true as const };
	}
};
