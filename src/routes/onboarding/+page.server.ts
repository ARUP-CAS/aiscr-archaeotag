import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { institution, photoCategory, userProfile } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { asc, eq, sql } from 'drizzle-orm';
import * as m from '$lib/paraglide/messages';
import { isCountryCode } from '$lib/countries';

const ROLES = ['bc_student', 'ma_student', 'phd_student', 'academic', 'professional', 'amateur'];

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');
	if (event.locals.profile?.onboardedAt) return redirect(302, '/');

	const [institutions, categories] = await Promise.all([
		db
			.select({
				id: institution.id,
				name: institution.name,
				shortName: institution.shortName,
				country: institution.country,
				nameNormalized: institution.nameNormalized
			})
			.from(institution)
			// Sort by the user-friendly short name when present, otherwise by full name.
			.orderBy(asc(sql`coalesce(${institution.shortName}, ${institution.name})`)),
		db
			.selectDistinct({
				categoryCs: photoCategory.categoryCs,
				categoryEn: photoCategory.categoryEn
			})
			.from(photoCategory)
			.where(eq(photoCategory.hasPhotos, true))
			.orderBy(asc(photoCategory.categoryCs))
	]);

	return {
		userName: event.locals.user.name,
		institutions,
		categories
	};
};

export const actions: Actions = {
	default: async (event) => {
		if (!event.locals.user) return fail(401, { message: m.err_unauthorized() });
		// Once onboarded, prevent silent clobber via raw POST. (Profile edits happen elsewhere.)
		if (event.locals.profile?.onboardedAt) {
			return redirect(302, '/');
		}

		const fd = await event.request.formData();
		const nickname = fd.get('nickname')?.toString().trim() ?? '';
		const role = fd.get('role')?.toString() ?? '';
		const institutionIdRaw = fd.get('institutionId')?.toString() ?? '';
		const institutionOther = fd.get('institutionOther')?.toString().trim().slice(0, 200) || null;
		const countryRaw = fd.get('country')?.toString().toUpperCase() ?? '';
		const country = isCountryCode(countryRaw) ? countryRaw : null;
		// Cap array count and per-element length so a crafted POST can't bloat the profile row
		// (and every later specialty-mode query that reads interestsCategories).
		const boundList = (vals: FormDataEntryValue[]) =>
			vals.map((v) => v.toString().slice(0, 64)).slice(0, 40);
		const interestsCategories = boundList(fd.getAll('interestsCategory'));
		const interestsPeriods = boundList(fd.getAll('interestsPeriod'));

		if (nickname.length < 2 || nickname.length > 30) {
			return fail(400, { message: m.onb_err_nickname_length() });
		}
		if (!ROLES.includes(role)) {
			return fail(400, { message: m.onb_err_role_required() });
		}
		const institutionId =
			institutionIdRaw && institutionIdRaw !== '' ? Number(institutionIdRaw) : null;
		if (institutionIdRaw && !Number.isInteger(institutionId)) {
			return fail(400, { message: m.onb_err_invalid_institution() });
		}

		// Overwrite user.name with the nickname so any real name from Google OAuth is purged
		// — GDPR data minimisation. From here on, user.name = nickname.
		await db.update(user).set({ name: nickname }).where(eq(user.id, event.locals.user.id));

		await db
			.insert(userProfile)
			.values({
				userId: event.locals.user.id,
				role,
				institutionId,
				institutionOther,
				country,
				interestsCategories,
				interestsPeriods,
				onboardedAt: new Date()
			})
			.onConflictDoUpdate({
				target: userProfile.userId,
				set: {
					role,
					institutionId,
					institutionOther,
					country,
					interestsCategories,
					interestsPeriods,
					onboardedAt: new Date()
				}
			});

		return redirect(302, '/');
	}
};
