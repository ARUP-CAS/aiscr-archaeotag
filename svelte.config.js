import adapter from '@sveltejs/adapter-node';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
	},
	kit: {
		adapter: adapter(),

		// Content-Security-Policy. SvelteKit auto-adds nonces/hashes to its inline
		// hydration scripts/styles so we can keep script-src strict.
		// Caddy still sets frame-ancestors / X-Frame-Options / COOP / CORP / HSTS.
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				// Fonts are self-hosted, so no third-party font origins are allowed here.
				// 'unsafe-inline' is retained only for inline style attributes (Tailwind / Svelte).
				// Low-risk: script-src stays strict and all user text is escaped, so there is no
				// HTML-injection vector to place a malicious inline style.
				'style-src': ['self', 'unsafe-inline'],
				'font-src': ['self', 'data:'],
				'img-src': ['self', 'data:', 'blob:'],
				'connect-src': ['self'],
				// Service worker registration (PWA) — without this Chrome refuses to register the SW.
				'worker-src': ['self'],
				'manifest-src': ['self'],
				'frame-ancestors': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'object-src': ['none']
			}
		},

		typescript: {
			config: (config) => ({
				...config,
				include: [...config.include, '../drizzle.config.ts']
			})
		}
	}
};

export default config;
