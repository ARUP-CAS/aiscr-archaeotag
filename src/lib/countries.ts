/**
 * Country picker support. Stores ISO 3166-1 alpha-2 codes; localized country names come from
 * the built-in `Intl.DisplayNames` (no need to hardcode 200+ translations).
 */

// ISO 3166-1 alpha-2 codes (UN members + commonly used territories).
export const COUNTRY_CODES = [
	'AD','AE','AF','AG','AL','AM','AO','AR','AT','AU','AZ','BA','BB','BD','BE','BF','BG','BH','BI',
	'BJ','BN','BO','BR','BS','BT','BW','BY','BZ','CA','CD','CF','CG','CH','CI','CL','CM','CN','CO',
	'CR','CU','CV','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE','EG','ER','ES','ET','FI','FJ',
	'FM','FR','GA','GB','GD','GE','GH','GM','GN','GQ','GR','GT','GW','GY','HN','HR','HT','HU','ID',
	'IE','IL','IN','IQ','IR','IS','IT','JM','JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW',
	'KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MG','MH','MK',
	'ML','MM','MN','MR','MT','MU','MV','MW','MX','MY','MZ','NA','NE','NG','NI','NL','NO','NP','NR',
	'NZ','OM','PA','PE','PG','PH','PK','PL','PT','PW','PY','QA','RO','RS','RU','RW','SA','SB','SC',
	'SD','SE','SG','SI','SK','SL','SM','SN','SO','SR','SS','ST','SV','SY','SZ','TD','TG','TH','TJ',
	'TL','TM','TN','TO','TR','TT','TV','TW','TZ','UA','UG','US','UY','UZ','VA','VC','VE','VN','VU',
	'WS','XK','YE','ZA','ZM','ZW'
] as const;

const CODE_SET = new Set<string>(COUNTRY_CODES);

export function isCountryCode(code: string): boolean {
	return CODE_SET.has(code);
}

/** Localized country name via Intl.DisplayNames; falls back to the code. */
export function countryName(code: string, locale: string): string {
	try {
		const dn = new Intl.DisplayNames([locale === 'cs' ? 'cs' : 'en'], { type: 'region' });
		return dn.of(code) ?? code;
	} catch {
		return code;
	}
}

/** Flag emoji for an ISO alpha-2 code (regional-indicator letters). Empty string if invalid. */
export function countryFlag(code: string | null | undefined): string {
	if (!code || code.length !== 2 || !/^[A-Za-z]{2}$/.test(code)) return '';
	const A = 0x1f1e6;
	const up = code.toUpperCase();
	return String.fromCodePoint(A + (up.charCodeAt(0) - 65), A + (up.charCodeAt(1) - 65));
}

/** Country options sorted by localized name (for the picker). */
export function countryOptions(locale: string): { code: string; name: string }[] {
	const out = COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) }));
	out.sort((a, b) => a.name.localeCompare(b.name, locale === 'cs' ? 'cs' : 'en'));
	return out;
}
