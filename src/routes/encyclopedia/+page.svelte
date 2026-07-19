<script lang="ts">
	import type { PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';

	let { data }: { data: PageServerData } = $props();
</script>

<div class="mx-auto max-w-xl space-y-5 px-4 pt-6 pb-8">
	<header class="space-y-1 px-1">
		<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
			>{m.enc_eyebrow()}</span
		>
		<h1 class="text-3xl font-bold tracking-tight">{m.enc_title()}</h1>
		<p class="text-sm text-slate-500">
			{m.enc_intro()}
			{m.enc_categories_count({ n: data.categories.length })}
		</p>
	</header>

	<div class="grid grid-cols-2 gap-3">
		{#each data.categories as c (c.categoryCs)}
			<a
				href={resolve(`/encyclopedia/${c.slug}`)}
				class="group overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60 transition active:scale-[0.99]"
			>
				<div class="aspect-square overflow-hidden bg-slate-900">
					{#if c.coverUrl}
						<img
							src={c.coverUrl}
							alt={c.category}
							class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
							loading="lazy"
						/>
					{/if}
				</div>
				<div class="p-3">
					<p class="line-clamp-2 text-sm leading-tight font-bold tracking-tight text-slate-900">
						{c.category}
					</p>
					<p class="mt-1 text-[11px] text-slate-500 tabular-nums">
						{m.enc_terms_count({ n: c.termCount })}
						<span class="text-slate-300">·</span>
						{m.enc_photos_count({ n: c.photoCount })}
					</p>
				</div>
			</a>
		{/each}
	</div>
</div>
