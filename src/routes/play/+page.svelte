<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import Feedback from '$lib/components/Feedback.svelte';
	import ReportButton from '$lib/components/ReportButton.svelte';
	import Attribution from '$lib/components/Attribution.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	type Reveal = {
		isCorrect: boolean;
		isUnknown: boolean;
		correctTerm: string;
		correctCategory: string;
		samples: { id: number; rawUrl: string }[];
	};

	type Step = 'pre' | 'q1' | 'r1' | 'followup';

	const ROUND_SIZE = 10;

	const MODE_META = {
		random: { label: m.play_mode_random, icon: '🎯', gradient: 'from-rust-700 to-ochre-600' },
		specialty: {
			label: m.play_mode_specialty,
			icon: '⭐',
			gradient: 'from-fuchsia-500 to-pink-600'
		},
		learn: { label: m.play_mode_learn, icon: '📚', gradient: 'from-sky-500 to-cyan-600' }
	} as const;

	const BINARY: { value: 'false' | 'unknown' | 'true'; label: () => string; accent: string }[] = [
		{ value: 'false', label: m.common_no, accent: 'border-red-300 bg-red-50 text-red-700' },
		{
			value: 'unknown',
			label: m.common_unknown,
			accent: 'border-slate-300 bg-white text-slate-500'
		},
		{
			value: 'true',
			label: m.common_yes,
			accent: 'border-emerald-300 bg-emerald-50 text-emerald-700'
		}
	];

	let step = $state<Step>('q1');
	/** Index do data.preQuestions — kterou pre-otázku (před kategorií) zrovna ukazujeme. */
	let preIdx = $state(0);
	/** Index do data.followUps — kterou follow-up otázku zrovna ukazujeme. */
	let followUpIdx = $state(0);
	let reveal = $state<Reveal | null>(null);
	let isFavorite = $state(false);
	let favPending = $state(false);
	let startedAt = $state(Date.now());
	let submitting = $state(false);

	// Session-level tracking for the 20-photo round.
	let progress = $state(0); // # photos fully completed in this round
	let correctCount = $state(0); // correct Q1 (category) answers in this round
	let totalScored = $state(0); // Q1 answers in this round (excluding 'unknown')
	let unknownCount = $state(0);
	let phase = $state<'playing' | 'done'>('playing');

	let mode = $derived(data.exhausted ? 'random' : data.mode);
	let modeMeta = $derived(MODE_META[mode as keyof typeof MODE_META] ?? MODE_META.random);

	$effect(() => {
		// Reset per-photo state whenever a new photo loads.
		if (!data.exhausted) {
			void data.photo.id;
			// Start with pre-category questions if any (none in learn mode), else the category.
			step = (data.preQuestions?.length ?? 0) > 0 ? 'pre' : 'q1';
			reveal = null;
			preIdx = 0;
			followUpIdx = 0;
			isFavorite = data.isFavorite;
			startedAt = Date.now();
		}
	});

	let currentPre = $derived(data.exhausted ? null : (data.preQuestions?.[preIdx] ?? null));
	let preCount = $derived(data.exhausted ? 0 : (data.preQuestions?.length ?? 0));
	let currentFollowUp = $derived(data.exhausted ? null : (data.followUps?.[followUpIdx] ?? null));
	let followUpCount = $derived(data.exhausted ? 0 : (data.followUps?.length ?? 0));
	/** Total questions per photo: pre + category + follow-ups (used for the "n / total" badge). */
	let totalSteps = $derived(preCount + 1 + followUpCount);

	/** Shape of a localized attribute question (shared by pre-questions and follow-ups). */
	type AttrQ = NonNullable<typeof currentFollowUp>;

	$effect(() => {
		// Warm browser cache: sample thumbs + the pre-picked next photo.
		if (reveal) {
			for (const s of reveal.samples) new Image().src = s.rawUrl;
			if (!data.exhausted && data.nextPhotoUrl) new Image().src = data.nextPhotoUrl;
		}
	});

	function continueAfterReveal() {
		// Learn mode is a single-question flow per photo; jump straight to the next.
		if (data.mode === 'learn' || followUpCount === 0) {
			void advanceAfterPhoto();
			return;
		}
		step = 'followup';
		followUpIdx = 0;
		startedAt = Date.now();
	}

	function nextPre() {
		if (preIdx + 1 < preCount) {
			preIdx += 1;
		} else {
			step = 'q1';
		}
		startedAt = Date.now();
	}

	function nextFollowUp() {
		if (followUpIdx + 1 < followUpCount) {
			followUpIdx += 1;
			startedAt = Date.now();
		} else {
			void advanceAfterPhoto();
		}
	}

	/** Learn mode: compute correctness locally; do NOT save to DB (no scoring). */
	function handleLearnAnswer(value: string) {
		if (data.exhausted || !data.correct) return;
		const isCorrect = value !== 'unknown' && value === data.correct.id;
		reveal = {
			isCorrect,
			isUnknown: value === 'unknown',
			correctTerm: data.correct.term,
			correctCategory: data.correct.category,
			samples: data.learnSamples ?? []
		};
		step = 'r1';
	}

	async function advanceAfterPhoto() {
		// One photo's mini-batch (or learn view) completed.
		progress += 1;
		if (progress >= ROUND_SIZE) {
			phase = 'done';
			void finalizeRound();
			return;
		}
		step = 'q1';
		reveal = null;
		await invalidateAll();
	}

	async function finalizeRound() {
		if (data.exhausted) return;
		try {
			const fd = new FormData();
			fd.set('mode', data.mode);
			fd.set('photosCompleted', String(progress));
			fd.set('totalScored', String(totalScored));
			fd.set('correctCount', String(correctCount));
			fd.set('unknownCount', String(unknownCount));
			await fetch('/play?/finishRound', { method: 'POST', body: fd });
		} catch {
			// Best-effort; round_session record is non-critical for current play.
		}
	}

	async function restartRound() {
		progress = 0;
		correctCount = 0;
		totalScored = 0;
		unknownCount = 0;
		phase = 'playing';
		step = 'q1';
		reveal = null;
		await invalidateAll();
	}

	function toggleFavoriteOptimistic(prev: boolean) {
		isFavorite = !prev;
	}
</script>

{#snippet attrCard(q: AttrQ, position: number, photoId: number, onDone: () => void)}
	<div
		class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
	>
		<div class="mb-4 flex items-center justify-between">
			<span
				class="rounded-full bg-warm-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-rust-700 uppercase"
				>{m.play_badge_attribute()}</span
			>
			<span class="text-[11px] text-slate-400">{position} / {totalSteps}</span>
		</div>
		<h2 class="text-xl font-bold tracking-tight">{q.question}</h2>
		{#if q.hint}
			<p class="mt-1 text-sm text-slate-500">{q.hint}</p>
		{/if}

		<form
			method="post"
			action="?/answer"
			use:enhance={() => {
				submitting = true;
				return async ({ result }) => {
					submitting = false;
					if (result.type === 'success') onDone();
				};
			}}
			class="mt-5 space-y-2"
		>
			<input type="hidden" name="field" value={q.key} />
			<input type="hidden" name="photoId" value={photoId} />
			<input type="hidden" name="durationMs" value={Date.now() - startedAt} />

			{#if q.type === 'binary'}
				<div class="grid grid-cols-3 gap-2">
					{#each BINARY as opt (opt.value)}
						<button
							type="submit"
							name="value"
							value={opt.value}
							disabled={submitting}
							class="flex h-16 items-center justify-center rounded-2xl border-2 text-base font-semibold shadow-sm transition active:scale-[0.97] disabled:opacity-50 {opt.accent}"
						>
							{opt.label()}
						</button>
					{/each}
				</div>
			{:else}
				<div class="grid grid-cols-1 gap-2 {q.options.length === 2 ? 'sm:grid-cols-2' : ''}">
					{#each q.options as opt (opt.value)}
						<button
							type="submit"
							name="value"
							value={opt.value}
							disabled={submitting}
							class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left text-base font-medium text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
						>
							{opt.label}
						</button>
					{/each}
				</div>
				<button
					type="submit"
					name="value"
					value="unknown"
					disabled={submitting}
					class="mt-2 w-full rounded-2xl border border-dashed border-slate-300 bg-transparent px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
				>
					{m.play_not_sure()}
				</button>
			{/if}
		</form>
	</div>
{/snippet}

{#if data.exhausted}
	<div class="mx-auto max-w-xl space-y-4 p-6 pt-24 text-center">
		<div
			class="mx-auto mb-2 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-rust-700 to-ochre-600 text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.6)]"
		>
			<svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
			</svg>
		</div>
		<h1 class="text-3xl font-bold tracking-tight">{m.play_exhausted_title()}</h1>
		<p class="text-slate-600">{m.play_exhausted_body()}</p>
	</div>
{:else if phase === 'done'}
	{@const accuracy = totalScored === 0 ? 0 : Math.round((100 * correctCount) / totalScored)}
	<div class="mx-auto max-w-xl space-y-5 px-4 pt-8 pb-8">
		<div class="space-y-3 text-center">
			<div
				class="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br {modeMeta.gradient} text-3xl shadow-[0_10px_30px_-10px_rgba(114,28,23,0.6)]"
			>
				🏁
			</div>
			<h1 class="text-3xl font-bold tracking-tight">{m.play_round_done()}</h1>
			<p class="text-sm text-slate-500">
				{modeMeta.icon}
				{modeMeta.label()}
			</p>
		</div>

		<div class="grid grid-cols-3 gap-2.5">
			<div
				class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
			>
				<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
					{m.play_stat_photos()}
				</p>
				<p class="mt-1 text-2xl font-bold tabular-nums">{progress}</p>
			</div>
			<div
				class="rounded-3xl bg-white p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
			>
				<p class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
					{m.play_stat_correct()}
				</p>
				<p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
					{correctCount}<span class="text-base text-slate-400">/{totalScored}</span>
				</p>
			</div>
			<div
				class="rounded-3xl bg-gradient-to-br {modeMeta.gradient} p-4 text-center text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.45)]"
			>
				<p class="text-[11px] font-medium tracking-wide uppercase opacity-80">
					{m.play_stat_accuracy()}
				</p>
				<p class="mt-1 text-2xl font-bold tabular-nums">{accuracy}%</p>
			</div>
		</div>

		{#if unknownCount > 0}
			<p class="text-center text-xs text-slate-500">
				{m.play_unknown_count_note({ n: unknownCount })}
			</p>
		{/if}

		<div class="space-y-2 pt-2">
			<button
				type="button"
				onclick={restartRound}
				class="w-full rounded-2xl bg-gradient-to-br {modeMeta.gradient} px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98]"
			>
				{m.play_next_round()}
			</button>
			<a
				href={resolve('/')}
				class="block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-medium text-slate-600"
			>
				{m.play_change_mode()}
			</a>
		</div>

		<Feedback context={`round-end-${mode}`} compact />
	</div>
{:else}
	<div class="mx-auto max-w-xl px-3 pt-3">
		<!-- PROGRESS BAR -->
		<div
			class="mb-3 rounded-full bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70"
		>
			<div class="mb-1.5 flex items-baseline justify-between text-xs">
				<a
					href={resolve('/')}
					class="flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900"
				>
					<span>{modeMeta.icon}</span>
					<span>{modeMeta.label()}</span>
				</a>
				<span class="font-semibold text-slate-500 tabular-nums">{progress + 1} / {ROUND_SIZE}</span>
			</div>
			<div class="h-1.5 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full bg-gradient-to-r {modeMeta.gradient} transition-all"
					style="width: {(100 * progress) / ROUND_SIZE}%;"
				></div>
			</div>
		</div>

		<!-- HERO foto karta -->
		<div
			class="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-slate-950 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)]"
		>
			<img
				src={data.photo.rawUrl}
				alt={m.play_artifact_alt()}
				class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
				loading="eager"
			/>
			<div
				class="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/40 to-transparent"
			></div>

			<div class="absolute top-3 left-3">
				<ReportButton photoId={data.photo.id} />
			</div>

			<form
				method="post"
				action="?/toggleFavorite"
				use:enhance={() => {
					const prev = isFavorite;
					toggleFavoriteOptimistic(prev);
					favPending = true;
					return async ({ result }) => {
						favPending = false;
						if (result.type === 'success' && result.data && 'favorited' in result.data) {
							isFavorite = result.data.favorited === true;
						} else {
							isFavorite = prev;
						}
					};
				}}
				class="absolute top-3 right-3"
			>
				<input type="hidden" name="photoId" value={data.photo.id} />
				<button
					type="submit"
					aria-label={isFavorite ? m.play_favorite_remove() : m.play_favorite_add()}
					disabled={favPending}
					class="grid h-11 w-11 place-items-center rounded-2xl bg-white/15 text-white backdrop-blur-xl transition active:scale-95 disabled:opacity-50"
				>
					{#if isFavorite}
						<svg
							class="h-5 w-5"
							viewBox="0 0 24 24"
							fill="#fbbf24"
							stroke="#fbbf24"
							stroke-width="1.5"
							><path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
							/></svg
						>
					{:else}
						<svg
							class="h-5 w-5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.5"
							><path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
							/></svg
						>
					{/if}
				</button>
			</form>
		</div>

		{#if data.attribution}
			<div class="mt-1.5 px-1">
				<Attribution att={data.attribution} />
			</div>
		{/if}

		<!-- DOTAZ / REVEAL -->
		<div class="mt-3 space-y-3">
			{#if step === 'pre' && currentPre}
				<!-- PRE: atribut(y) před kategorií (nezkreslená sebereflexe) -->
				{@render attrCard(currentPre, preIdx + 1, data.photo.id, nextPre)}
			{:else if data.mode === 'learn' && step === 'q1'}
				<!-- LEARN MODE q1: interaktivní výběr, lokálně vyhodnoceno, bez DB save -->
				<div
					class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
				>
					<div class="mb-4 flex items-center justify-between">
						<span
							class="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-sky-700 uppercase"
							>📚 {m.play_mode_learn()}</span
						>
						<span class="text-[11px] text-slate-400">{progress + 1} / {ROUND_SIZE}</span>
					</div>
					<h2 class="mb-4 text-xl font-bold tracking-tight">{m.play_q_category()}</h2>

					<div class="grid grid-cols-1 gap-2">
						{#each data.options as o (o.id)}
							<button
								type="button"
								onclick={() => handleLearnAnswer(o.id)}
								class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left text-base font-medium text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] active:bg-slate-100"
							>
								{o.term}
							</button>
						{/each}
						<button
							type="button"
							onclick={() => handleLearnAnswer('unknown')}
							class="mt-2 w-full rounded-2xl border border-dashed border-slate-300 bg-transparent px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50"
						>
							{m.play_unknown_category()}
						</button>
					</div>
				</div>
			{:else if step === 'q1'}
				<div
					class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
				>
					<div class="mb-4 flex items-center justify-between">
						<span
							class="rounded-full bg-warm-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-rust-700 uppercase"
							>{m.play_badge_category()}</span
						>
						<span class="text-[11px] text-slate-400">{preCount + 1} / {totalSteps}</span>
					</div>
					<h2 class="mb-4 text-xl font-bold tracking-tight">{m.play_q_category()}</h2>

					<form
						method="post"
						action="?/answer"
						use:enhance={() => {
							submitting = true;
							return async ({ result }) => {
								submitting = false;
								if (result.type === 'success' && result.data) {
									const d = result.data as {
										field?: string;
										isCorrect?: boolean;
										isUnknown?: boolean;
										correctTerm?: string;
										correctCategory?: string;
										samples?: { id: number; rawUrl: string }[];
									};
									if (d.field === 'category') {
										if (d.isUnknown) {
											unknownCount += 1;
										} else {
											totalScored += 1;
											if (d.isCorrect) correctCount += 1;
										}
										reveal = {
											isCorrect: Boolean(d.isCorrect),
											isUnknown: Boolean(d.isUnknown),
											correctTerm: d.correctTerm ?? '',
											correctCategory: d.correctCategory ?? '',
											samples: d.samples ?? []
										};
										step = 'r1';
									}
								}
							};
						}}
						class="space-y-2.5"
					>
						<input type="hidden" name="field" value="category" />
						<input type="hidden" name="photoId" value={data.photo.id} />
						<input type="hidden" name="durationMs" value={Date.now() - startedAt} />
						{#each data.options as o (o.id)}
							<input type="hidden" name="distractor" value={o.id} />
						{/each}

						<div class="grid grid-cols-1 gap-2">
							{#each data.options as o (o.id)}
								<button
									type="submit"
									name="value"
									value={o.id}
									disabled={submitting}
									class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left text-base font-medium text-slate-900 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] active:bg-slate-100 disabled:opacity-50"
								>
									{o.term}
								</button>
							{/each}
							<button
								type="submit"
								name="value"
								value="unknown"
								disabled={submitting}
								class="mt-2 w-full rounded-2xl border border-dashed border-slate-300 bg-transparent px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50"
							>
								{m.play_unknown_category()}
							</button>
						</div>
					</form>
				</div>
			{:else if step === 'r1' && reveal}
				<div class="space-y-3">
					<div
						class="overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
					>
						<div
							class="px-5 py-3 text-sm font-semibold {reveal.isCorrect
								? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
								: reveal.isUnknown
									? 'bg-gradient-to-r from-slate-500 to-slate-600 text-white'
									: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'}"
						>
							{reveal.isCorrect
								? m.play_reveal_correct()
								: reveal.isUnknown
									? m.play_reveal_unknown()
									: m.play_reveal_wrong()}
						</div>
						<div class="space-y-1 px-5 py-4">
							<p class="text-2xl font-bold tracking-tight text-slate-900">{reveal.correctTerm}</p>
							<p class="text-sm text-slate-500">
								<span class="text-slate-400">{m.play_category_label()}</span> · {reveal.correctCategory}
							</p>
						</div>
					</div>

					<button
						type="button"
						onclick={continueAfterReveal}
						class="w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-4 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.65)] transition active:scale-[0.98]"
					>
						{m.common_continue()}
					</button>

					{#if reveal.samples.length}
						<div
							class="mt-6 rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
						>
							<p class="mb-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">
								{m.play_more_samples()}
							</p>
							<div class="grid grid-cols-3 gap-2">
								{#each reveal.samples as s (s.id)}
									<div class="aspect-square overflow-hidden rounded-2xl bg-slate-950">
										<img src={s.rawUrl} alt="" class="h-full w-full object-cover" loading="lazy" />
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if step === 'followup' && currentFollowUp}
				{@render attrCard(currentFollowUp, preCount + 2 + followUpIdx, data.photo.id, nextFollowUp)}
			{/if}
		</div>
	</div>
{/if}
