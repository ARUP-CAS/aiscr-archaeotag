/**
 * Controlled vocabularies for user profile: academic role and archaeological periods.
 *
 * `value` is the stable identifier persisted in the DB (do NOT translate it). Labels are
 * localized via `getLocale()`. Periods historically stored the Czech label as their value,
 * so the Czech label doubles as the value to stay backwards-compatible with existing rows.
 */
import { getLocale } from '$lib/paraglide/runtime';

export type Role = {
	value: string;
	icon: string;
	labelCs: string;
	labelEn: string;
};

export const ROLES: Role[] = [
	{ value: 'bc_student', icon: '🎓', labelCs: 'Student Bc.', labelEn: 'BA student' },
	{ value: 'ma_student', icon: '🎓', labelCs: 'Student Mgr.', labelEn: 'MA student' },
	{ value: 'phd_student', icon: '📚', labelCs: 'Doktorand', labelEn: 'PhD student' },
	{ value: 'academic', icon: '🔬', labelCs: 'Akademik', labelEn: 'Academic' },
	{ value: 'professional', icon: '💼', labelCs: 'Profesionál', labelEn: 'Professional' },
	{ value: 'amateur', icon: '✨', labelCs: 'Amatér', labelEn: 'Amateur' }
];

export type Period = {
	/** Stable identifier == Czech label (backwards-compatible with existing profiles). */
	value: string;
	labelCs: string;
	labelEn: string;
};

export const PERIODS: Period[] = [
	{ value: 'paleolit', labelCs: 'paleolit', labelEn: 'Palaeolithic' },
	{ value: 'mezolit', labelCs: 'mezolit', labelEn: 'Mesolithic' },
	{ value: 'neolit', labelCs: 'neolit', labelEn: 'Neolithic' },
	{ value: 'eneolit', labelCs: 'eneolit', labelEn: 'Eneolithic' },
	{ value: 'doba bronzová', labelCs: 'doba bronzová', labelEn: 'Bronze Age' },
	{ value: 'doba halštatská', labelCs: 'doba halštatská', labelEn: 'Hallstatt period' },
	{ value: 'doba laténská', labelCs: 'doba laténská', labelEn: 'La Tène period' },
	{ value: 'doba římská', labelCs: 'doba římská', labelEn: 'Roman period' },
	{ value: 'stěhování národů', labelCs: 'stěhování národů', labelEn: 'Migration period' },
	{ value: 'raný středověk', labelCs: 'raný středověk', labelEn: 'Early Middle Ages' },
	{ value: 'vrcholný středověk', labelCs: 'vrcholný středověk', labelEn: 'High Middle Ages' },
	{ value: 'novověk', labelCs: 'novověk', labelEn: 'Modern era' }
];

const cs = () => getLocale() === 'cs';

/** Localized role label for a stored role value (falls back to the value itself). */
export function roleLabel(value: string | null | undefined): string {
	const r = ROLES.find((x) => x.value === value);
	if (!r) return value ?? '';
	return cs() ? r.labelCs : r.labelEn;
}

/** Localized period label for a stored period value. */
export function periodLabel(value: string): string {
	const p = PERIODS.find((x) => x.value === value);
	if (!p) return value;
	return cs() ? p.labelCs : p.labelEn;
}

/** Roles with the label resolved for the active locale (for rendering selectors). */
export function localizedRoles(): { value: string; icon: string; label: string }[] {
	const useCs = cs();
	return ROLES.map((r) => ({ value: r.value, icon: r.icon, label: useCs ? r.labelCs : r.labelEn }));
}

/** Periods with the label resolved for the active locale (for rendering selectors). */
export function localizedPeriods(): { value: string; label: string }[] {
	const useCs = cs();
	return PERIODS.map((p) => ({ value: p.value, label: useCs ? p.labelCs : p.labelEn }));
}
