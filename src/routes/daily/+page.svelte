<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { deserialize } from '$app/forms';
	import Feedback from '$lib/components/Feedback.svelte';
	import Attribution from '$lib/components/Attribution.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import { getLocale } from '$lib/paraglide/runtime';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	type DailyPhoto = PageServerData['photos'][number];

	let phase = $state<'ready' | 'playing' | 'done'>('ready');
	let index = $state(0);
	let correctCount = $state(0);
	let totalScored = $state(0);
	let unknownCount = $state(0);
	let flash = $state<'correct' | 'wrong' | null>(null);
	let submitting = $state(false);

	let current = $derived<DailyPhoto | null>(data.photos[index] ?? null);
	let total = $derived(data.photos.length);

	function start() {
		phase = 'playing';
		index = 0;
		correctCount = 0;
		totalScored = 0;
		unknownCount = 0;
	}

	async function pickAnswer(value: string) {
		if (!current || submitting) return;
		submitting = true;

		// Correctness is decided by the server (the correct id is never sent to the client, so
		// the daily leaderboard can't be gamed). We await the response, then score.
		let isCorrect = false;
		try {
			const fd = new FormData();
			fd.set('photoId', String(current.id));
			fd.set('value', value);
			fd.set('durationMs', '0');
			for (const o of current.options) fd.append('distractor', o.id);
			const res = await fetch('/daily?/answer', { method: 'POST', body: fd });
			const result = deserialize(await res.text());
			if (result.type === 'success' && result.data) {
				isCorrect = Boolean((result.data as { isCorrect?: boolean }).isCorrect);
			}
		} catch {
			// best-effort
		}

		if (value === 'unknown') unknownCount += 1;
		else {
			totalScored += 1;
			if (isCorrect) correctCount += 1;
		}
		flash = value === 'unknown' ? null : isCorrect ? 'correct' : 'wrong';
		setTimeout(() => (flash = null), 300);

		// Advance.
		if (index + 1 >= total) {
			await finalize();
			phase = 'done';
		} else {
			index += 1;
		}
		submitting = false;
	}

	async function finalize() {
		try {
			const fd = new FormData();
			fd.set('challengeId', String(data.challenge.id));
			fd.set('photosCompleted', String(total));
			fd.set('totalScored', String(totalScored));
			fd.set('correctCount', String(correctCount));
			fd.set('unknownCount', String(unknownCount));
			await fetch('/daily?/finish', { method: 'POST', body: fd });
			await invalidateAll();
		} catch {
			// best-effort
		}
	}

	$effect(() => {
		// Preload next photo's image
		const next = data.photos[index + 1];
		if (next) new Image().src = next.rawUrl;
	});
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	{#if phase === 'ready'}
		<header class="space-y-1 px-1">
			<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
				>{m.daily_eyebrow()}</span
			>
			<h1 class="text-3xl font-bold tracking-tight">
				{new Date(data.challenge.date).toLocaleDateString(
					getLocale() === 'cs' ? 'cs-CZ' : 'en-GB',
					{
						day: 'numeric',
						month: 'long'
					}
				)}
			</h1>
			<p class="text-sm text-slate-500">
				{m.daily_intro()}
			</p>
		</header>

		{#if data.myBest}
			<div
				class="rounded-[28px] bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,0.45)]"
			>
				<p class="text-xs font-semibold tracking-wide uppercase opacity-80">
					{m.daily_your_result()}
				</p>
				<p class="mt-1 text-3xl font-bold tabular-nums">
					{data.myBest.correctCount}<span class="text-xl opacity-70"
						>/{data.myBest.totalScored || total}</span
					>
				</p>
				<p class="text-xs opacity-80">
					{m.daily_attempts({ n: data.myBest.attempts })}
				</p>
			</div>
		{/if}

		<button
			type="button"
			onclick={start}
			class="w-full rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)] transition active:scale-[0.98]"
		>
			{data.myBest ? m.daily_play_again() : m.daily_start()}
		</button>

		<!-- LEADERBOARD -->
		<section class="space-y-2">
			<h2 class="px-1 text-sm font-semibold text-slate-900">{m.daily_leaderboard_title()}</h2>
			{#if data.leaderboard.length === 0}
				<div class="rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center">
					<p class="text-sm text-slate-500">{m.daily_leaderboard_empty()}</p>
				</div>
			{:else}
				<div
					class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					{#each data.leaderboard as r, i (r.userId)}
						{@const me = r.userId === data.me}
						<div
							class="flex items-center gap-3 px-4 py-3 text-sm {i > 0
								? 'border-t border-slate-100'
								: ''} {me ? 'bg-gradient-to-r from-warm-100/50 to-transparent' : ''}"
						>
							<span
								class="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums {i <
								3
									? 'bg-amber-100 text-amber-800'
									: 'bg-slate-100 text-slate-600'}"
							>
								{i + 1}
							</span>
							<span class="flex-1 truncate {me ? 'font-semibold text-rust-700' : 'text-slate-800'}">
								{r.name}{me ? m.daily_you_suffix() : ''}
							</span>
							<span class="shrink-0 text-sm font-semibold text-emerald-600 tabular-nums">
								{r.correct}<span class="text-slate-400">/{r.total || total}</span>
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<a href={resolve('/')} class="block text-center text-sm text-slate-500"
			>{m.daily_back_to_hub()}</a
		>
	{:else if phase === 'playing' && current}
		<!-- PROGRESS -->
		<div
			class="rounded-full bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70"
		>
			<div class="mb-1.5 flex items-baseline justify-between text-xs">
				<span class="flex items-center gap-1.5 font-semibold text-slate-700">
					<span>📅</span>
					<span>{m.daily_eyebrow()}</span>
				</span>
				<span class="font-semibold text-slate-500 tabular-nums"
					>{m.daily_progress({ n: index + 1, total })}</span
				>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all"
					style="width: {(100 * index) / total}%;"
				></div>
			</div>
		</div>

		<!-- PHOTO -->
		<div
			class="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-slate-950 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)]"
		>
			<img
				src={current.rawUrl}
				alt={m.daily_photo_alt()}
				class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
			/>
			{#if flash}
				<div
					class="pointer-events-none absolute inset-0 grid place-items-center text-7xl font-bold drop-shadow-2xl {flash ===
					'correct'
						? 'text-emerald-400'
						: 'text-red-400'}"
				>
					{flash === 'correct' ? '✓' : '✕'}
				</div>
			{/if}
		</div>
		<div class="mt-1.5 px-1">
			<Attribution att={current.attribution} />
		</div>

		<!-- OPTIONS -->
		<div
			class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
		>
			<h2 class="mb-4 text-xl font-bold tracking-tight">{m.daily_question()}</h2>
			<div class="grid grid-cols-1 gap-2">
				{#each current.options as o (o.id)}
					<button
						type="button"
						disabled={submitting}
						onclick={() => pickAnswer(o.id)}
						class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left text-base font-medium text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
					>
						{o.term}
					</button>
				{/each}
				<button
					type="button"
					disabled={submitting}
					onclick={() => pickAnswer('unknown')}
					class="mt-2 w-full rounded-2xl border border-dashed border-slate-300 bg-transparent px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
				>
					{m.daily_unknown_category()}
				</button>
			</div>
		</div>
	{:else if phase === 'done'}
		{@const accuracy = totalScored === 0 ? 0 : Math.round((100 * correctCount) / totalScored)}
		<div class="space-y-5 pt-6 text-center">
			<div
				class="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)]"
			>
				🏁
			</div>
			<h1 class="text-3xl font-bold tracking-tight">{m.daily_done_title()}</h1>

			<div class="grid grid-cols-3 gap-2.5">
				<div
					class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
						{m.daily_stat_photos()}
					</p>
					<p class="mt-1 text-2xl font-bold tabular-nums">{total}</p>
				</div>
				<div
					class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
						{m.daily_stat_correct()}
					</p>
					<p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
						{correctCount}<span class="text-base text-slate-400">/{totalScored}</span>
					</p>
				</div>
				<div
					class="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-4 text-center text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.45)]"
				>
					<p class="text-[11px] font-medium tracking-wide uppercase opacity-80">
						{m.daily_stat_accuracy()}
					</p>
					<p class="mt-1 text-2xl font-bold tabular-nums">{accuracy}%</p>
				</div>
			</div>

			<div class="space-y-2 pt-2">
				<button
					type="button"
					onclick={() => (phase = 'ready')}
					class="w-full rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)] transition active:scale-[0.98]"
				>
					{m.daily_leaderboard_and_retry()}
				</button>
				<a
					href={resolve('/')}
					class="block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-medium text-slate-600"
				>
					{m.daily_to_hub()}
				</a>
			</div>
			<Feedback context="round-end-daily" compact />
		</div>
	{/if}
</div>
