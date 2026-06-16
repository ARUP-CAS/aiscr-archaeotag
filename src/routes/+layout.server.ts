import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user ? { id: locals.user.id, name: locals.user.name } : null,
		onboarded: Boolean(locals.profile?.onboardedAt),
		tutorialDone: Boolean(locals.profile?.tutorialCompletedAt),
		isAdmin: Boolean(locals.profile?.isAdmin)
	};
};
