<script>
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import LangSwitch from '$lib/components/LangSwitch.svelte';
</script>

<svelte:head>
	<title>{m.about_meta_title()}</title>
	<meta name="description" content={m.about_meta_desc()} />
</svelte:head>

<div class="relative min-h-screen overflow-hidden">
	<!-- Backdrop gradient -->
	<div
		class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[600px]"
		style="background: radial-gradient(60% 60% at 30% 0%, rgba(114,28,23,0.14) 0%, rgba(114,28,23,0) 70%), radial-gradient(45% 50% at 80% 20%, rgba(244,114,182,0.10) 0%, rgba(244,114,182,0) 70%);"
	></div>

	<!-- NAV -->
	<nav class="sticky top-0 z-30 border-b border-slate-200/60 bg-white/75 backdrop-blur-xl">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 sm:px-8">
			<a
				href={resolve('/about')}
				class="flex items-center gap-2 text-xl tracking-tight sm:text-2xl"
			>
				<img src="/archaeotag-logo.svg" alt="" class="h-7 w-7 sm:h-8 sm:w-8" />
				<span
					><span class="font-normal text-slate-700">Archaeo</span><span
						class="font-extrabold text-slate-900">Tag</span
					></span
				>
			</a>
			<div class="flex items-center gap-2">
				<LangSwitch />
				<a
					href={resolve('/login')}
					class="hidden rounded-full px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:inline-block"
				>
					{m.about_nav_login()}
				</a>
				<a
					href={resolve('/signup')}
					class="rounded-full bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_16px_-4px_rgba(114,28,23,0.55)] transition active:scale-[0.98] sm:px-5"
				>
					{m.about_nav_cta()}
				</a>
			</div>
		</div>
	</nav>

	<!-- HERO -->
	<section class="mx-auto max-w-5xl px-5 pt-12 pb-8 sm:px-8 sm:pt-20 sm:pb-12">
		<div class="max-w-2xl space-y-5">
			<span
				class="inline-flex items-center gap-2 rounded-full bg-warm-100 px-3 py-1 text-xs font-semibold tracking-wide text-rust-700 uppercase"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-rust-700"></span>
				{m.about_hero_eyebrow()}
			</span>

			<h1
				class="text-4xl leading-[1.1] font-bold tracking-tight text-slate-900 sm:text-5xl md:text-6xl"
			>
				{m.about_hero_title_line1()}<br />
				<span class="bg-gradient-to-br from-rust-700 to-ochre-600 bg-clip-text text-transparent">
					{m.about_hero_title_line2()}
				</span>
			</h1>

			<p class="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
				{m.about_hero_lede()}
			</p>

			<!-- Partner loga -->
			<div class="space-y-4 pt-3">
				<!-- Row 1: project logos -->
				<div class="flex flex-wrap items-center gap-x-8 gap-y-4">
					<a
						href="https://www.aiscr.cz/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_aiscr_label()}
					>
						<img
							src="/ais-cr-black.webp"
							alt={m.about_partner_aiscr_alt()}
							class="h-10 w-auto sm:h-11"
						/>
					</a>
					<a
						href="https://atrium-research.eu/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_atrium_label()}
					>
						<img
							src="/atrium-logo.webp"
							alt={m.about_partner_atrium_alt()}
							class="h-9 w-auto sm:h-10"
						/>
					</a>
					<a
						href="https://maiacost.eu/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_maia_label()}
					>
						<img
							src="/maia-logo.webp"
							alt={m.about_partner_maia_alt()}
							class="h-10 w-auto sm:h-11"
						/>
					</a>
				</div>
				<!-- Row 2: institute logos -->
				<div class="flex flex-wrap items-center gap-x-8 gap-y-4">
					<a
						href="https://arub.avcr.cz/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_arub_label()}
					>
						<img
							src="/logo-arub.webp"
							alt={m.about_partner_arub_alt()}
							class="h-10 w-auto sm:h-11"
						/>
					</a>
					<a
						href="https://www.arup.cas.cz/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_arup_label()}
					>
						<img
							src="/logo-aru.webp"
							alt={m.about_partner_arup_alt()}
							class="h-10 w-auto sm:h-11"
						/>
					</a>
					<a
						href="https://www.avcr.cz/"
						target="_blank"
						rel="noopener"
						class="inline-block transition hover:opacity-70"
						aria-label={m.about_partner_cas_label()}
					>
						<img src="/cas-logo.webp" alt={m.about_partner_cas_alt()} class="h-10 w-auto sm:h-11" />
					</a>
				</div>
			</div>

			<div class="flex flex-wrap gap-2 pt-4">
				<a
					href={resolve('/signup')}
					class="rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98] sm:text-base"
				>
					{m.about_hero_cta_primary()}
				</a>
				<a
					href={resolve('/login')}
					class="rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:text-base"
				>
					{m.about_hero_cta_secondary()}
				</a>
			</div>
		</div>
	</section>

	<!-- 3 STEPS -->
	<section class="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
		<div class="grid gap-4 sm:grid-cols-3">
			<div
				class="space-y-2 rounded-[28px] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="grid h-12 w-12 place-items-center rounded-2xl bg-warm-100 text-2xl">📷</div>
				<p class="pt-2 text-base font-bold tracking-tight text-slate-900">
					{m.about_step1_title()}
				</p>
				<p class="text-sm text-slate-500">{m.about_step1_desc()}</p>
			</div>
			<div
				class="space-y-2 rounded-[28px] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="grid h-12 w-12 place-items-center rounded-2xl bg-fuchsia-100 text-2xl">🎯</div>
				<p class="pt-2 text-base font-bold tracking-tight text-slate-900">
					{m.about_step2_title()}
				</p>
				<p class="text-sm text-slate-500">{m.about_step2_desc()}</p>
			</div>
			<div
				class="space-y-2 rounded-[28px] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-2xl">🏆</div>
				<p class="pt-2 text-base font-bold tracking-tight text-slate-900">
					{m.about_step3_title()}
				</p>
				<p class="text-sm text-slate-500">{m.about_step3_desc()}</p>
			</div>
		</div>
	</section>

	<!-- AUTHORSHIP + DATA -->
	<section class="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
		<div
			class="rounded-[28px] bg-slate-900 p-6 text-slate-100 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)] sm:p-8"
		>
			<p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">
				{m.about_created_label()}
			</p>
			<p class="mt-2 max-w-3xl text-base leading-relaxed">
				{m.about_created_intro()}
				<a
					href="https://arub.avcr.cz/"
					target="_blank"
					rel="noopener"
					class="font-semibold text-ochre-600 hover:underline">{m.about_created_inst_brno()}</a
				>
				{m.about_created_and()}
				<a
					href="https://www.arup.cas.cz/"
					target="_blank"
					rel="noopener"
					class="font-semibold text-ochre-600 hover:underline">{m.about_created_inst_praha()}</a
				>{m.about_created_outro()}
				{m.about_created_atrium_maia()}
			</p>

			<p class="mt-6 text-xs font-semibold tracking-wide text-slate-400 uppercase">
				{m.about_data_label()}
			</p>
			<p class="mt-2 max-w-3xl text-base leading-relaxed">
				{m.about_data_intro()}&nbsp;(<a
					href="https://www.aiscr.cz/"
					target="_blank"
					rel="noopener"
					class="font-semibold text-ochre-600 hover:underline">{m.about_data_aiscr_short()}</a
				>){m.about_data_outro()}
			</p>

			<p class="mt-6 text-xs font-semibold tracking-wide text-slate-400 uppercase">
				{m.about_supported_label()}
			</p>
			<div class="mt-3 flex max-w-3xl flex-wrap items-center gap-4">
				<img src="/eu-funded-emblem.webp" alt="" class="h-9 w-auto shrink-0 sm:h-10" />
				<p class="max-w-lg text-xs leading-relaxed text-slate-400">
					{m.about_supported_disclaimer()}
				</p>
			</div>
		</div>
	</section>

	<!-- FOOTER -->
	<footer class="mx-auto max-w-5xl border-t border-slate-200 px-5 py-8 sm:px-8">
		<div
			class="flex flex-col items-start justify-between gap-3 text-sm sm:flex-row sm:items-center"
		>
			<p class="flex items-center gap-2 tracking-tight">
				<img src="/archaeotag-logo.svg" alt="" class="h-5 w-5" />
				<span
					><span class="font-normal text-slate-700">Archaeo</span><span
						class="font-extrabold text-slate-900">Tag</span
					></span
				>
				<span class="ml-2 text-xs text-slate-400">{m.about_footer_tagline()}</span>
			</p>
			<p class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
				<a href={resolve('/login')} class="hover:text-slate-700 hover:underline"
					>{m.about_footer_login()}</a
				>
				<a href={resolve('/signup')} class="hover:text-slate-700 hover:underline"
					>{m.about_footer_signup()}</a
				>
				<a href={resolve('/privacy')} class="hover:text-slate-700 hover:underline"
					>{m.about_footer_privacy()}</a
				>
				<a href={resolve('/terms')} class="hover:text-slate-700 hover:underline"
					>{m.about_footer_terms()}</a
				>
				<a
					href="https://doi.org/10.5281/zenodo.24976453"
					target="_blank"
					rel="noopener"
					class="hover:text-slate-700 hover:underline">{m.about_footer_cite()}</a
				>
				<a href="mailto:amcr@arub.cz" class="hover:text-slate-700 hover:underline">amcr@arub.cz</a>
			</p>
		</div>
	</footer>
</div>
