/**
 * Backfill institution.name_normalized for existing rows (run once after adding the column).
 * Uses the SAME normalization as src/lib/institutions.ts so dedup is consistent.
 *
 * Run on the server with DATABASE_URL in the environment:
 *   DATABASE_URL=... bun run scripts/backfill_institution_normalized.ts
 */
import postgres from 'postgres';

function normalizeInstitutionName(s: string): string {
	return s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
		.replace(/\s+/g, ' ');
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL not set');

const sql = postgres(url);
try {
	const rows = await sql<{ id: number; name: string }[]>`SELECT id, name FROM institution`;
	for (const r of rows) {
		await sql`UPDATE institution SET name_normalized = ${normalizeInstitutionName(r.name)} WHERE id = ${r.id}`;
	}
	console.log(`backfilled name_normalized for ${rows.length} institutions`);
} finally {
	await sql.end();
}
