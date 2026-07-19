import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { auth } from '$lib/server/auth';
import { APIError } from 'better-auth/api';
import { checkRateLimit } from '$lib/server/rateLimit';
import * as m from '$lib/paraglide/messages';

export const load: PageServerLoad = (event) => {
	if (event.locals.user) {
		return redirect(302, '/');
	}
	return {};
};

export const actions: Actions = {
	signUpEmail: async (event) => {
		const formData = await event.request.formData();
		// Field is labelled "Přezdívka" but better-auth expects `name` — we store the nickname there.
		const name = formData.get('name')?.toString().trim() ?? '';
		const email = formData.get('email')?.toString() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const agreed = formData.get('agreed')?.toString() === 'on';

		if (!agreed) {
			return fail(400, {
				message: m.signup_err_consent_required(),
				name,
				email
			});
		}
		if (name.length < 2 || name.length > 30) {
			return fail(400, { message: m.signup_err_nickname_length(), name, email });
		}

		// Form actions call auth.api.* directly, bypassing better-auth's HTTP-router rate
		// limiter. Throttle account creation here to stop signup spam / email enumeration.
		const ip = event.getClientAddress();
		const withinLimit =
			checkRateLimit(`signup-ip:${ip}`, { max: 5, windowMs: 60_000 }) &&
			checkRateLimit(`signup-email:${email.toLowerCase()}`, { max: 3, windowMs: 60_000 });
		if (!withinLimit) {
			return fail(429, { message: m.signup_err_failed(), name, email });
		}

		try {
			await auth.api.signUpEmail({
				body: { name, email, password },
				headers: event.request.headers
			});
		} catch (error) {
			// Never surface better-auth's raw message to the client — its "user already exists"
			// text enables account enumeration. Return a generic failure; log detail server-side.
			if (error instanceof APIError) {
				console.error('signup failed:', error.status, error.message);
				return fail(400, { message: m.signup_err_failed(), name, email });
			}
			console.error('signup unexpected error:', error);
			return fail(500, { message: m.err_unexpected(), name, email });
		}

		return redirect(302, '/');
	},
	signInGoogle: async (event) => {
		const formData = await event.request.formData();
		if (formData.get('agreed')?.toString() !== 'on') {
			return fail(400, { message: m.signup_err_consent_required() });
		}
		let url: string | undefined;
		try {
			const result = await auth.api.signInSocial({
				body: { provider: 'google', callbackURL: '/' },
				headers: event.request.headers
			});
			url = result.url;
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { message: error.message || m.signup_err_google_failed() });
			}
			throw error;
		}
		if (!url) {
			return fail(500, { message: m.signup_err_google_misconfigured() });
		}
		return redirect(302, url);
	}
};
