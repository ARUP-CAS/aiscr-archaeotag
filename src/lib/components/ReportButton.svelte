<script lang="ts">
	import { tick } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	// Flag-style button that opens a small popover to report a problematic photo.
	let { photoId, triggerClass = '' }: { photoId: number; triggerClass?: string } = $props();

	const REASONS = [
		{ value: 'nonsense', label: () => m.report_reason_nonsense() },
		{ value: 'placeholder', label: () => m.report_reason_placeholder() },
		{ value: 'wrong_category', label: () => m.report_reason_wrong_category() },
		{ value: 'other', label: () => m.report_reason_other() }
	];

	let open = $state(false);
	let sent = $state(false);
	let pending = $state(false);
	let reason = $state('');
	let note = $state('');

	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	// The panel is position: fixed so the photo card's overflow-hidden cannot clip it (#1), and
	// it is clamped to the viewport: the trigger sits at the left edge of the photo, so a panel
	// anchored to the trigger's right edge used to open off-screen on narrow phones.
	const MARGIN = 8;
	const PANEL_WIDTH = 256;
	let pos = $state({ top: 0, left: 0, width: PANEL_WIDTH });

	function place() {
		if (!triggerEl) return;
		const r = triggerEl.getBoundingClientRect();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const width = Math.min(PANEL_WIDTH, vw - 2 * MARGIN);
		const left = Math.min(Math.max(r.left, MARGIN), vw - width - MARGIN);
		const height = panelEl?.offsetHeight ?? 0;
		let top = r.bottom + MARGIN;
		// Not enough room below: open above the trigger, or pin to the bottom edge.
		if (height && top + height > vh - MARGIN) {
			const above = r.top - MARGIN - height;
			top = above >= MARGIN ? above : Math.max(MARGIN, vh - height - MARGIN);
		}
		pos = { top, left, width };
	}

	async function submit() {
		if (!reason || pending) return;
		pending = true;
		try {
			const res = await fetch('/api/report', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ photoId, reason, note })
			});
			if (res.ok) {
				sent = true;
				closeTimer = setTimeout(() => {
					open = false;
				}, 1200);
			}
		} catch {
			// ignore — keep popover open so the user can retry
		} finally {
			pending = false;
		}
	}

	function onKeydown(e: KeyboardEvent) {
		if (open && e.key === 'Escape') open = false;
	}

	// Move focus into the panel when it opens, restore to the trigger when it closes.
	$effect(() => {
		if (open) {
			place();
			// Second pass once the panel is rendered and its height is known.
			tick().then(() => {
				place();
				panelEl?.querySelector('button')?.focus();
			});
		} else {
			tick().then(() => triggerEl?.focus());
		}
	});

	$effect(() => {
		return () => {
			if (closeTimer) clearTimeout(closeTimer);
		};
	});
</script>

<svelte:window
	onkeydown={onKeydown}
	onresize={() => open && place()}
	onscroll={() => open && place()}
/>

<div class="relative">
	<button
		type="button"
		bind:this={triggerEl}
		onclick={() => (open = !open)}
		aria-label={m.report_aria()}
		title={m.report_aria()}
		class={triggerClass ||
			'grid h-11 w-11 place-items-center rounded-2xl bg-white/15 text-white backdrop-blur-xl transition active:scale-95'}
	>
		<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
			<path stroke-linecap="round" stroke-linejoin="round" d="M3 3v18M3 4h12l-1.5 4L15 12H3" />
		</svg>
	</button>

	{#if open}
		<!-- backdrop to close on outside click (non-focusable, not in tab order) -->
		<div
			class="fixed inset-0 z-40 cursor-default"
			role="presentation"
			onclick={() => (open = false)}
		></div>
		<div
			bind:this={panelEl}
			class="fixed z-50 max-h-[calc(100vh-1rem)] overflow-y-auto rounded-2xl bg-white p-3 text-left shadow-[0_12px_40px_-8px_rgba(15,23,42,0.35)] ring-1 ring-slate-200"
			style="top: {pos.top}px; left: {pos.left}px; width: {pos.width}px;"
		>
			{#if sent}
				<p class="px-1 py-3 text-center text-sm font-medium text-emerald-600">
					{m.report_thanks()}
				</p>
			{:else}
				<p class="px-1 pb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
					{m.report_title()}
				</p>
				<div class="space-y-1">
					{#each REASONS as r (r.value)}
						<button
							type="button"
							aria-pressed={reason === r.value}
							onclick={() => (reason = r.value)}
							class="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition {reason ===
							r.value
								? 'bg-rust-700 text-white'
								: 'text-slate-700 hover:bg-slate-100'}"
						>
							{r.label()}
						</button>
					{/each}
				</div>
				<textarea
					bind:value={note}
					placeholder={m.report_note_placeholder()}
					rows="2"
					class="mt-2 w-full resize-none rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-rust-700 focus:outline-none"
				></textarea>
				<button
					type="button"
					onclick={submit}
					disabled={!reason || pending}
					class="mt-2 w-full rounded-xl bg-rust-700 px-3 py-2 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40"
				>
					{pending ? m.report_sending() : m.report_submit()}
				</button>
			{/if}
		</div>
	{/if}
</div>
