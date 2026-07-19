<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Feedback from '$lib/components/Feedback.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	type Phase = 'intro' | 'question' | 'reveal' | 'done';

	let phase = $state<Phase>('intro');
	let index = $state(0);
	let correctCount = $state(0);
	let totalScored = $state(0);
	let lastWasCorrect = $state<boolean | null>(null);
	let lastWasUnknown = $state(false);
	let submitting = $state(false);

	let photos = $derived(data.photos);
	let current = $derived(photos[index]);
	let total = $derived(data.total ?? data.photos.length);

	function startTutorial() {
		phase = 'question';
		index = 0;
		correctCount = 0;
		totalScored = 0;
	}

	$effect(() => {
		// Preload next photo image to keep transitions snappy.
		const next = photos[index + 1];
		if (next) new Image().src = next.rawUrl;
	});

	async function pickAnswer(value: string) {
		if (!current || submitting) return;
		submitting = true;

		const isCorrect = value !== 'unknown' && value === current.correct.id;
		if (value === 'unknown') {
			lastWasUnknown = true;
			lastWasCorrect = null;
		} else {
			totalScored += 1;
			lastWasUnknown = false;
			lastWasCorrect = isCorrect;
			if (isCorrect) correctCount += 1;
		}

		try {
			const fd = new FormData();
			fd.set('photoId', String(current.id));
			fd.set('correctId', current.correct.id);
			fd.set('value', value);
			for (const o of current.options) fd.append('distractor', o.id);
			await fetch('/tutorial?/answer', { method: 'POST', body: fd });
		} catch {
			// best-effort
		}

		phase = 'reveal';
		submitting = false;
	}

	async function continueAfterReveal() {
		if (index + 1 >= total) {
			await finalize();
			phase = 'done';
		} else {
			index += 1;
			phase = 'question';
		}
	}

	async function finalize() {
		try {
			const fd = new FormData();
			await fetch('/tutorial?/finish', { method: 'POST', body: fd });
		} catch {
			// best-effort
		}
	}
</script>

<div class="mx-auto max-w-xl px-4 pt-6 pb-8">
	{#if phase === 'intro'}
		<!-- INTRO -->
		<div class="space-y-6 pt-8 text-center">
			<div
				class="mx-auto grid h-20 w-20 place-items-center rounded-[28px] bg-gradient-to-br from-rust-700 to-ochre-600 text-4xl shadow-[0_18px_40px_-12px_rgba(114,28,23,0.55)]"
			>
				🎓
			</div>
			<div class="space-y-2">
				<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase">
					{data.alreadyCompleted ? m.tut_intro_eyebrow_practice() : m.tut_intro_eyebrow_start()}
				</span>
				<h1 class="text-3xl font-bold tracking-tight">
					{data.alreadyCompleted ? m.tut_intro_title_practice() : m.tut_intro_title_start()}
				</h1>
				<p class="mx-auto max-w-xs text-sm text-slate-500">
					{data.alreadyCompleted
						? m.tut_intro_lead_practice({ total })
						: m.tut_intro_lead_start({ total })}
				</p>
			</div>

			<div
				class="space-y-3 rounded-[28px] bg-white p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div class="flex items-center gap-3">
					<span
						class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm-100 text-rust-700"
						>1</span
					>
					<p class="text-sm text-slate-700">{m.tut_intro_step1()}</p>
				</div>
				<div class="flex items-center gap-3">
					<span
						class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm-100 text-rust-700"
						>2</span
					>
					<p class="text-sm text-slate-700">{m.tut_intro_step2()}</p>
				</div>
				<div class="flex items-center gap-3">
					<span
						class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm-100 text-rust-700"
						>3</span
					>
					<p class="text-sm text-slate-700">{m.tut_intro_step3()}</p>
				</div>
			</div>

			<div class="space-y-2">
				<button
					type="button"
					onclick={startTutorial}
					class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98]"
				>
					{m.tut_intro_start_btn()}
				</button>
				<form method="post" action="?/skip" use:enhance>
					<button
						class="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50"
					>
						{m.tut_intro_skip_btn()}
					</button>
				</form>
			</div>
		</div>
	{:else if phase === 'question' && current}
		<!-- PROGRESS -->
		<div
			class="mb-3 rounded-full bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70"
		>
			<div class="mb-1.5 flex items-baseline justify-between text-xs">
				<span class="flex items-center gap-1.5 font-semibold text-slate-700">
					<span>🎓</span>
					<span>{m.tut_progress_label()}</span>
				</span>
				<span class="font-semibold text-slate-500 tabular-nums">{index + 1} / {total}</span>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full bg-gradient-to-r from-rust-700 to-ochre-600 transition-all"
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
				alt={m.tut_photo_alt()}
				class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
			/>
		</div>

		<!-- OPTIONS -->
		<div
			class="mt-3 rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
		>
			<h2 class="mb-4 text-xl font-bold tracking-tight">{m.tut_question_heading()}</h2>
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
					{m.tut_unknown_btn()}
				</button>
			</div>
		</div>
	{:else if phase === 'reveal' && current}
		<!-- PROGRESS (continuing) -->
		<div
			class="mb-3 rounded-full bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70"
		>
			<div class="mb-1.5 flex items-baseline justify-between text-xs">
				<span class="flex items-center gap-1.5 font-semibold text-slate-700">
					<span>🎓</span><span>{m.tut_progress_label()}</span>
				</span>
				<span class="font-semibold text-slate-500 tabular-nums">{index + 1} / {total}</span>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full bg-gradient-to-r from-rust-700 to-ochre-600 transition-all"
					style="width: {(100 * (index + 1)) / total}%;"
				></div>
			</div>
		</div>

		<!-- PHOTO -->
		<div
			class="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-slate-950 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)]"
		>
			<img
				src={current.rawUrl}
				alt={current.correct.term}
				class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
			/>
		</div>

		<!-- REVEAL -->
		<div class="mt-3 space-y-3">
			<div
				class="overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
			>
				<div
					class="px-5 py-3 text-sm font-semibold text-white {lastWasCorrect === true
						? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
						: lastWasUnknown
							? 'bg-gradient-to-r from-slate-500 to-slate-600'
							: 'bg-gradient-to-r from-amber-500 to-orange-500'}"
				>
					{lastWasCorrect === true
						? m.tut_reveal_status_correct()
						: lastWasUnknown
							? m.tut_reveal_status_unknown()
							: m.tut_reveal_status_wrong()}
				</div>
				<div class="space-y-1 px-5 py-4">
					<p class="text-2xl font-bold tracking-tight text-slate-900">{current.correct.term}</p>
					<p class="text-sm text-slate-500">
						<span class="text-slate-400">{m.tut_reveal_category_label()}</span> · {current.correct
							.category}
					</p>
				</div>
			</div>

			{#if current.samples.length}
				<div
					class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
				>
					<p class="mb-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">
						{m.tut_reveal_samples_label()}
					</p>
					<div class="grid grid-cols-3 gap-2">
						{#each current.samples as s (s.id)}
							<div class="aspect-square overflow-hidden rounded-2xl bg-slate-950">
								<img src={s.rawUrl} alt="" class="h-full w-full object-cover" loading="lazy" />
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<button
				type="button"
				onclick={continueAfterReveal}
				class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98]"
			>
				{index + 1 >= total ? m.tut_reveal_finish_btn() : m.common_continue()}
			</button>
		</div>
	{:else if phase === 'done'}
		{@const accuracy = totalScored === 0 ? 0 : Math.round((100 * correctCount) / totalScored)}
		<div class="space-y-6 pt-8 text-center">
			<div
				class="mx-auto grid h-20 w-20 place-items-center rounded-[28px] bg-gradient-to-br from-emerald-500 to-teal-600 text-4xl shadow-[0_18px_40px_-12px_rgba(16,185,129,0.55)]"
			>
				🎉
			</div>
			<div class="space-y-2">
				<h1 class="text-3xl font-bold tracking-tight">
					{data.alreadyCompleted ? m.tut_done_title_practice() : m.tut_done_title()}
				</h1>
				<p class="text-sm text-slate-500">
					{data.alreadyCompleted ? m.tut_done_lead_practice() : m.tut_done_lead()}
				</p>
			</div>

			{#if !data.alreadyCompleted}
				<div class="grid grid-cols-3 gap-2.5">
					<div
						class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
					>
						<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
							{m.tut_done_stat_photos()}
						</p>
						<p class="mt-1 text-2xl font-bold tabular-nums">{total}</p>
					</div>
					<div
						class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
					>
						<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
							{m.tut_done_stat_correct()}
						</p>
						<p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
							{correctCount}<span class="text-base text-slate-400">/{totalScored}</span>
						</p>
					</div>
					<div
						class="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-4 text-center text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,0.45)]"
					>
						<p class="text-[11px] font-medium tracking-wide uppercase opacity-80">
							{m.tut_done_stat_accuracy()}
						</p>
						<p class="mt-1 text-2xl font-bold tabular-nums">{accuracy}%</p>
					</div>
				</div>
			{/if}

			<div class="space-y-2 pt-2">
				<button
					type="button"
					onclick={() => goto(resolve('/'))}
					class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98]"
				>
					{m.tut_done_play_btn()}
				</button>
				<a
					href={resolve('/encyclopedia')}
					class="block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-medium text-slate-600"
				>
					{m.tut_done_atlas_btn()}
				</a>
			</div>
			{#if !data.alreadyCompleted}
				<Feedback context="tutorial-end" compact />
			{/if}
		</div>
	{/if}
</div>
