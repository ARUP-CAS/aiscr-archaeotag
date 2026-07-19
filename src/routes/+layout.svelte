<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { pwaInfo } from 'virtual:pwa-info';
	import InstallPrompt from '$lib/components/InstallPrompt.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import './layout.css';
	import type { LayoutServerData } from './$types';

	let { children, data }: { children: Snippet; data: LayoutServerData } = $props();

	const webManifestLink = pwaInfo ? pwaInfo.webManifest.linkTag : '';

	/**
	 * iOS PWA workaround: in standalone mode, capture every internal <a> click
	 * BEFORE the browser hands it off (which on iOS opens an in-app Safari view
	 * for the same-origin URL because hydration may not have bound yet).
	 *
	 * Same-origin path-only links → SvelteKit `goto`.
	 * External URLs / mailto / tel / target="_blank" → leave the browser to handle.
	 */
	onMount(() => {
		// Register service worker (needed for iOS to treat the site as a real PWA — otherwise
		// every link click opens an in-app Safari view). Fire-and-forget.
		if (pwaInfo) {
			import('virtual:pwa-register')
				.then(({ registerSW }) => registerSW({ immediate: true }))
				.catch(() => {
					// ignore — dev mode or unsupported env
				});
		}

		const isStandalone =
			(window.navigator as unknown as { standalone?: boolean }).standalone === true ||
			window.matchMedia('(display-mode: standalone)').matches;
		if (!isStandalone) return;

		const handler = (e: MouseEvent) => {
			if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
			const a = (e.target as HTMLElement | null)?.closest('a');
			if (!a) return;
			const target = a.getAttribute('target');
			if (target && target !== '_self') return;
			const rel = a.getAttribute('rel') ?? '';
			if (rel.includes('external')) return;
			const href = a.getAttribute('href');
			if (!href) return;
			if (
				href.startsWith('#') ||
				href.startsWith('mailto:') ||
				href.startsWith('tel:') ||
				href.startsWith('//')
			)
				return;
			// Cross-origin links → let the browser handle (will open Safari).
			try {
				const url = new URL(href, window.location.href);
				if (url.origin !== window.location.origin) return;
				e.preventDefault();
				void goto(resolve((url.pathname + url.search + url.hash) as Pathname));
			} catch {
				// Malformed href — let it through.
			}
		};

		document.addEventListener('click', handler, { capture: true });
		return () => document.removeEventListener('click', handler, { capture: true });
	});

	const HIDDEN_PREFIXES = ['/login', '/signup', '/onboarding', '/tutorial'];
	let showNav = $derived(
		data.user && data.onboarded && !HIDDEN_PREFIXES.some((p) => page.url.pathname.startsWith(p))
	);

	const NAV = [
		{
			href: '/',
			label: () => m.nav_play(),
			icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>`
		},
		{
			href: '/encyclopedia',
			label: () => m.nav_atlas(),
			icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"/>`
		},
		{
			href: '/leaderboard',
			label: () => m.nav_leaderboard(),
			icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 14.25a7.454 7.454 0 00.981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 007.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 002.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 012.916.52 6.003 6.003 0 01-5.395 4.972m0 0a6.726 6.726 0 01-2.749 1.35m0 0a6.772 6.772 0 01-3.044 0"/>`
		},
		{
			href: '/me',
			label: () => m.nav_me(),
			icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 1115 0v.75H4.5v-.75z"/>`
		},
		{
			href: '/favorites',
			label: () => m.nav_favorites(),
			icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"/>`
		}
	];
</script>

<svelte:head>
	<!-- Locale-aware document defaults; individual pages may override the title. -->
	<title>{m.meta_app_title()}</title>
	<meta name="description" content={m.meta_app_desc()} />
	<!-- Manifest + SW registrace — vite-pwa-sveltekit musí injektovat manuálně do <head> -->
	<!-- Trusted: build-time PWA manifest <link> tag from vite-pwa, not user input -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html webManifestLink}
</svelte:head>

<div class="min-h-screen {showNav ? 'pb-28' : ''}">
	{@render children()}
</div>

{#if showNav}
	<nav
		class="fixed inset-x-0 bottom-3 z-30 px-3"
		style="padding-bottom: env(safe-area-inset-bottom);"
	>
		<div
			class="mx-auto max-w-md rounded-3xl bg-white/85 shadow-[0_8px_32px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 backdrop-blur-xl"
		>
			<div class="grid grid-cols-5 px-1.5 py-1.5">
				{#each NAV as item (item.href)}
					{@const active =
						item.href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(item.href)}
					<a
						href={resolve(item.href as Pathname)}
						class="group flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-medium transition {active
							? 'bg-slate-900 text-white shadow-[0_4px_12px_rgba(15,23,42,0.18)]'
							: 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'}"
					>
						<!-- Trusted: static inline SVG icon markup from the NAV config, not user input -->
						<!-- eslint-disable svelte/no-at-html-tags -->
						<svg
							class="h-5 w-5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.7"
							aria-hidden="true">{@html item.icon}</svg
						>
						<!-- eslint-enable svelte/no-at-html-tags -->
						<span>{item.label()}</span>
					</a>
				{/each}
			</div>
		</div>
	</nav>
{/if}

<!-- "Add to Home Screen" prompt — only shows when NOT already installed and user hasn't dismissed -->
<InstallPrompt />
