<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import { countryFlag } from '$lib/countries';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	const MEDAL = ['🥇', '🥈', '🥉'];

	const pct = (correct: number, total: number) =>
		total === 0 ? '—' : `${Math.round((100 * correct) / total)}%`;

	const METRIC_TABS = [
		{ key: 'accuracy', label: () => m.lb_metric_accuracy() },
		{ key: 'contribution', label: () => m.lb_metric_contribution() },
		{ key: 'speed', label: () => m.lb_metric_speed() }
	] as const;

	function hrefFor(opts: { metric?: string; scope?: string }) {
		const metric = opts.metric ?? data.metric;
		const scope = opts.scope ?? data.scope;
		return resolve(`/leaderboard?metric=${metric}&scope=${scope}`);
	}

	let subtitle = $derived(
		data.metric === 'contribution'
			? m.lb_subtitle_contribution()
			: data.metric === 'speed'
				? m.lb_subtitle_speed()
				: m.lb_subtitle_accuracy()
	);
	let countryDisabled = $derived(data.myCountry == null);
	let institutionDisabled = $derived(data.myInstitution == null);
</script>

<div class="mx-auto max-w-xl space-y-4 px-4 pt-6 pb-8">
	<header class="space-y-1 px-1">
		<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase">{m.lb_eyebrow()}</span
		>
		<h1 class="text-2xl font-bold tracking-tight">{m.lb_title()}</h1>
		<p class="text-sm text-slate-500">{subtitle}</p>
	</header>

	<!-- TABS: metric -->
	<div class="grid grid-cols-3 gap-1.5 rounded-full bg-slate-100 p-1">
		{#each METRIC_TABS as t (t.key)}
			<a
				href={hrefFor({ metric: t.key })}
				class="rounded-full px-2 py-2 text-center text-xs font-semibold transition sm:text-sm {data.metric ===
				t.key
					? 'bg-white text-slate-900 shadow-sm'
					: 'text-slate-500 hover:text-slate-700'}"
			>
				{t.label()}
			</a>
		{/each}
	</div>

	<!-- TABS: scope -->
	<div class="grid grid-cols-3 gap-1.5 rounded-full bg-slate-100 p-1">
		<a
			href={hrefFor({ scope: 'global' })}
			class="rounded-full px-2 py-2 text-center text-xs font-semibold transition sm:text-sm {data.scope ===
			'global'
				? 'bg-white text-slate-900 shadow-sm'
				: 'text-slate-500 hover:text-slate-700'}"
		>
			{m.lb_scope_global()}
		</a>

		{#if countryDisabled}
			<span
				class="cursor-not-allowed rounded-full px-2 py-2 text-center text-xs font-semibold text-slate-300 sm:text-sm"
				title={m.lb_no_country_hint()}
			>
				{m.lb_scope_country()}
			</span>
		{:else}
			<a
				href={hrefFor({ scope: 'country' })}
				class="truncate rounded-full px-2 py-2 text-center text-xs font-semibold transition sm:text-sm {data.scope ===
				'country'
					? 'bg-white text-slate-900 shadow-sm'
					: 'text-slate-500 hover:text-slate-700'}"
			>
				{data.myCountryName ?? m.lb_scope_country()}
			</a>
		{/if}

		{#if institutionDisabled}
			<span
				class="cursor-not-allowed rounded-full px-2 py-2 text-center text-xs font-semibold text-slate-300 sm:text-sm"
				title={m.lb_no_institution_hint()}
			>
				{m.lb_scope_institution()}
			</span>
		{:else}
			<a
				href={hrefFor({ scope: 'institution' })}
				class="truncate rounded-full px-2 py-2 text-center text-xs font-semibold transition sm:text-sm {data.scope ===
				'institution'
					? 'bg-white text-slate-900 shadow-sm'
					: 'text-slate-500 hover:text-slate-700'}"
			>
				{data.myInstitution?.shortName ?? m.lb_scope_institution()}
			</a>
		{/if}
	</div>

	{#if data.rows.length === 0}
		<div class="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
			<p class="text-sm text-slate-500">{m.lb_empty()}</p>
		</div>
	{:else}
		<div
			class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
		>
			{#each data.rows as r, i (r.userId)}
				{@const me = r.userId === data.me}
				<div
					class="flex items-center gap-3 px-4 py-3 text-sm transition {i > 0
						? 'border-t border-slate-100'
						: ''} {me ? 'bg-gradient-to-r from-warm-100/50 to-transparent' : ''}"
				>
					<span
						class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums {i <
						3
							? 'bg-amber-100 text-amber-800'
							: 'bg-slate-100 text-slate-600'}"
					>
						{i < 3 ? MEDAL[i] : i + 1}
					</span>
					<span class="flex-1 truncate {me ? 'font-semibold text-rust-700' : 'text-slate-800'}">
						{#if countryFlag(r.country)}<span class="mr-1" title={r.country}
								>{countryFlag(r.country)}</span
							>{/if}{r.name}{me ? ` · ${m.lb_you()}` : ''}
					</span>

					{#if data.metric === 'accuracy'}
						<span class="shrink-0 text-sm font-semibold text-emerald-600 tabular-nums"
							>{r.primary}</span
						>
						<span class="shrink-0 text-xs text-slate-400 tabular-nums">/ {r.secondary}</span>
						<span class="w-12 shrink-0 text-right text-xs font-medium text-slate-600 tabular-nums">
							{pct(r.primary, r.secondary ?? 0)}
						</span>
					{:else if data.metric === 'contribution'}
						<span class="shrink-0 text-sm font-semibold text-rust-700 tabular-nums"
							>{r.primary}</span
						>
						<span class="shrink-0 text-xs text-slate-400">{m.lb_unit_annotations()}</span>
					{:else}
						<span class="shrink-0 text-sm font-semibold text-amber-600 tabular-nums"
							>{r.primary}</span
						>
						<span class="shrink-0 text-xs text-slate-400">{m.lb_unit_speed()}</span>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
