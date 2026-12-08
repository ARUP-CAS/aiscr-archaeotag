<script lang="ts">
	import { enhance } from '$app/forms';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import LangSwitch from '$lib/components/LangSwitch.svelte';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();

	let agreed = $state(false);
</script>

<div class="relative min-h-screen overflow-hidden">
	<div
		class="pointer-events-none absolute inset-0 -z-10"
		style="background: radial-gradient(60% 50% at 50% 0%, rgba(114,28,23,0.10) 0%, rgba(114,28,23,0) 70%), radial-gradient(50% 40% at 80% 30%, rgba(244,114,182,0.08) 0%, rgba(244,114,182,0) 70%);"
	></div>

	<nav class="sticky top-0 z-30 border-b border-slate-200/60 bg-white/75 backdrop-blur-xl">
		<div class="mx-auto flex max-w-sm items-center justify-between px-5 py-3">
			<a
				href={resolve('/about')}
				class="flex items-center gap-2 text-xl tracking-tight transition hover:opacity-80"
			>
				<img src="/archaeotag-logo.svg" alt="" class="h-6 w-6" />
				<span
					><span class="font-normal text-slate-700">Archaeo</span><span
						class="font-extrabold text-slate-900">Tag</span
					></span
				>
			</a>
			<div class="flex items-center gap-2">
				<LangSwitch />
				<a href={resolve('/about')} class="text-xs font-medium text-slate-500 hover:text-slate-700"
					>{m.signup_about_link()}</a
				>
			</div>
		</div>
	</nav>

	<div class="mx-auto max-w-sm space-y-6 px-5 pt-10 pb-12">
		<div class="space-y-1.5 text-center">
			<h1 class="text-3xl font-bold tracking-tight">{m.signup_title()}</h1>
			<p class="text-sm text-slate-500">{m.signup_subtitle()}</p>
		</div>

		<div
			class="space-y-4 rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
		>
			<form method="post" action="?/signUpEmail" use:enhance class="space-y-3">
				<label class="block">
					<span class="mb-1 block text-xs font-medium text-slate-600"
						>{m.signup_nickname_label()}</span
					>
					<input
						name="name"
						required
						minlength="2"
						maxlength="30"
						placeholder={m.signup_nickname_placeholder()}
						autocomplete="nickname"
						value={form?.name ?? ''}
						class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
					/>
					<span class="mt-1 block text-[11px] text-slate-500">
						{m.signup_nickname_hint()}
					</span>
				</label>
				<label class="block">
					<span class="mb-1 block text-xs font-medium text-slate-600">{m.signup_email_label()}</span
					>
					<input
						type="email"
						name="email"
						required
						autocomplete="email"
						value={form?.email ?? ''}
						class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
					/>
				</label>
				<label class="block">
					<span class="mb-1 block text-xs font-medium text-slate-600"
						>{m.signup_password_label()}</span
					>
					<input
						type="password"
						name="password"
						required
						minlength="8"
						autocomplete="new-password"
						class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
					/>
				</label>
				<input type="hidden" name="agreed" value={agreed ? 'on' : ''} />
				<button
					type="submit"
					disabled={!agreed}
					class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
				>
					{m.signup_submit()}
				</button>
			</form>

			<!-- Single shared age+consent checkbox; both email and Google submit are gated by it -->
			<label
				class="flex cursor-pointer gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs leading-relaxed text-slate-700"
			>
				<input
					type="checkbox"
					bind:checked={agreed}
					class="mt-0.5 h-4 w-4 shrink-0 accent-rust-700"
				/>
				<span>
					<!-- Trusted: compiled Paraglide message, not user input -->
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html m.signup_consent_pre()}
					<a href={resolve('/terms')} class="font-semibold text-rust-700 hover:underline"
						>{m.signup_consent_terms_link()}</a
					>
					{m.signup_consent_mid()}
					<a href={resolve('/privacy')} class="font-semibold text-rust-700 hover:underline"
						>{m.signup_consent_privacy_link()}</a
					>{m.signup_consent_post()}
				</span>
			</label>

			<div class="flex items-center gap-3 text-[11px] tracking-wide text-slate-400 uppercase">
				<div class="h-px flex-1 bg-slate-200"></div>
				<span>{m.signup_or()}</span>
				<div class="h-px flex-1 bg-slate-200"></div>
			</div>

			<form method="post" action="?/signInGoogle" use:enhance>
				<input type="hidden" name="agreed" value={agreed ? 'on' : ''} />
				<button
					type="submit"
					disabled={!agreed}
					class="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
				>
					<svg class="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true"
						><path
							fill="#4285F4"
							d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
						/><path
							fill="#34A853"
							d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
						/><path
							fill="#FBBC05"
							d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
						/><path
							fill="#EA4335"
							d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
						/></svg
					>
					{m.signup_google()}
				</button>
			</form>

			{#if form?.message}
				<p class="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{form.message}</p>
			{/if}
		</div>

		<p class="text-center text-sm text-slate-600">
			{m.signup_have_account()}
			<a href={resolve('/login')} class="font-semibold text-rust-700 hover:underline"
				>{m.signup_login_link()}</a
			>
		</p>
		<p class="text-center text-xs leading-relaxed text-slate-500">
			{m.signup_footer_pre()}
			<a href={resolve('/terms')} class="font-medium hover:text-slate-700 hover:underline"
				>{m.signup_footer_terms_link()}</a
			>
			{m.signup_footer_mid()}
			<a href={resolve('/privacy')} class="font-medium hover:text-slate-700 hover:underline"
				>{m.signup_footer_privacy_link()}</a
			>{m.signup_footer_post()}
			<br />
			<a href={resolve('/about')} class="hover:text-slate-700 hover:underline"
				>{m.signup_about_link()}</a
			>
		</p>
	</div>
</div>
