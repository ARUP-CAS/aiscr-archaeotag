<script lang="ts">
	import type { PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';

	let { data }: { data: PageServerData } = $props();
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	<a
		href={resolve('/encyclopedia')}
		class="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-700"
	>
		<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
			><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg
		>
		{m.enc_title()}
	</a>

	<header class="space-y-1 px-1">
		<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
			>{m.enc_category_eyebrow()}</span
		>
		<h1 class="text-3xl font-bold tracking-tight">{data.category.category}</h1>
		<p class="pt-1 text-sm text-slate-600">
			{m.enc_terms_with_photos_count({ n: data.terms.length })}
		</p>
	</header>

	<div class="grid grid-cols-1 gap-3">
		{#each data.terms as t (t.id)}
			<a
				href={resolve(`/encyclopedia/t/${t.id}`)}
				class="group flex gap-3 overflow-hidden rounded-[28px] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60 transition active:scale-[0.99]"
			>
				<div class="aspect-square h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-slate-900">
					{#if t.coverUrl}
						<img
							src={t.coverUrl}
							alt={t.term}
							class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
							loading="lazy"
						/>
					{/if}
				</div>
				<div class="min-w-0 flex-1 self-center">
					<p class="text-base font-bold tracking-tight text-slate-900">{t.term}</p>
					<p class="mt-1 text-xs font-semibold text-slate-500 tabular-nums">
						{m.enc_photos_count({ n: t.photoCount })}
					</p>
				</div>
				<svg
					class="h-5 w-5 shrink-0 self-center text-slate-300"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="m8.25 4.5 7.5 7.5-7.5 7.5"
					/></svg
				>
			</a>
		{/each}
	</div>
</div>
