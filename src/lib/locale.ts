/**
 * Locale-aware helpers for dynamic content (vocabulary terms, categories).
 *
 * Static UI strings live in Paraglide messages (`$lib/paraglide/messages`); this module
 * is only for DB-backed bilingual content where we pick the Czech or English column.
 *
 * `getLocale()` works both during SSR (request-scoped, set by paraglideMiddleware in
 * hooks.server.ts) and on the client (cookie / global). Prefer localizing vocab in the
 * server `load`/actions and sending a single `term` / `category` string to the client.
 */
import { getLocale } from '$lib/paraglide/runtime';

type Bilingual = { cs: string; en: string };

/** Pick the value for the active locale. Czech is the only non-base locale; everything else → en. */
export function pick({ cs, en }: Bilingual): string {
	return getLocale() === 'cs' ? cs : en;
}

/** Localize a vocabulary row's term (artifact name). */
export function pickTerm(row: { termCs: string; termEn: string }): string {
	return getLocale() === 'cs' ? row.termCs : row.termEn;
}

/** Localize a vocabulary row's category name. */
export function pickCategory(row: { categoryCs: string; categoryEn: string }): string {
	return getLocale() === 'cs' ? row.categoryCs : row.categoryEn;
}
