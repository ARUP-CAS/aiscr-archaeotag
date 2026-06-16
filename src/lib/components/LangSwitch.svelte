<script lang="ts">
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';

	// Compact CS / EN segmented toggle. Persists the choice to the user profile (when logged
	// in) and then calls setLocale(), which writes the cookie and reloads the page.
	type Locale = (typeof locales)[number];
	const LABELS: Record<string, string> = { cs: 'CS', en: 'EN' };

	let current = $state<string>(getLocale());

	async function choose(loc: Locale) {
		if (loc === current) return;
		current = loc;
		// Best-effort profile persistence; ignore failures (e.g. logged-out visitor).
		try {
			await fetch('/api/locale', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ locale: loc })
			});
		} catch {
			// ignore
		}
		setLocale(loc); // sets cookie + reloads
	}
</script>

<div class="inline-flex items-center rounded-full bg-slate-100 p-0.5 text-xs font-semibold">
	{#each locales as loc (loc)}
		<button
			type="button"
			onclick={() => choose(loc)}
			aria-pressed={current === loc}
			class="rounded-full px-2.5 py-1 transition {current === loc
				? 'bg-white text-rust-700 shadow-sm'
				: 'text-slate-500 hover:text-slate-700'}"
		>
			{LABELS[loc] ?? loc.toUpperCase()}
		</button>
	{/each}
</div>
