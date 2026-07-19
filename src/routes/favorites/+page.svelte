<script lang="ts">
	import type { PageServerData } from './$types';
	import * as m from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';

	let { data }: { data: PageServerData } = $props();
</script>

<div class="mx-auto max-w-xl space-y-4 px-4 pt-6 pb-8">
	<header class="space-y-1 px-1">
		<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase"
			>{m.fav_eyebrow()}</span
		>
		<h1 class="text-2xl font-bold tracking-tight">{m.fav_title()}</h1>
		<p class="text-sm text-slate-500">{m.fav_subtitle()}</p>
	</header>

	{#if data.favorites.length === 0}
		<div class="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
			<div class="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-2xl">
				⭐
			</div>
			<p class="text-sm text-slate-500">
				{m.fav_empty_line1()}<br />{m.fav_empty_line2()}
			</p>
		</div>
	{:else}
		<div class="grid grid-cols-3 gap-2">
			{#each data.favorites as f (f.photoId)}
				<a
					href={resolve(`/photo/${f.photoId}`)}
					class="group relative aspect-square overflow-hidden rounded-2xl bg-slate-950 shadow-sm transition active:scale-[0.98]"
					title={`${f.term} · ${f.category}`}
				>
					<img
						src="/api/photos/{f.photoId}/raw"
						alt={f.term}
						class="h-full w-full object-cover"
						loading="lazy"
					/>
					<div
						class="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2 py-1.5 text-xs font-medium text-white"
					>
						{f.term}
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>
