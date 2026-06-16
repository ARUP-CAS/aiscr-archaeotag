import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { SvelteKitPWA } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';

export default defineConfig({
	server: { port: 5179, strictPort: true },
	preview: { port: 5179, strictPort: true },
	plugins: [
		tailwindcss(),
		sveltekit(),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			// New visitor: detect from browser Accept-Language, fall back to baseLocale (en).
			// A returning visitor's explicit choice is stored in the cookie and wins.
			strategy: ['cookie', 'preferredLanguage', 'baseLocale']
		}),
		SvelteKitPWA({
			registerType: 'autoUpdate',
			injectRegister: 'auto',
			devOptions: { enabled: true, type: 'module' },
			manifest: {
				id: '/',
				name: 'Archaeotag',
				short_name: 'Archaeotag',
				description: 'Hra na anotaci archeologických artefaktů',
				lang: 'cs',
				display: 'standalone',
				// Prefer standalone, fall back to minimal-ui (some Android browsers, kiosk modes).
				display_override: ['standalone', 'minimal-ui'],
				orientation: 'portrait',
				background_color: '#f7f4f0',
				theme_color: '#721c17',
				start_url: '/',
				scope: '/',
				categories: ['education', 'games'],
				icons: [
					{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
					{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
					{
						src: '/icons/icon-512-maskable.png',
						sizes: '512x512',
						type: 'image/png',
						purpose: 'maskable'
					}
				]
			},
			workbox: {
				// No navigateFallback: serving cached HTML to a different user post-logout is a leak.
				// Auth-gated app can't safely return a cached shell anyway.
				globPatterns: ['client/**/*.{js,css,svg,png,webp,woff,woff2}'],
				runtimeCaching: [
					{
						// Photos are authenticated. NetworkFirst with short TTL keeps the offline UX
						// without serving stale photos to a different user on the same device.
						urlPattern: /\/api\/photos\/\d+\/raw$/,
						handler: 'NetworkFirst',
						options: {
							cacheName: 'photo-cache',
							networkTimeoutSeconds: 5,
							expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 }, // 1 hour
							cacheableResponse: { statuses: [200] }
						}
					}
				]
			}
		})
	]
});
