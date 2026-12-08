import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer } from '$lib/server/db/schema';
import * as m from '$lib/paraglide/messages';
import { buildOptions, fetchPhotoById, pickPhoto } from '$lib/server/allocator';
import { attributionFor } from '$lib/license';

const NUM_OPTIONS = 3;

async function nextRound(userId: string) {
	const p = await pickPhoto({ userId, excludeSeen: true });
	if (!p) return null;
	const options = await buildOptions(p, NUM_OPTIONS);
	// Anti-cheat: the correct id is NOT sent to the client (it would let a player top the
	// competitive speed leaderboard). The `answer` action re-derives and returns isCorrect.
	return {
		photo: { id: p.id, rawUrl: `/api/photos/${p.id}/raw` },
		attribution: attributionFor(p, { hideTitle: true }),
		options
	};
}

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (!event.locals.profile?.onboardedAt) return redirect(302, '/onboarding');

	const round = await nextRound(event.locals.user.id);
	if (!round) return { exhausted: true as const };

	return { exhausted: false as const, durationMs: 60_000, round };
};

export const actions: Actions = {
	answer: async (event) => {
		if (!event.locals.user) return fail(401, { message: m.err_unauthorized() });

		const fd = await event.request.formData();
		const photoId = Number(fd.get('photoId'));
		const value = fd.get('value')?.toString() ?? '';
		const durationMs = Number(fd.get('durationMs')) || null;
		const distractorIds = fd.getAll('distractor').map((v) => v.toString());

		if (!Number.isInteger(photoId) || photoId <= 0) {
			return fail(400, { message: m.speed_err_invalid_photo() });
		}
		if (!value) return fail(400, { message: m.speed_err_missing_value() });
		// Bound/validate: a real category id (HES-######) or 'unknown'. Prevents arbitrary
		// text being written to the append-only answer log.
		if (value !== 'unknown' && !/^HES-\d{6}$/.test(value)) {
			return fail(400, { message: m.speed_err_missing_value() });
		}

		// Re-derive correct category from DB. Never trust client-submitted correctId.
		const current = await fetchPhotoById(photoId);
		if (!current) return fail(400, { message: m.speed_err_invalid_photo() });

		const isCorrect = value !== 'unknown' && value === current.categoryId;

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

		const next = await nextRound(event.locals.user.id);
		return { ok: true as const, isCorrect, next };
	}
};
