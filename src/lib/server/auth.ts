import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { env } from '$env/dynamic/private';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';

// Fail fast — these are required for session integrity and OAuth.
if (!env.ORIGIN) throw new Error('ORIGIN is not set');
if (!env.BETTER_AUTH_SECRET) throw new Error('BETTER_AUTH_SECRET is not set');
if (env.BETTER_AUTH_SECRET.length < 32) {
	throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');
}

/**
 * Belt-and-braces sign-out: ask better-auth to invalidate the session, then explicitly
 * delete every better-auth cookie. Robust to plugin misconfiguration / cookie-name drift.
 */
export async function fullSignOut(event: {
	request: Request;
	cookies: { getAll(): { name: string }[]; delete(name: string, opts: { path: string }): void };
}) {
	try {
		await auth.api.signOut({ headers: event.request.headers });
	} catch {
		// Server-side session may already be gone; we still want to clear the cookie below.
	}
	for (const cookie of event.cookies.getAll()) {
		if (cookie.name.includes('better-auth') || cookie.name.includes('session_token')) {
			event.cookies.delete(cookie.name, { path: '/' });
		}
	}
}

export const auth = betterAuth({
	baseURL: env.ORIGIN,
	secret: env.BETTER_AUTH_SECRET,
	// Restrict allowed callback/redirect origins to prevent open redirect via OAuth.
	trustedOrigins: [env.ORIGIN],
	database: drizzleAdapter(db, { provider: 'pg' }),
	emailAndPassword: { enabled: true },
	// In-memory sliding window (default storage). better-auth only enables this in production
	// by default; keep it conservative so normal use is never blocked. Auth endpoints get a
	// stricter custom rule to slow credential-stuffing / signup spam.
	rateLimit: {
		enabled: true,
		window: 60,
		max: 20,
		customRules: {
			'/sign-in/email': { window: 60, max: 5 },
			'/sign-up/email': { window: 60, max: 5 },
			'/forget-password': { window: 60, max: 5 },
			'/reset-password': { window: 60, max: 5 }
		}
	},
	socialProviders: {
		google: {
			clientId: env.GOOGLE_CLIENT_ID ?? '',
			clientSecret: env.GOOGLE_CLIENT_SECRET ?? ''
		}
	},
	plugins: [
		sveltekitCookies(getRequestEvent) // make sure this is the last plugin in the array
	]
});
