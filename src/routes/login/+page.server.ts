import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { auth } from '$lib/server/auth';
import { APIError } from 'better-auth/api';
import * as m from '$lib/paraglide/messages';

export const load: PageServerLoad = (event) => {
	if (event.locals.user) {
		return redirect(302, '/');
	}
	return {};
};

export const actions: Actions = {
	signInEmail: async (event) => {
		const formData = await event.request.formData();
		const email = formData.get('email')?.toString() ?? '';
		const password = formData.get('password')?.toString() ?? '';

		try {
			await auth.api.signInEmail({
				body: { email, password },
				headers: event.request.headers
			});
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { message: error.message || m.login_err_signin_failed(), email });
			}
			return fail(500, { message: m.err_unexpected(), email });
		}

		return redirect(302, '/');
	},
	signInGoogle: async (event) => {
		let url: string | undefined;
		try {
			const result = await auth.api.signInSocial({
				body: { provider: 'google', callbackURL: '/' },
				headers: event.request.headers
			});
			url = result.url;
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { message: error.message || m.login_err_google_failed() });
			}
			throw error;
		}
		if (!url) {
			return fail(500, { message: m.login_err_google_misconfigured() });
		}
		return redirect(302, url);
	}
};
