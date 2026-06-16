import type { User, Session } from 'better-auth/minimal';

// Subset of user_profile relevant for templates/hooks.
type UserProfileSummary = {
	role: string;
	institutionId: number | null;
	country: string | null;
	isAdmin: boolean;
	isVerified: boolean;
	uiLanguage: string;
	onboardedAt: Date | null;
	tutorialCompletedAt: Date | null;
};

declare global {
	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			profile?: UserProfileSummary;
		}
	}
}

export {};
