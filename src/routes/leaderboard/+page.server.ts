import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { answer, institution, roundSession, userProfile } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { getLocale } from '$lib/paraglide/runtime';
import { countryName } from '$lib/countries';

const METRICS = ['accuracy', 'contribution', 'speed'] as const;
const SCOPES = ['global', 'country', 'institution'] as const;
type Metric = (typeof METRICS)[number];
type Scope = (typeof SCOPES)[number];

export type LeaderboardRow = {
	userId: string | null;
	name: string;
	country: string | null;
	primary: number;
	secondary: number | null;
};

// A player's effective country: their profile country, falling back to their institution's.
const effectiveCountry = sql<string | null>`coalesce(${userProfile.country}, ${institution.country})`;

export const load: PageServerLoad = async (event) => {
	if (!event.locals.user) return redirect(302, '/login');

	const metricParam = event.url.searchParams.get('metric') ?? 'accuracy';
	const scopeParam = event.url.searchParams.get('scope') ?? 'global';
	const metric: Metric = (METRICS as readonly string[]).includes(metricParam)
		? (metricParam as Metric)
		: 'accuracy';
	const scope: Scope = (SCOPES as readonly string[]).includes(scopeParam)
		? (scopeParam as Scope)
		: 'global';

	const myInstitutionId = event.locals.profile?.institutionId ?? null;

	// Resolve my institution (for the tab label) and my country (profile, falling back to the
	// institution's country).
	let myInstitution: { id: number; name: string; shortName: string | null } | null = null;
	let myCountry: string | null = event.locals.profile?.country ?? null;
	if (myInstitutionId) {
		const [inst] = await db
			.select({
				id: institution.id,
				name: institution.name,
				nameEn: institution.nameEn,
				shortName: institution.shortName,
				country: institution.country
			})
			.from(institution)
			.where(eq(institution.id, myInstitutionId))
			.limit(1);
		if (inst) {
			myInstitution = {
				id: inst.id,
				name: getLocale() === 'cs' ? inst.name : (inst.nameEn ?? inst.name),
				shortName: inst.shortName
			};
			if (!myCountry) myCountry = inst.country;
		}
	}

	// Scope condition. Country matches the player's effective country (profile or institution),
	// so users whose profile country is unset but who picked an institution still show up.
	const scopeCond: SQL =
		scope === 'institution'
			? myInstitutionId != null
				? sql`${userProfile.institutionId} = ${myInstitutionId}`
				: sql`false`
			: scope === 'country'
				? myCountry
					? sql`${effectiveCountry} = ${myCountry}`
					: sql`false`
				: sql`true`;

	let rows: LeaderboardRow[];

	if (metric === 'contribution') {
		// How much someone helped annotate: count of attribute answers (everything except the
		// category gold). Measures annotation quantity, separate from accuracy.
		rows = await db
			.select({
				userId: answer.userId,
				name: user.name,
				country: effectiveCountry,
				primary: sql<number>`count(*)::int`,
				secondary: sql<number | null>`null`
			})
			.from(answer)
			.innerJoin(user, eq(user.id, answer.userId))
			.leftJoin(userProfile, eq(userProfile.userId, answer.userId))
			.leftJoin(institution, eq(institution.id, userProfile.institutionId))
			.where(and(sql`${answer.field} <> 'category'`, scopeCond))
			.groupBy(answer.userId, user.name, userProfile.country, institution.country)
			.having(sql`count(*) >= 1`)
			.orderBy(sql`count(*) DESC`)
			.limit(50);
	} else if (metric === 'speed') {
		// Best speed-round score (max correct in the fixed 60s window).
		rows = await db
			.select({
				userId: roundSession.userId,
				name: user.name,
				country: effectiveCountry,
				primary: sql<number>`max(${roundSession.correctCount})::int`,
				secondary: sql<number | null>`count(*)::int`
			})
			.from(roundSession)
			.innerJoin(user, eq(user.id, roundSession.userId))
			.leftJoin(userProfile, eq(userProfile.userId, roundSession.userId))
			.leftJoin(institution, eq(institution.id, userProfile.institutionId))
			.where(and(sql`${roundSession.mode} = 'speed'`, scopeCond))
			.groupBy(roundSession.userId, user.name, userProfile.country, institution.country)
			.having(sql`count(*) >= 1`)
			.orderBy(sql`max(${roundSession.correctCount}) DESC`, sql`count(*) DESC`)
			.limit(50);
	} else {
		// accuracy — correct category guesses (the original board).
		rows = await db
			.select({
				userId: answer.userId,
				name: user.name,
				country: effectiveCountry,
				primary: sql<number>`count(*) FILTER (WHERE ${answer.isCorrect} = true)::int`,
				secondary: sql<number | null>`count(*)::int`
			})
			.from(answer)
			.innerJoin(user, eq(user.id, answer.userId))
			.leftJoin(userProfile, eq(userProfile.userId, answer.userId))
			.leftJoin(institution, eq(institution.id, userProfile.institutionId))
			.where(and(sql`${answer.field} = 'category'`, scopeCond))
			.groupBy(answer.userId, user.name, userProfile.country, institution.country)
			.having(sql`count(*) >= 1`)
			.orderBy(
				sql`count(*) FILTER (WHERE ${answer.isCorrect} = true) DESC`,
				sql`count(*) DESC`
			)
			.limit(50);
	}

	return {
		me: event.locals.user?.id ?? null,
		metric,
		scope,
		myInstitution,
		myCountry,
		myCountryName: myCountry ? countryName(myCountry, getLocale()) : null,
		rows
	};
};
