<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { ActionData, PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { localizedRoles, localizedPeriods } from '$lib/taxonomy';
	import { countryOptions } from '$lib/countries';
	import { suggestInstitutions } from '$lib/institutions';

	let { data, form }: { data: PageServerData; form: ActionData } = $props();

	const ROLES = localizedRoles();
	const PERIODS = localizedPeriods();
	const COUNTRIES = countryOptions(getLocale());

	// Pre-fill once from server data (after Google OAuth the name comes from Google). Initialised
	// at declaration — NOT in an $effect, which would refill the field every time it goes empty
	// (made it impossible to delete the last character).
	let nickname = $state(untrack(() => data.userName ?? ''));
	let role = $state('');
	let selectedCategories = $state(new Set<string>());
	let selectedPeriods = $state(new Set<string>());

	// --- Country → institution picker (institutions divided by country) ---
	// Mutable copy so a freshly created institution shows up in the select immediately.
	let institutions = $state(untrack(() => [...data.institutions]));
	let country = $state(getLocale() === 'cs' ? 'CZ' : '');
	let institutionId = $state<number | ''>('');
	let creating = $state(false);
	let newInstName = $state('');
	let createPending = $state(false);
	let createNote = $state('');

	let countryInstitutions = $derived(institutions.filter((i) => i.country === country));
	let suggestions = $derived(
		creating && newInstName.trim().length >= 2
			? suggestInstitutions(newInstName, countryInstitutions)
			: []
	);

	function onCountryChange() {
		institutionId = '';
		creating = false;
		newInstName = '';
		createNote = '';
	}

	function pickSuggestion(id: number) {
		institutionId = id;
		creating = false;
		newInstName = '';
		createNote = '';
	}

	async function createInstitution() {
		const name = newInstName.trim();
		if (name.length < 2 || !country || createPending) return;
		createPending = true;
		createNote = '';
		try {
			const res = await fetch('/api/institutions', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name, country })
			});
			const d = await res.json();
			if (res.ok && d.institution) {
				if (!institutions.some((i) => i.id === d.institution.id)) {
					institutions = [...institutions, { ...d.institution, nameNormalized: null }];
				}
				institutionId = d.institution.id;
				creating = false;
				newInstName = '';
				if (d.status === 'exists') createNote = m.onb_institution_exists_note();
			} else {
				createNote = m.onb_institution_create_failed();
			}
		} catch {
			createNote = m.onb_institution_create_failed();
		} finally {
			createPending = false;
		}
	}

	function toggleSet(set: Set<string>, value: string) {
		const next = new SvelteSet(set);
		if (next.has(value)) next.delete(value);
		else next.add(value);
		return next;
	}
</script>

<div class="relative min-h-screen overflow-hidden">
	<div
		class="pointer-events-none absolute inset-0 -z-10"
		style="background: radial-gradient(60% 50% at 50% 0%, rgba(114,28,23,0.08) 0%, rgba(114,28,23,0) 70%);"
	></div>

	<div class="mx-auto max-w-xl space-y-5 px-4 pt-8 pb-36 sm:pt-12">
		<header class="space-y-1.5 px-1">
			<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
				>{m.onb_welcome()}</span
			>
			<h1 class="text-3xl font-bold tracking-tight">{m.onb_title()}</h1>
			<p class="text-sm text-slate-500">
				{m.onb_subtitle()}
			</p>
		</header>

		<form method="post" use:enhance class="space-y-4">
			<!-- NICKNAME -->
			<section
				class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="mb-3">
					<h2 class="text-sm font-semibold text-slate-900">{m.onb_nickname_label()}</h2>
					<p class="text-xs text-slate-500">
						{m.onb_nickname_help()}
					</p>
				</div>
				<input
					name="nickname"
					required
					minlength="2"
					maxlength="30"
					placeholder={m.onb_nickname_placeholder()}
					autocomplete="nickname"
					bind:value={nickname}
					class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
				/>
			</section>

			<!-- ROLE -->
			<section
				class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="mb-3">
					<h2 class="text-sm font-semibold text-slate-900">{m.onb_role_label()}</h2>
					<p class="text-xs text-slate-500">{m.onb_role_help()}</p>
				</div>
				<div class="grid grid-cols-2 gap-2">
					{#each ROLES as r (r.value)}
						<label
							class="flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-3 py-3 text-sm font-medium transition {role ===
							r.value
								? 'border-rust-700 bg-warm-100 text-rust-700'
								: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}"
						>
							<input type="radio" name="role" value={r.value} bind:group={role} class="sr-only" />
							<span class="text-base">{r.icon}</span>
							<span>{r.label}</span>
						</label>
					{/each}
				</div>
			</section>

			<!-- INSTITUTION (country → institution → create new) -->
			<section
				class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="mb-3">
					<h2 class="text-sm font-semibold text-slate-900">{m.onb_institution_label()}</h2>
					<p class="text-xs text-slate-500">{m.onb_institution_help()}</p>
				</div>

				<!-- submitted value -->
				<input type="hidden" name="institutionId" value={institutionId} />

				<div class="space-y-2">
					<!-- COUNTRY -->
					<select
						name="country"
						bind:value={country}
						onchange={onCountryChange}
						class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
					>
						<option value="">{m.onb_country_placeholder()}</option>
						{#each COUNTRIES as c (c.code)}
							<option value={c.code}>{c.name}</option>
						{/each}
					</select>

					{#if !country}
						<p class="px-1 text-xs text-slate-400">{m.onb_institution_pick_country_first()}</p>
					{:else if !creating}
						<!-- INSTITUTION SELECT (filtered by country) -->
						<select
							bind:value={institutionId}
							class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
						>
							<option value="">{m.onb_institution_picker_placeholder()}</option>
							{#each countryInstitutions as i (i.id)}
								<option value={i.id}>
									{i.shortName ?? i.name}
									{i.shortName && i.shortName !== i.name ? ` — ${i.name}` : ''}
								</option>
							{/each}
						</select>
						<button
							type="button"
							onclick={() => {
								creating = true;
								institutionId = '';
								createNote = '';
							}}
							class="px-1 text-sm font-medium text-rust-700 hover:underline"
						>
							{m.onb_institution_not_listed()}
						</button>
						{#if createNote}
							<p class="px-1 text-xs text-emerald-600">{createNote}</p>
						{/if}
					{:else}
						<!-- CREATE NEW INSTITUTION -->
						<input
							bind:value={newInstName}
							placeholder={m.onb_institution_new_name_placeholder()}
							class="focus:ring-rust-100 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
						/>

						{#if suggestions.length}
							<div class="rounded-2xl border border-amber-200 bg-amber-50 p-3">
								<p class="mb-1.5 text-xs font-medium text-amber-800">
									{m.onb_institution_suggest()}
								</p>
								<div class="space-y-1">
									{#each suggestions as s (s.id)}
										<button
											type="button"
											onclick={() => pickSuggestion(s.id)}
											class="block w-full rounded-xl bg-white px-3 py-2 text-left text-sm text-slate-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
										>
											{s.shortName ?? s.name}
											{s.shortName && s.shortName !== s.name ? ` — ${s.name}` : ''}
										</button>
									{/each}
								</div>
							</div>
						{/if}

						<div class="flex gap-2">
							<button
								type="button"
								onclick={createInstitution}
								disabled={createPending || newInstName.trim().length < 2}
								class="flex-1 rounded-2xl bg-rust-700 px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40"
							>
								{createPending ? m.onb_institution_creating() : m.onb_institution_create()}
							</button>
							<button
								type="button"
								onclick={() => {
									creating = false;
									newInstName = '';
								}}
								class="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
							>
								{m.common_back()}
							</button>
						</div>
						{#if createNote}
							<p class="px-1 text-xs text-red-500">{createNote}</p>
						{/if}
					{/if}
				</div>
			</section>

			<!-- KATEGORIE -->
			<section
				class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="mb-3">
					<h2 class="text-sm font-semibold text-slate-900">{m.onb_interests_label()}</h2>
					<p class="text-xs text-slate-500">{m.onb_interests_help()}</p>
				</div>
				<div class="flex flex-wrap gap-2">
					{#each data.categories as c (c.categoryCs)}
						<button
							type="button"
							onclick={() => (selectedCategories = toggleSet(selectedCategories, c.categoryCs))}
							class="rounded-full border-2 px-3.5 py-1.5 text-sm font-medium transition {selectedCategories.has(
								c.categoryCs
							)
								? 'border-rust-700 bg-rust-700 text-white'
								: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}"
						>
							{getLocale() === 'cs' ? c.categoryCs : c.categoryEn}
						</button>
					{/each}
				</div>
				{#each [...selectedCategories] as v (v)}
					<input type="hidden" name="interestsCategory" value={v} />
				{/each}
			</section>

			<!-- OBDOBÍ -->
			<section
				class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="mb-3">
					<h2 class="text-sm font-semibold text-slate-900">{m.onb_periods_label()}</h2>
					<p class="text-xs text-slate-500">{m.onb_periods_help()}</p>
				</div>
				<div class="flex flex-wrap gap-2">
					{#each PERIODS as p (p.value)}
						<button
							type="button"
							onclick={() => (selectedPeriods = toggleSet(selectedPeriods, p.value))}
							class="rounded-full border-2 px-3.5 py-1.5 text-sm font-medium transition {selectedPeriods.has(
								p.value
							)
								? 'border-rust-700 bg-rust-700 text-white'
								: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}"
						>
							{p.label}
						</button>
					{/each}
				</div>
				{#each [...selectedPeriods] as v (v)}
					<input type="hidden" name="interestsPeriod" value={v} />
				{/each}
			</section>

			{#if form?.message}
				<p class="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.message}</p>
			{/if}

			<div
				class="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200/60 bg-white/85 px-4 py-3 backdrop-blur-xl"
				style="padding-bottom: max(env(safe-area-inset-bottom), 0.75rem);"
			>
				<div class="mx-auto max-w-xl">
					<button
						type="submit"
						disabled={!role || nickname.trim().length < 2}
						class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
					>
						{m.common_continue()} →
					</button>
				</div>
			</div>
		</form>
	</div>
</div>
