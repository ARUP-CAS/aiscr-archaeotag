/**
 * Field metadata + role-to-follow-up mapping.
 *
 * Shared between server (validation, picking follow-ups) and client (rendering buttons).
 *
 * Tiers describe required expertise:
 *   1 — anyone can answer (visual surface: foto/kresba, scale, markup, …)
 *   2 — basic familiarity helps (context, view, iconic)
 *   3 — domain knowledge needed (damage, recognizable)
 *
 * Adding a new question = add to FIELD_META and reference its key in ROLE_FOLLOWUPS.
 */

import { getLocale } from '$lib/paraglide/runtime';

export type FieldType = 'binary' | 'enum';

export type FieldMeta = {
	key: string;
	questionCs: string;
	questionEn: string;
	hintCs?: string;
	hintEn?: string;
	type: FieldType;
	/** For `enum` fields. `binary` ignores this and uses true/false/unknown internally. */
	options: { value: string; labelCs: string; labelEn: string }[];
	tier: 1 | 2 | 3;
	/**
	 * When the question is asked relative to the category question:
	 *   'pre'  — BEFORE the category, role-independent (unbiased self-assessment, e.g. "can you
	 *            recognize it?"); the category answer then confirms whether they really could.
	 *   'post' — AFTER the category, sampled by role/tier (default; the normal follow-ups).
	 * Missing = 'post'.
	 */
	phase?: 'pre' | 'post';
};

export const FIELD_META: Record<string, FieldMeta> = {
	type: {
		key: 'type',
		questionCs: 'Je to foto, nebo kresba?',
		questionEn: 'Is it a photo or a drawing?',
		type: 'enum',
		options: [
			{ value: 'photo', labelCs: '📷 Foto', labelEn: '📷 Photo' },
			{ value: 'drawing', labelCs: '✏️ Kresba', labelEn: '✏️ Drawing' }
		],
		tier: 1
	},
	scale: {
		key: 'scale',
		questionCs: 'Je na fotce měřítko nebo pravítko?',
		questionEn: 'Is there a scale bar or ruler in the photo?',
		hintCs: 'Cokoliv, podle čeho lze odhadnout velikost — měřítko, pravítko, mince.',
		hintEn: 'Anything that lets you estimate size — a scale bar, ruler, or coin.',
		type: 'binary',
		options: [],
		tier: 1
	},
	markup: {
		key: 'markup',
		questionCs: 'Jsou na fotce ručně dodané popisky, šipky nebo katalogová čísla?',
		questionEn: 'Are there added labels, arrows, or catalogue numbers in the photo?',
		type: 'binary',
		options: [],
		tier: 1
	},
	composite: {
		key: 'composite',
		questionCs: 'Je to složená fotka / tabulka s víc artefakty?',
		questionEn: 'Is it a composite image / plate with several artifacts?',
		type: 'binary',
		options: [],
		tier: 1
	},
	occluded: {
		key: 'occluded',
		questionCs: 'Je artefakt částečně překrytý něčím jiným?',
		questionEn: 'Is the artifact partially covered by something else?',
		type: 'binary',
		options: [],
		tier: 1
	},
	group: {
		key: 'group',
		questionCs: 'Je na fotce skupina více artefaktů (ne jen jeden)?',
		questionEn: 'Does the photo show a group of artifacts (not just one)?',
		type: 'binary',
		options: [],
		tier: 1
	},
	truncated: {
		key: 'truncated',
		questionCs: 'Je artefakt na okraji fotky (částečně useknutý)?',
		questionEn: 'Is the artifact at the edge of the photo (partially cut off)?',
		hintCs: 'Vyžaduje aspoň základní orientaci v typologii.',
		hintEn: 'Requires at least a basic grasp of typology.',
		type: 'binary',
		options: [],
		tier: 2
	},
	fragment: {
		key: 'fragment',
		questionCs: 'Je to úlomek (např. střep), ne celý artefakt?',
		questionEn: 'Is it a fragment (e.g. a sherd), not a whole artifact?',
		hintCs: 'Vyžaduje znalost, jak by celý artefakt měl vypadat.',
		hintEn: 'Requires knowing what the whole artifact should look like.',
		type: 'binary',
		options: [],
		tier: 2
	},
	context: {
		key: 'context',
		questionCs: 'Kde se artefakt nachází?',
		questionEn: 'Where is the artifact?',
		type: 'enum',
		options: [
			{
				value: 'background',
				labelCs: 'Na pozadí (samostatně)',
				labelEn: 'On a backdrop (isolated)'
			},
			{ value: 'in-situ', labelCs: 'V nálezovém kontextu', labelEn: 'In find context' },
			{ value: 'hand', labelCs: 'V ruce', labelEn: 'In hand' },
			{ value: 'other', labelCs: 'Jinak', labelEn: 'Other' }
		],
		tier: 2
	},
	view: {
		key: 'view',
		questionCs: 'Z jakého úhlu je artefakt focen?',
		questionEn: 'From what angle is the artifact photographed?',
		type: 'enum',
		options: [
			{ value: 'front', labelCs: 'Zepředu', labelEn: 'Front' },
			{ value: 'side', labelCs: 'Z boku', labelEn: 'Side' },
			{ value: 'top-bottom', labelCs: 'Shora nebo zdola', labelEn: 'Top or bottom' },
			{ value: 'profile', labelCs: 'Profil', labelEn: 'Profile' },
			{ value: 'multiple', labelCs: 'Z více úhlů', labelEn: 'From multiple angles' },
			{ value: 'atypical', labelCs: 'Atypicky', labelEn: 'Atypical' }
		],
		tier: 2
	},
	iconic: {
		key: 'iconic',
		questionCs: 'Je artefakt hlavním subjektem fotky?',
		questionEn: 'Is the artifact the main subject of the photo?',
		type: 'binary',
		options: [],
		tier: 2
	},
	damage: {
		key: 'damage',
		questionCs: 'Jak je artefakt poškozen?',
		questionEn: 'How damaged is the artifact?',
		hintCs: 'Drobné = mírná koroze, škrábance. Výrazné = silně zkorodovaný, ztracené kontury.',
		hintEn: 'Minor = light corrosion, scratches. Major = heavily corroded, lost contours.',
		type: 'enum',
		options: [
			{ value: 'none', labelCs: 'Nepoškozen', labelEn: 'Undamaged' },
			{ value: 'minor', labelCs: 'Drobně', labelEn: 'Minor' },
			{ value: 'major', labelCs: 'Výrazně', labelEn: 'Major' }
		],
		tier: 3
	},
	recognizable: {
		key: 'recognizable',
		questionCs: 'Poznáš z fotky, co to je za artefakt?',
		questionEn: 'Can you tell what the artifact is from the photo?',
		hintCs: 'Odpověz ještě předtím, než uvidíš nabídku kategorií.',
		hintEn: 'Answer before you see the category options.',
		type: 'binary',
		options: [],
		tier: 3,
		// Asked BEFORE the category (for everyone) so the self-assessment isn't biased by seeing
		// the options; the category answer then confirms whether they really recognized it.
		phase: 'pre'
	}
};

/** A field with its question/hint/option labels resolved for the active locale. */
export type LocalizedField = {
	key: string;
	question: string;
	hint?: string;
	type: FieldType;
	options: { value: string; label: string }[];
	tier: 1 | 2 | 3;
};

/**
 * Resolve a field's text for the active locale. Use in server `load`/actions so the client
 * receives ready-to-render strings (no locale logic needed in the component).
 */
export function localizeField(meta: FieldMeta): LocalizedField {
	const cs = getLocale() === 'cs';
	return {
		key: meta.key,
		question: cs ? meta.questionCs : meta.questionEn,
		hint: cs ? meta.hintCs : meta.hintEn,
		type: meta.type,
		options: meta.options.map((o) => ({ value: o.value, label: cs ? o.labelCs : o.labelEn })),
		tier: meta.tier
	};
}

/**
 * Per role: how many follow-ups + probabilistic mix of tiers.
 *
 * Logika:
 *   - amatér/bc — jen tier 1 (povrchové: foto/kresba, měřítko, úlomek…)
 *   - ma — převážně tier 2, občas tier 1 pro odpočinek
 *   - phd/academic/professional — převážně tier 3 (damage, recognizable), občas i lehčí
 *     („ať vás občas potěší jednoduché měřítko")
 *
 * Tier weights se vzorkují pro každou follow-up otázku zvlášť.
 */
export type RoleConfig = {
	count: number; // počet follow-up otázek
	tierWeights: Record<1 | 2 | 3, number>;
};

export const ROLE_CONFIG: Record<string, RoleConfig> = {
	// Amatéři dostávají JEN tier 1 — typologii hodnotit nemůžou.
	amateur: { count: 2, tierWeights: { 1: 1, 2: 0, 3: 0 } },
	// Bc studenti — převážně tier 1, občas základ tier 2 (procvičování).
	bc_student: { count: 2, tierWeights: { 1: 0.7, 2: 0.3, 3: 0 } },
	// Mgr — mix tier 1 a tier 2, žádné expert tier 3.
	ma_student: { count: 2, tierWeights: { 1: 0.3, 2: 0.7, 3: 0 } },
	// Experti dostávají 3 otázky, mix všech tříd, ale tier 3 dominuje.
	phd_student: { count: 3, tierWeights: { 1: 0.15, 2: 0.35, 3: 0.5 } },
	academic: { count: 3, tierWeights: { 1: 0.1, 2: 0.3, 3: 0.6 } },
	professional: { count: 3, tierWeights: { 1: 0.1, 2: 0.3, 3: 0.6 } }
};

const DEFAULT_ROLE: keyof typeof ROLE_CONFIG = 'amateur';

/** Validate a (field, value) pair on the server. */
export function isValidAnswer(field: string, value: string): boolean {
	const meta = FIELD_META[field];
	if (!meta) return false;
	if (value === 'unknown') return true;
	if (meta.type === 'binary') return value === 'true' || value === 'false';
	return meta.options.some((o) => o.value === value);
}

function pickTier(weights: Record<1 | 2 | 3, number>): 1 | 2 | 3 {
	const total = weights[1] + weights[2] + weights[3];
	if (total <= 0) return 1;
	let r = Math.random() * total;
	if ((r -= weights[1]) <= 0) return 1;
	if (r - weights[2] <= 0) return 2;
	return 3;
}

/**
 * Pick `count` distinct follow-up fields for a role, weighted by tier.
 * If a tier runs out of unused fields, falls back to other tiers (preserving overall count).
 */
/**
 * Questions asked BEFORE the category (phase === 'pre'). Role-independent fixed set, so the
 * self-assessment (e.g. "can you recognize it?") isn't biased by seeing the category options.
 */
export function preQuestions(): FieldMeta[] {
	return Object.values(FIELD_META).filter((f) => f.phase === 'pre');
}

export function followUpsForRole(role: string | undefined | null): FieldMeta[] {
	const cfg = (role && ROLE_CONFIG[role]) || ROLE_CONFIG[DEFAULT_ROLE];
	// Only 'post' questions are sampled by role — 'pre' ones are asked before the category.
	const allFields = Object.values(FIELD_META).filter((f) => f.phase !== 'pre');
	const used = new Set<string>();
	const picked: FieldMeta[] = [];

	while (picked.length < cfg.count) {
		const tier = pickTier(cfg.tierWeights);
		// Try requested tier first.
		let candidates = allFields.filter((f) => f.tier === tier && !used.has(f.key));
		// Fallback: any unused field from a tier with non-zero weight.
		if (candidates.length === 0) {
			candidates = allFields.filter((f) => !used.has(f.key) && cfg.tierWeights[f.tier] > 0);
		}
		if (candidates.length === 0) break;
		const choice = candidates[Math.floor(Math.random() * candidates.length)];
		picked.push(choice);
		used.add(choice.key);
	}
	return picked;
}
