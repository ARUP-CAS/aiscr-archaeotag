<script lang="ts">
	import type { PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';

	let { data }: { data: PageServerData } = $props();

	type Best = number | null;

	const MODES: {
		id: 'random' | 'specialty' | 'learn' | 'speed';
		label: () => string;
		subtitle: () => string;
		icon: string;
		href: string;
		gradient: string;
		shadow: string;
	}[] = [
		{
			id: 'random',
			label: () => m.home_mode_random(),
			subtitle: () => m.home_mode_random_desc(),
			icon: '🎯',
			href: '/play?mode=random',
			gradient: 'from-rust-700 to-ochre-600',
			shadow: 'shadow-[0_10px_30px_-10px_rgba(114,28,23,0.50)]'
		},
		{
			id: 'specialty',
			label: () => m.home_mode_specialty(),
			subtitle: () => m.home_mode_specialty_desc(),
			icon: '⭐',
			href: '/play?mode=specialty',
			gradient: 'from-fuchsia-500 to-pink-600',
			shadow: 'shadow-[0_10px_30px_-10px_rgba(217,70,239,0.50)]'
		},
		{
			id: 'learn',
			label: () => m.home_mode_learn(),
			subtitle: () => m.home_mode_learn_desc(),
			icon: '📚',
			href: '/play?mode=learn',
			gradient: 'from-sky-500 to-cyan-600',
			shadow: 'shadow-[0_10px_30px_-10px_rgba(14,165,233,0.50)]'
		},
		{
			id: 'speed',
			label: () => m.home_mode_speed(),
			subtitle: () => m.home_mode_speed_desc(),
			icon: '⚡',
			href: '/speed',
			gradient: 'from-amber-500 to-orange-600',
			shadow: 'shadow-[0_10px_30px_-10px_rgba(245,158,11,0.50)]'
		}
	];

	function bestLabel(id: string): string | null {
		const b = data.bestByMode[id as keyof typeof data.bestByMode] as Best | undefined;
		if (b == null) return null;
		if (id === 'speed') return m.home_best_speed({ n: b });
		return m.home_best_round({ n: b });
	}

	const accuracy = $derived(
		data.totals.total === 0 ? null : Math.round((100 * data.totals.correct) / data.totals.total)
	);
	const questsDone = $derived(data.dailyQuests.filter((q) => q.done).length);
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	<!-- HEADER -->
	<header class="flex items-start justify-between gap-3 px-1">
		<div>
			<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
				>{m.home_pick_mode()}</span
			>
			<h1 class="text-3xl font-bold tracking-tight">{m.home_greeting({ name: data.userName })}</h1>
			{#if accuracy !== null}
				<p class="text-sm text-slate-500">
					{m.home_total_label()}
					<span class="font-semibold text-slate-700 tabular-nums"
						>{data.totals.correct} / {data.totals.total}</span
					>
					<span class="text-slate-400">·</span>
					<span class="font-semibold text-slate-700 tabular-nums">{accuracy} %</span>
				</p>
			{:else}
				<p class="text-sm text-slate-500">{m.home_pick_mode_start()}</p>
			{/if}
		</div>
		<!-- STREAK CHIP -->
		<div
			class="flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-br {data.streak > 0
				? 'from-orange-500 to-red-500'
				: 'from-slate-300 to-slate-400'} px-3 py-1.5 text-sm font-bold text-white shadow-[0_4px_12px_rgba(249,115,22,0.30)]"
			title={m.home_streak_tooltip()}
		>
			<span class="text-base leading-none">{data.streak > 0 ? '🔥' : '🌱'}</span>
			<span class="tabular-nums">{data.streak}</span>
		</div>
	</header>

	<!-- DAILY CHALLENGE BANNER -->
	<a
		href={resolve('/daily')}
		class="group flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-5 text-white shadow-[0_12px_32px_-8px_rgba(245,158,11,0.55)] transition active:scale-[0.99]"
	>
		<div
			class="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-2xl backdrop-blur"
		>
			📅
		</div>
		<div class="min-w-0 flex-1">
			<p class="text-xs font-semibold tracking-wide uppercase opacity-80">{m.home_daily_title()}</p>
			<p class="text-base font-bold tracking-tight">
				{#if data.dailyToday.played}
					{m.home_daily_done({
						correct: data.dailyToday.correct,
						total: data.dailyToday.total || 10
					})}
				{:else}
					{m.home_daily_subtitle()}
				{/if}
			</p>
			<p class="text-xs opacity-80">
				{#if data.dailyToday.played}
					{m.home_daily_played_hint()}
				{:else}
					{m.home_daily_unplayed_hint()}
				{/if}
			</p>
		</div>
		<svg
			class="h-5 w-5 shrink-0 opacity-70"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
		>
			<path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
		</svg>
	</a>

	<!-- DAILY QUESTS -->
	<section
		class="rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
	>
		<div class="mb-3">
			<div class="flex items-baseline justify-between">
				<h2 class="text-sm font-semibold text-slate-900">{m.home_progress_title()}</h2>
				<span class="text-xs font-semibold text-slate-500 tabular-nums">
					{questsDone} / {data.dailyQuests.length}
				</span>
			</div>
			<p class="mt-0.5 text-[11px] text-slate-400">{m.home_progress_auto()}</p>
			<!-- Progress bar -->
			<div class="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full bg-gradient-to-r from-rust-700 to-ochre-600 transition-all"
					style="width: {(100 * questsDone) / data.dailyQuests.length}%;"
				></div>
			</div>
		</div>
		<ul class="space-y-1.5">
			{#each data.dailyQuests as q (q.id)}
				<li class="flex items-start gap-2.5 text-sm">
					{#if q.done}
						<svg
							class="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="3"
							aria-hidden="true"
						>
							<path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
						</svg>
						<span class="text-slate-400 line-through">{q.label}</span>
					{:else}
						<svg
							class="mt-0.5 h-4 w-4 shrink-0 text-slate-300"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							aria-hidden="true"
						>
							<circle cx="12" cy="12" r="9" />
						</svg>
						<span class="text-slate-700">{q.label}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<!-- MODE CARDS -->
	<div class="space-y-3">
		{#each MODES as mode (mode.id)}
			{@const best = bestLabel(mode.id)}
			<a
				href={resolve(mode.href as Pathname)}
				class="group flex items-center gap-4 rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60 transition active:scale-[0.99]"
			>
				<div
					class="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br {mode.gradient} text-2xl text-white {mode.shadow}"
				>
					{mode.icon}
				</div>
				<div class="min-w-0 flex-1">
					<p class="text-base font-bold tracking-tight text-slate-900">{mode.label()}</p>
					<p class="text-sm text-slate-500">{mode.subtitle()}</p>
					{#if best}
						<p class="mt-0.5 text-xs font-semibold text-emerald-700 tabular-nums">🏆 {best}</p>
					{/if}
				</div>
				<svg
					class="h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-slate-500"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				>
					<path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
				</svg>
			</a>
		{/each}
	</div>
</div>
