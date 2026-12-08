<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Feedback from '$lib/components/Feedback.svelte';
	import LangSwitch from '$lib/components/LangSwitch.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { getLocale } from '$lib/paraglide/runtime';
	import type { ActionData, PageServerData } from './$types';

	let { data, form }: { data: PageServerData; form: ActionData } = $props();

	const accuracy = (correct: number, total: number) =>
		total === 0 ? '—' : `${Math.round((100 * correct) / total)}%`;

	let deleteConfirm = $state('');
	let deleteInFlight = $state(false);
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	<header class="flex items-start justify-between gap-3 px-1">
		<div class="space-y-1">
			<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
				>{m.me_eyebrow()}</span
			>
			<h1 class="text-2xl font-bold tracking-tight">{data.userName}</h1>
		</div>
		<LangSwitch />
	</header>

	<!-- Overall stats -->
	<section class="grid grid-cols-3 gap-2.5">
		<div
			class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
		>
			<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{m.me_stat_answers()}
			</p>
			<p class="mt-1 text-2xl font-bold tabular-nums">{data.totals.total}</p>
		</div>
		<div
			class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
		>
			<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{m.me_stat_correct()}
			</p>
			<p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">{data.totals.correct}</p>
		</div>
		<div
			class="rounded-3xl bg-gradient-to-br from-rust-700 to-ochre-600 p-4 text-center text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.45)]"
		>
			<p class="text-[11px] font-medium tracking-wide uppercase opacity-80">
				{m.me_stat_accuracy()}
			</p>
			<p class="mt-1 text-2xl font-bold tabular-nums">
				{accuracy(data.totals.correct, data.totals.total)}
			</p>
		</div>
	</section>

	<!-- Per category -->
	{#if data.perCategory.length}
		<section class="space-y-2">
			<h2 class="px-1 text-sm font-semibold text-slate-900">{m.me_per_category_heading()}</h2>
			<div
				class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
			>
				{#each data.perCategory as c, i (c.categoryCs)}
					{@const pct = c.total === 0 ? 0 : (100 * c.correct) / c.total}
					<div class="space-y-1.5 px-4 py-3 {i > 0 ? 'border-t border-slate-100' : ''}">
						<div class="flex items-baseline justify-between text-sm">
							<span class="truncate font-medium text-slate-800">{c.category}</span>
							<span class="ml-2 shrink-0 text-slate-500 tabular-nums">
								{c.correct}/{c.total} ·
								<span class="font-semibold text-slate-700">{accuracy(c.correct, c.total)}</span>
							</span>
						</div>
						<div class="h-1.5 overflow-hidden rounded-full bg-slate-100">
							<div
								class="h-full bg-gradient-to-r from-rust-700 to-ochre-600"
								style="width: {pct}%;"
							></div>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Recent -->
	{#if data.recent.length}
		<section class="space-y-2">
			<h2 class="px-1 text-sm font-semibold text-slate-900">{m.me_recent_heading()}</h2>
			<div
				class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
			>
				{#each data.recent as r, i (r.id)}
					<a
						href={resolve(`/photo/${r.photoId}`)}
						class="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50 {i > 0
							? 'border-t border-slate-100'
							: ''}"
					>
						<span
							class="h-2.5 w-2.5 shrink-0 rounded-full {r.value === 'unknown'
								? 'bg-slate-300'
								: r.isCorrect
									? 'bg-emerald-500'
									: 'bg-red-400'}"
						></span>
						<span class="flex-1 truncate text-slate-700">
							{r.value === 'unknown' ? m.me_answer_unknown() : (r.term ?? r.value)}
						</span>
						<span class="shrink-0 text-xs text-slate-400 tabular-nums">
							{new Date(r.createdAt).toLocaleString(getLocale() === 'cs' ? 'cs-CZ' : 'en-GB', {
								day: 'numeric',
								month: 'numeric',
								hour: '2-digit',
								minute: '2-digit'
							})}
						</span>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<div class="space-y-2 pt-2">
		<a
			href={resolve('/tutorial')}
			class="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
		>
			🎓 {m.me_replay_tutorial()}
		</a>
		<form
			method="post"
			action="?/signOut"
			use:enhance={() => {
				return async ({ result, update }) => {
					// Purge the SW photo cache so the next user on this device can't see them.
					try {
						if ('caches' in window) await caches.delete('photo-cache');
					} catch {
						// Ignore — best-effort.
					}
					await update();
					if (result.type === 'redirect')
						await goto(resolve(result.location as Pathname), { invalidateAll: true });
				};
			}}
		>
			<button
				class="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50"
			>
				{m.me_sign_out()}
			</button>
		</form>

		<!-- FEEDBACK -->
		<Feedback context="menu" />

		<!-- DANGER ZONE -->
		<details class="rounded-2xl border border-red-200 bg-red-50/40 p-4">
			<summary class="cursor-pointer text-sm font-medium text-red-700 select-none">
				{m.me_delete_summary()}
			</summary>
			<div class="mt-3 space-y-2 text-xs text-slate-600">
				<p>
					<!-- Trusted: compiled Paraglide message, not user input -->
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html m.me_delete_explainer()}
				</p>
				<p>
					{m.me_delete_prompt()} <strong>{data.userName}</strong>
				</p>
				<form
					method="post"
					action="?/deleteAccount"
					use:enhance={() => {
						deleteInFlight = true;
						return async ({ result, update }) => {
							try {
								if ('caches' in window) await caches.delete('photo-cache');
							} catch {
								// best-effort
							}
							await update();
							deleteInFlight = false;
							if (result.type === 'redirect') {
								await goto(resolve(result.location as Pathname), { invalidateAll: true });
							}
						};
					}}
					class="space-y-2"
				>
					<input
						type="text"
						name="confirm"
						required
						bind:value={deleteConfirm}
						placeholder={data.userName}
						autocomplete="off"
						class="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none"
					/>
					<button
						type="submit"
						disabled={deleteInFlight || deleteConfirm.trim() !== (data.userName ?? '').trim()}
						class="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
					>
						{deleteInFlight ? m.me_delete_in_progress() : m.me_delete_submit()}
					</button>
					{#if form?.message}
						<p class="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-800">{form.message}</p>
					{/if}
				</form>
			</div>
		</details>
	</div>
</div>
