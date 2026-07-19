/**
 * Institution name helpers — shared by server (dedup on create) and client (live "did you
 * mean…?" suggestions). Keep both sides using the SAME normalization so dedup is consistent.
 */

/** Diacritics-stripped, lowercased, punctuation→space, whitespace-collapsed. */
export function normalizeInstitutionName(s: string): string {
	return s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '') // strip combining diacritics
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
		.replace(/\s+/g, ' ');
}

export type InstitutionLite = {
	id: number;
	name: string;
	shortName?: string | null;
	country: string;
	nameNormalized?: string | null;
};

/**
 * Fuzzy suggestions for a typed institution name within an already-country-filtered list.
 * Used to nudge "this institution already exists — did you mean it?" before creating a dupe.
 */
export function suggestInstitutions(
	query: string,
	list: InstitutionLite[],
	limit = 3
): InstitutionLite[] {
	const q = normalizeInstitutionName(query);
	if (q.length < 2) return [];
	const qTokens = q.split(' ').filter((t) => t.length >= 3);

	return list
		.map((i) => {
			const n = i.nameNormalized || normalizeInstitutionName(i.name);
			let score: number;
			if (n === q) score = 100;
			else if (n.includes(q) || q.includes(n)) score = 80;
			else {
				const nTokens = new Set(n.split(' '));
				score = qTokens.filter((t) => nTokens.has(t)).length * 25;
			}
			return { i, score };
		})
		.filter((x) => x.score >= 25)
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map((x) => x.i);
}
