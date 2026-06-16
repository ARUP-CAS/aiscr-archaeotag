/**
 * Photo storage abstraction.
 *
 * Production: reads from a GCS bucket (env GCS_BUCKET, optional GCS_PREFIX).
 * Dev / fallback: reads from a local directory (env IMAGES_ROOT).
 *
 * Bucket object key = `${GCS_PREFIX}/${relativePath}` (or just `${relativePath}` if no prefix).
 */
import { env } from '$env/dynamic/private';
import { Storage } from '@google-cloud/storage';
import { createReadStream, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';

export type PhotoStream = {
	stream: ReadableStream;
	mime: string;
	contentLength?: number;
};

const MIME: Record<string, string> = {
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.tif': 'image/tiff',
	'.tiff': 'image/tiff'
};

function mimeFor(path: string): string {
	return MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
}

let storage: Storage | null = null;
function gcs(): Storage {
	if (!storage) storage = new Storage();
	return storage;
}

/**
 * Reject path-traversal attempts before they reach either storage backend.
 * Applies to both the GCS object-key branch and the local-FS branch:
 *  - any `..` path segment (escapes the prefix / root)
 *  - a leading `/` or `\` (absolute path / would clobber the prefix)
 *  - NUL bytes
 */
function isUnsafeRelativePath(relativePath: string): boolean {
	if (typeof relativePath !== 'string' || relativePath.length === 0) return true;
	if (relativePath.includes('\0')) return true;
	if (relativePath.startsWith('/') || relativePath.startsWith('\\')) return true;
	return relativePath.split(/[/\\]/).some((segment) => segment === '..');
}

export async function streamPhoto(relativePath: string): Promise<PhotoStream | null> {
	if (isUnsafeRelativePath(relativePath)) return null;

	if (env.GCS_BUCKET) {
		const prefix = env.GCS_PREFIX ? env.GCS_PREFIX.replace(/^\/|\/$/g, '') + '/' : '';
		const objectName = `${prefix}${relativePath}`;
		const file = gcs().bucket(env.GCS_BUCKET).file(objectName);
		const [exists] = await file.exists();
		if (!exists) return null;

		let contentLength: number | undefined;
		try {
			const [meta] = await file.getMetadata();
			contentLength = meta.size ? Number(meta.size) : undefined;
		} catch {
			// metadata is non-critical
		}

		return {
			stream: Readable.toWeb(file.createReadStream()) as ReadableStream,
			mime: mimeFor(relativePath),
			contentLength
		};
	}

	// Fallback: local filesystem
	if (!env.IMAGES_ROOT) return null;
	const root = resolve(env.IMAGES_ROOT);
	const full = resolve(root, relativePath);
	if (full !== root && !full.startsWith(root + sep)) return null;
	try {
		const stat = statSync(full);
		return {
			stream: Readable.toWeb(createReadStream(full)) as ReadableStream,
			mime: mimeFor(full),
			contentLength: stat.size
		};
	} catch {
		return null;
	}
}
