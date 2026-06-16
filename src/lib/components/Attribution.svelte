<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import type { Attribution } from '$lib/license';

	// Concise photo credit / license line (CC BY attribution compliance).
	let { att, tone = 'light' }: { att: Attribution; tone?: 'light' | 'dark' } = $props();

	const base = $derived(tone === 'dark' ? 'text-white/70' : 'text-slate-400');
	const link = $derived(
		tone === 'dark' ? 'text-white/90 underline' : 'text-slate-500 underline hover:text-slate-700'
	);
</script>

<p class="text-[11px] leading-relaxed {base}">
	{#if att.author}<span>{att.author}</span> · {/if}
	{#if att.title}<span class="italic">{att.title}</span> · {/if}
	<a href={att.sourceUrl} target="_blank" rel="noopener external" class={link}>{att.providerName}</a>
	{#if att.recordId}<span> · {att.recordId}</span>{/if}
	·
	<a href={att.licenseUrl} target="_blank" rel="noopener external" class={link}>{att.license}</a>
</p>
