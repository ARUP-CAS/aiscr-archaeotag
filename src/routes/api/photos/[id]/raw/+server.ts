import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { photo } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { streamPhoto } from '$lib/server/storage';

export const GET: RequestHandler = async ({ params, locals, setHeaders }) => {
	if (!locals.user) throw error(401, 'Unauthorized');

	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) throw error(400, 'Invalid id');

	const rows = await db
		.select({ relativePath: photo.relativePath, excluded: photo.isExcluded })
		.from(photo)
		.where(eq(photo.id, id))
		.limit(1);
	const row = rows[0];
	if (!row || row.excluded) throw error(404, 'Not found');

	const data = await streamPhoto(row.relativePath);
	if (!data) throw error(404, 'Not found');

	setHeaders({
		'content-type': data.mime,
		...(data.contentLength != null ? { 'content-length': String(data.contentLength) } : {}),
		// 1 day per-browser cache; behind shared cache treat as no-store, key by cookie.
		'cache-control': 'private, max-age=86400, must-revalidate',
		'cdn-cache-control': 'no-store',
		vary: 'Cookie'
	});

	return new Response(data.stream);
};
