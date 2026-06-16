import { sequence } from '@sveltejs/kit/hooks';
import { building } from '$app/environment';
import { auth } from '$lib/server/auth';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { redirect, type Handle } from '@sveltejs/kit';
import { getTextDirection } from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { db } from '$lib/server/db';
import { userProfile } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

// Page-redirect guard skips these. API endpoints handle their own auth (return 401, not HTML redirect).
const PUBLIC_PREFIXES = ['/login', '/signup', '/about', '/privacy', '/terms', '/api'];
const ONBOARDING_PATH = '/onboarding';
const TUTORIAL_PATH = '/tutorial';

const isPublicPath = (pathname: string) =>
	PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		});
	});

const handleBetterAuth: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });
	const pathname = event.url.pathname;
	const isPublic = isPublicPath(pathname);

	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;

		// Load profile (skip lookup for public paths/API to keep them cheap).
		if (!isPublic || pathname === ONBOARDING_PATH || pathname === TUTORIAL_PATH) {
			const rows = await db
				.select({
					role: userProfile.role,
					institutionId: userProfile.institutionId,
					country: userProfile.country,
					isAdmin: userProfile.isAdmin,
					isVerified: userProfile.isVerified,
					uiLanguage: userProfile.uiLanguage,
					onboardedAt: userProfile.onboardedAt,
					tutorialCompletedAt: userProfile.tutorialCompletedAt
				})
				.from(userProfile)
				.where(eq(userProfile.userId, session.user.id))
				.limit(1);
			if (rows[0]) event.locals.profile = rows[0];
		}
	}

	if (!session && !isPublic) {
		// Bare-domain landing: unauthenticated visitors get the About page (trust signal).
		// Other protected paths still go to /login.
		return redirect(302, pathname === '/' ? '/about' : '/login');
	}

	// Force onboarding for authenticated users without a complete profile.
	if (
		session &&
		!event.locals.profile?.onboardedAt &&
		!isPublic &&
		pathname !== ONBOARDING_PATH
	) {
		return redirect(302, ONBOARDING_PATH);
	}

	// After onboarding, force tutorial once. /encyclopedia is allowed (it's harmless to browse).
	if (
		session &&
		event.locals.profile?.onboardedAt &&
		!event.locals.profile?.tutorialCompletedAt &&
		!isPublic &&
		pathname !== TUTORIAL_PATH &&
		pathname !== ONBOARDING_PATH
	) {
		return redirect(302, TUTORIAL_PATH);
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = sequence(handleParaglide, handleBetterAuth);
