<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import Feedback from '$lib/components/Feedback.svelte';
	import Attribution from '$lib/components/Attribution.svelte';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	type Round = NonNullable<PageServerData['round']>;

	let phase = $state<'ready' | 'playing' | 'done'>('ready');
	let currentRound = $state<Round | null>(null);
	let score = $state(0);
	let total = $state(0);
	let flash = $state<'correct' | 'wrong' | null>(null);
	let submitting = $state(false);

	let endsAt = $state<number | null>(null);
	let now = $state(Date.now());
	let timerHandle: ReturnType<typeof setInterval> | null = null;

	let durationMs = $derived(data.exhausted ? 60_000 : data.durationMs);
	let remaining = $derived(endsAt ? Math.max(0, endsAt - now) : durationMs);
	let secondsLeft = $derived(Math.ceil(remaining / 1000));
	let progressPct = $derived((remaining / durationMs) * 100);

	function start() {
		if (data.exhausted) return;
		currentRound = data.round;
		score = 0;
		total = 0;
		phase = 'playing';
		endsAt = Date.now() + durationMs;
		now = Date.now();
		timerHandle = setInterval(() => {
			now = Date.now();
			if (endsAt && now >= endsAt) {
				if (timerHandle) clearInterval(timerHandle);
				timerHandle = null;
				phase = 'done';
				void finalizeSpeed();
			}
		}, 100);
	}

	async function finalizeSpeed() {
		try {
			const fd = new FormData();
			fd.set('mode', 'speed');
			fd.set('photosCompleted', String(total));
			fd.set('totalScored', String(total));
			fd.set('correctCount', String(score));
			fd.set('unknownCount', '0');
			const res = await fetch('/play?/finishRound', { method: 'POST', body: fd });
			// A failed save means the round is missing from the speed leaderboard (#4): log it
			// instead of swallowing it. The server logs the cause of a 5xx response.
			if (!res.ok) console.error(`Speed round was not saved: HTTP ${res.status}`);
		} catch (err) {
			console.error('Speed round was not saved', err);
		}
	}

	$effect(() => {
		// Cleanup timer on unmount/navigation
		return () => {
			if (timerHandle) clearInterval(timerHandle);
		};
	});

	$effect(() => {
		// Prefetch next photo image as soon as we get one.
		if (currentRound?.photo?.rawUrl) {
			new Image().src = currentRound.photo.rawUrl;
		}
	});
</script>

<div class="mx-auto max-w-xl px-4 pt-6 pb-8">
	{#if data.exhausted}
		<div
			class="rounded-3xl bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
		>
			<p class="text-slate-700">{m.speed_exhausted()}</p>
			<a href={resolve('/')} class="mt-4 inline-block text-sm font-semibold text-rust-700"
				>← {m.speed_back_to_game()}</a
			>
		</div>
	{:else if phase === 'ready'}
		<div class="space-y-6 pt-8 text-center">
			<div
				class="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)]"
			>
				⚡
			</div>
			<div class="space-y-1.5">
				<h1 class="text-3xl font-bold tracking-tight">{m.speed_title()}</h1>
				<p class="text-sm text-slate-500">
					{m.speed_intro_seconds()}<br />{m.speed_intro_question()}<br /><span
						class="font-medium text-red-500">{m.speed_penalty_note()}</span
					>
				</p>
			</div>
			<button
				type="button"
				onclick={start}
				class="w-full rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)] transition active:scale-[0.98]"
			>
				{m.speed_start()} →
			</button>
			<a href={resolve('/')} class="block text-sm text-slate-500">← {m.speed_other_mode()}</a>
		</div>
	{:else if phase === 'playing' && currentRound}
		<!-- TIMER -->
		<div
			class="mb-3 rounded-full bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70"
		>
			<div class="flex items-baseline justify-between">
				<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase">
					{m.speed_time_label()}
				</span>
				<span
					class="text-lg font-bold tabular-nums {secondsLeft <= 10
						? 'text-red-600'
						: 'text-slate-900'}"
				>
					{m.speed_seconds({ s: secondsLeft })}
				</span>
				<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase">
					{m.speed_score_label()} <span class="text-base font-bold text-emerald-600">{score}</span>
					<span class="text-slate-300">/ {total}</span>
				</span>
			</div>
			<div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full transition-all {secondsLeft <= 10
						? 'bg-gradient-to-r from-red-500 to-orange-500'
						: 'bg-gradient-to-r from-amber-500 to-orange-500'}"
					style="width: {progressPct}%;"
				></div>
			</div>
		</div>

		<!-- FOTO -->
		<div
			class="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-slate-950 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)]"
		>
			<img
				src={currentRound.photo.rawUrl}
				alt={m.speed_photo_alt()}
				class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
			/>
			{#if flash}
				<div
					class="pointer-events-none absolute inset-0 grid place-items-center text-7xl font-bold drop-shadow-2xl {flash ===
					'correct'
						? 'text-emerald-400'
						: 'text-red-400'}"
				>
					{flash === 'correct' ? '✓' : '✕'}{#if flash === 'wrong'}<span
							class="ml-2 align-middle text-3xl">−1s</span
						>{/if}
				</div>
			{/if}
		</div>
		<div class="mt-1.5 px-1">
			<Attribution att={currentRound.attribution} />
		</div>

		<!-- OPTIONS -->
		<form
			method="post"
			action="?/answer"
			use:enhance={() => {
				submitting = true;
				return async ({ result }) => {
					submitting = false;
					if (result.type === 'success' && result.data) {
						const d = result.data as {
							isCorrect?: boolean;
							next?: Round | null;
						};
						total += 1;
						if (d.isCorrect) {
							score += 1;
						} else if (endsAt) {
							// Penalty: a wrong answer costs 1 second off the clock.
							endsAt -= 1000;
						}
						flash = d.isCorrect ? 'correct' : 'wrong';
						setTimeout(() => (flash = null), 250);
						if (phase === 'playing' && d.next) {
							currentRound = d.next;
						} else if (!d.next) {
							phase = 'done';
							void finalizeSpeed();
						}
					}
				};
			}}
			class="mt-3 grid grid-cols-1 gap-2"
		>
			<input type="hidden" name="photoId" value={currentRound.photo.id} />
			<input type="hidden" name="durationMs" value="0" />
			{#each currentRound.options as o (o.id)}
				<input type="hidden" name="distractor" value={o.id} />
			{/each}
			{#each currentRound.options as o (o.id)}
				<button
					type="submit"
					name="value"
					value={o.id}
					disabled={submitting || phase !== 'playing'}
					class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-left text-base font-medium text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
				>
					{o.term}
				</button>
			{/each}
		</form>
	{:else if phase === 'done'}
		{@const accuracy = total === 0 ? 0 : Math.round((100 * score) / total)}
		<div class="space-y-5 pt-6 text-center">
			<div
				class="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)]"
			>
				🏁
			</div>
			<h1 class="text-3xl font-bold tracking-tight">{m.speed_time_up()}</h1>

			<div class="grid grid-cols-3 gap-2.5">
				<div
					class="rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
						{m.speed_stat_hits()}
					</p>
					<p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">{score}</p>
				</div>
				<div
					class="rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
						{m.speed_stat_total()}
					</p>
					<p class="mt-1 text-2xl font-bold tabular-nums">{total}</p>
				</div>
				<div
					class="rounded-3xl bg-gradient-to-br from-rust-700 to-ochre-600 p-4 text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.45)]"
				>
					<p class="text-[11px] font-medium tracking-wide uppercase opacity-80">
						{m.speed_stat_accuracy()}
					</p>
					<p class="mt-1 text-2xl font-bold tabular-nums">{accuracy}%</p>
				</div>
			</div>

			<button
				type="button"
				onclick={() => goto(resolve('/speed'), { invalidateAll: true })}
				class="w-full rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.65)] transition active:scale-[0.98]"
			>
				{m.speed_play_again()} →
			</button>
			<a href={resolve('/')} class="block text-sm text-slate-500">← {m.speed_other_mode()}</a>
		</div>
		<Feedback context="round-end-speed" compact />
	{/if}
</div>
