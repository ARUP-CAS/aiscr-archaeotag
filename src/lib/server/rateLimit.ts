/**
 * Lightweight, dependency-free in-memory rate limiter (sliding window).
 *
 * Keyed by an arbitrary string — typically `event.locals.user?.id ?? event.getClientAddress()`.
 * State lives in a per-process Map, which is correct for the single-instance adapter-node
 * deployment this app uses. It is NOT shared across processes/instances; if the app is ever
 * scaled horizontally this must move to shared storage (e.g. Postgres / Redis).
 *
 * Old timestamps are pruned lazily on access, and a periodic sweep drops entries whose entire
 * window has expired so the Map can't grow unbounded from one-off keys.
 */

type Bucket = {
	/** Request timestamps (ms) still inside their window. */
	hits: number[];
	/** Window length (ms) for this bucket — used by the sweeper to expire stale entries. */
	windowMs: number;
};

const buckets = new Map<string, Bucket>();

// Periodic sweep: drop buckets whose newest hit is older than its window.
// `unref()` so this timer never keeps the process alive on its own.
const SWEEP_INTERVAL_MS = 60_000;
const sweeper = setInterval(() => {
	const now = Date.now();
	for (const [key, bucket] of buckets) {
		const newest = bucket.hits.length ? bucket.hits[bucket.hits.length - 1] : 0;
		if (now - newest >= bucket.windowMs) buckets.delete(key);
	}
}, SWEEP_INTERVAL_MS);
// In Node, timers expose unref(); guard for non-Node runtimes.
(sweeper as { unref?: () => void }).unref?.();

export type RateLimitOptions = {
	/** Max number of allowed requests within the window. */
	max: number;
	/** Window length in milliseconds. */
	windowMs: number;
};

/**
 * Record a hit for `key` and report whether it is allowed.
 *
 * @returns `true` if the request is within the limit, `false` if it should be rejected (429).
 */
export function checkRateLimit(key: string, opts: RateLimitOptions): boolean {
	const now = Date.now();
	const windowStart = now - opts.windowMs;

	let bucket = buckets.get(key);
	if (!bucket) {
		bucket = { hits: [], windowMs: opts.windowMs };
		buckets.set(key, bucket);
	} else {
		bucket.windowMs = opts.windowMs;
		// Drop timestamps that have fallen out of the window.
		if (bucket.hits.length && bucket.hits[0] <= windowStart) {
			bucket.hits = bucket.hits.filter((t) => t > windowStart);
		}
	}

	if (bucket.hits.length >= opts.max) return false;

	bucket.hits.push(now);
	return true;
}

/** Test/maintenance helper: clear all rate-limit state. */
export function resetRateLimits(): void {
	buckets.clear();
}
