/** URL-safe slug of a Czech category name. Idempotent. Used in /encyclopedia. */
export function slugifyCategory(s: string): string {
	return s
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}
