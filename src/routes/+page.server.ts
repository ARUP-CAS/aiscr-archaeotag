import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, roundSession, userProfile } from '$lib/server/db/schema';
import { and, eq, sql } from 'drizzle-orm';
import * as m from '$lib/paraglide/messages';

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (!event.locals.profile?.onboardedAt) return redirect(302, '/onboarding');

	const userId = event.locals.user.id;
	const today = new Date().toISOString().slice(0, 10);

	const [stats, profileRow, bestRandom, bestSpecialty, bestSpeed, todayRounds, dailyToday] =
		await Promise.all([
			// All-time correct/total (for "dosavadní skóre" line).
			db
				.select({
					total: sql<number>`count(*)::int`,
					correct: sql<number>`count(*) FILTER (WHERE ${answer.isCorrect} = true)::int`
				})
				.from(answer)
				.where(and(eq(answer.userId, userId), eq(answer.field, 'category')))
				.then((r) => r[0] ?? { total: 0, correct: 0 }),

			// Profile incl. streak.
			db
				.select({
					streakCount: userProfile.streakCount,
					streakLastDate: userProfile.streakLastDate
				})
				.from(userProfile)
				.where(eq(userProfile.userId, userId))
				.limit(1)
				.then((r) => r[0]),

			// Personal best — random/specialty/speed.
			db
				.select({ best: sql<number>`max(${roundSession.correctCount})::int` })
				.from(roundSession)
				.where(and(eq(roundSession.userId, userId), eq(roundSession.mode, 'random')))
				.then((r) => r[0]?.best ?? null),

			db
				.select({ best: sql<number>`max(${roundSession.correctCount})::int` })
				.from(roundSession)
				.where(and(eq(roundSession.userId, userId), eq(roundSession.mode, 'specialty')))
				.then((r) => r[0]?.best ?? null),

			db
				.select({ best: sql<number>`max(${roundSession.correctCount})::int` })
				.from(roundSession)
				.where(and(eq(roundSession.userId, userId), eq(roundSession.mode, 'speed')))
				.then((r) => r[0]?.best ?? null),

			// All today's rounds (for daily quests evaluation).
			db
				.select({
					mode: roundSession.mode,
					totalScored: roundSession.totalScored,
					correctCount: roundSession.correctCount
				})
				.from(roundSession)
				.where(
					and(eq(roundSession.userId, userId), sql`date(${roundSession.endedAt}) = ${today}::date`)
				),

			// Best daily-challenge attempt today.
			db
				.select({
					best: sql<number>`max(${roundSession.correctCount})::int`,
					totalScored: sql<number>`max(${roundSession.totalScored})::int`,
					attempts: sql<number>`count(*)::int`
				})
				.from(roundSession)
				.where(
					and(
						eq(roundSession.userId, userId),
						eq(roundSession.mode, 'daily'),
						sql`date(${roundSession.endedAt}) = ${today}::date`
					)
				)
				.then((r) => r[0] ?? { best: 0, totalScored: 0, attempts: 0 })
		]);

	// Streak — show 0 if last play wasn't today/yesterday (stale).
	let displayStreak = 0;
	if (profileRow?.streakLastDate) {
		const lastMs = new Date(profileRow.streakLastDate).getTime();
		const todayMs = new Date(today).getTime();
		const diffDays = Math.round((todayMs - lastMs) / 86_400_000);
		if (diffDays <= 1) displayStreak = profileRow.streakCount;
	}

	// Daily quests — computed from today's round_session rows.
	const playedAnyToday = todayRounds.length > 0;
	const playedLearnToday = todayRounds.some((r) => r.mode === 'learn');
	const hitAccuracyToday = todayRounds.some(
		(r) => r.totalScored > 0 && r.correctCount / r.totalScored >= 0.8
	);

	return {
		userName: event.locals.user.name,
		totals: stats,
		streak: displayStreak,
		dailyQuests: [
			{ id: 'play1', label: m.home_quest_play1(), done: playedAnyToday },
			{ id: 'learn', label: m.home_quest_learn(), done: playedLearnToday },
			{ id: 'acc80', label: m.home_quest_acc80(), done: hitAccuracyToday }
		],
		bestByMode: {
			random: bestRandom,
			specialty: bestSpecialty,
			speed: bestSpeed
		},
		dailyToday: {
			played: dailyToday.attempts > 0,
			correct: dailyToday.best ?? 0,
			total: dailyToday.totalScored ?? 0,
			attempts: dailyToday.attempts ?? 0
		}
	};
};
