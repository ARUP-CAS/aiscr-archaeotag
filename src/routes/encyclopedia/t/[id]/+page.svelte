<script lang="ts">
	import type { PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';

	let { data }: { data: PageServerData } = $props();
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	<a
		href={resolve(`/encyclopedia/${data.categorySlug}`)}
		class="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-700"
	>
		<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
			><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg
		>
		{data.term.category}
	</a>

	<header class="space-y-1 px-1">
		<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
			>{m.enc_term_eyebrow()}</span
		>
		<h1 class="text-3xl font-bold tracking-tight">{data.term.term}</h1>
		<p class="pt-1 text-sm text-slate-600">
			{m.enc_category_label()}
			<span class="font-semibold text-slate-800">{data.term.category}</span>
			<span class="text-slate-400">·</span>
			{m.enc_photos_total_count({ n: data.totalCount })}
		</p>
	</header>

	<div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
		{#each data.photos as p (p.id)}
			<a
				href={resolve(`/photo/${p.id}`)}
				class="group aspect-square overflow-hidden rounded-2xl bg-slate-950 shadow-sm transition active:scale-[0.97]"
			>
				<img
					src={p.rawUrl}
					alt={data.term.term}
					class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
					loading="lazy"
				/>
			</a>
		{/each}
	</div>

	{#if data.totalCount > data.photos.length}
		<p class="text-center text-xs text-slate-500">
			{m.enc_showing_random({ shown: data.photos.length, total: data.totalCount })}
		</p>
	{/if}
</div>
