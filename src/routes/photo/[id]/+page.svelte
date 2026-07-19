<script lang="ts">
	import { enhance } from '$app/forms';
	import ReportButton from '$lib/components/ReportButton.svelte';
	import Attribution from '$lib/components/Attribution.svelte';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { PageServerData } from './$types';

	let { data }: { data: PageServerData } = $props();

	let isFavorite = $state(false);
	let favPending = $state(false);

	$effect(() => {
		void data.photo.id;
		isFavorite = data.isFavorite;
	});
</script>

<div class="mx-auto max-w-xl space-y-4 px-3 pt-3 pb-8">
	<!-- HERO foto karta -->
	<div
		class="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-slate-950 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)]"
	>
		<img
			src={data.photo.rawUrl}
			alt={data.category.term}
			class="absolute inset-0 m-auto max-h-full max-w-full object-contain"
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
				isFavorite = !prev;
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
			<button
				type="submit"
				aria-label={isFavorite ? m.photo_favorite_remove() : m.photo_favorite_add()}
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
		<div class="px-1">
			<Attribution att={data.attribution} />
		</div>
	{/if}

	<!-- Kategorie info -->
	<section
		class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
	>
		<span
			class="rounded-full bg-warm-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-rust-700 uppercase"
			>{data.category.category}</span
		>
		<h1 class="mt-2 text-2xl font-bold tracking-tight">{data.category.term}</h1>
	</section>

	<!-- Moje odpovědi -->
	{#if data.myAnswers.length > 0}
		<section class="space-y-2">
			<h2 class="px-1 text-sm font-semibold text-slate-900">{m.photo_my_answers()}</h2>
			<div
				class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
			>
				{#each data.myAnswers as a, i (i)}
					<div
						class="flex items-center gap-3 px-4 py-3 text-sm {i > 0
							? 'border-t border-slate-100'
							: ''}"
					>
						<span
							class="h-2.5 w-2.5 shrink-0 rounded-full {a.value === 'unknown'
								? 'bg-slate-300'
								: a.isCorrect === true
									? 'bg-emerald-500'
									: a.isCorrect === false
										? 'bg-red-400'
										: 'bg-rust-700'}"
						></span>
						<span class="w-24 shrink-0 text-xs font-medium tracking-wide text-slate-400 uppercase"
							>{a.fieldLabel}</span
						>
						<span class="flex-1 truncate text-slate-800">{a.valueLabel}</span>
						{#if a.confidence !== null}
							<span
								class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums"
								>conf {a.confidence}</span
							>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{:else}
		<p class="px-1 text-sm text-slate-500">{m.photo_no_answers_yet()}</p>
	{/if}

	<!-- Komunitní statistika -->
	{#if data.communityFields.length > 0}
		<section class="space-y-2">
			<h2 class="px-1 text-sm font-semibold text-slate-900">{m.photo_others_said()}</h2>
			{#each data.communityFields as f (f.field)}
				<div
					class="space-y-2.5 rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/60"
				>
					<div class="flex items-baseline justify-between">
						<span class="text-sm font-semibold text-slate-900">{f.label}</span>
						<span class="text-xs text-slate-500">{m.photo_answers_count({ n: f.total })}</span>
					</div>
					<div class="space-y-2">
						{#each f.items as item (item.value)}
							<div class="flex items-center gap-2 text-xs">
								<span class="w-24 shrink-0 truncate font-medium text-slate-700">{item.label}</span>
								<div class="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
									<div
										class="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-rust-700 to-ochre-600"
										style="width: {item.pct}%;"
									></div>
								</div>
								<span class="w-12 shrink-0 text-right font-semibold text-slate-700 tabular-nums">
									{Math.round(item.pct)}%
								</span>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</section>
	{/if}

	<a
		href={resolve('/me')}
		class="mt-2 block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-medium text-slate-600 transition hover:bg-slate-50"
	>
		{m.photo_back_to_profile()}
	</a>
</div>
