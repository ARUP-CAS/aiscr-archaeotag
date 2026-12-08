/**
 * Photo provenance & licensing (CC BY attribution compliance).
 *
 * Every photo carries a `provider`; the provider determines the default license and credit.
 * Per-record attribution (author, title, identifier, source URL) is optional and shown when
 * present. The "BY" requirement is satisfied by the rendered attribution line:
 *   author — title — identifier — source URL — license
 */

export type Provider = 'pas' | 'amcr';

type ProviderInfo = {
	/** Human-readable source/provider name (proper noun — not translated). */
	name: string;
	license: string;
	licenseUrl: string;
	/** Default source homepage when a per-record URL is missing. */
	sourceUrl: string;
};

const PROVIDERS: Record<Provider, ProviderInfo> = {
	pas: {
		name: 'Portable Antiquities Scheme',
		license: 'CC BY 4.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
		sourceUrl: 'https://finds.org.uk/'
	},
	amcr: {
		name: 'Archeologický informační systém ČR',
		license: 'CC BY-NC 4.0',
		licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
		sourceUrl: 'https://amcr.aiscr.cz/'
	}
};

export type PhotoLicenseRow = {
	provider: string;
	recordId?: string | null;
	sourceUrl?: string | null;
	attributionAuthor?: string | null;
	attributionTitle?: string | null;
};

export type Attribution = {
	providerName: string;
	license: string;
	licenseUrl: string;
	sourceUrl: string;
	author: string | null;
	title: string | null;
	recordId: string | null;
};

function providerInfo(provider: string): ProviderInfo {
	return PROVIDERS[provider as Provider] ?? PROVIDERS.pas;
}

/**
 * Build the attribution payload for a photo row (safe to send to the client).
 *
 * `hideTitle`: scored modes must not send the work title before the player answers, because a
 * record title (e.g. "Roman brooch") would reveal the correct category. CC BY 4.0 does not
 * require the title; author, source link and licence are still shown.
 */
export function attributionFor(
	row: PhotoLicenseRow,
	{ hideTitle = false }: { hideTitle?: boolean } = {}
): Attribution {
	const info = providerInfo(row.provider);
	return {
		providerName: info.name,
		license: info.license,
		licenseUrl: info.licenseUrl,
		sourceUrl: row.sourceUrl || info.sourceUrl,
		author: row.attributionAuthor ?? null,
		title: hideTitle ? null : (row.attributionTitle ?? null),
		recordId: row.recordId ?? null
	};
}
