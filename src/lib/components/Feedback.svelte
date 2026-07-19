<script lang="ts">
	import * as m from '$lib/paraglide/messages';

	let { context = 'menu', compact = false }: { context?: string; compact?: boolean } = $props();

	let rating = $state(0);
	let hover = $state(0);
	let text = $state('');
	let submitting = $state(false);
	let done = $state(false);
	let error = $state<string | null>(null);

	const labels = $derived([
		m.feedback_star_1(),
		m.feedback_star_2(),
		m.feedback_star_3(),
		m.feedback_star_4(),
		m.feedback_star_5()
	]);

	async function submit() {
		if (rating < 1 || rating > 5) {
			error = m.feedback_err_rating_required();
			return;
		}
		submitting = true;
		error = null;
		try {
			const res = await fetch('/api/feedback', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ rating, text: text.trim(), context })
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			done = true;
		} catch {
			error = m.feedback_err_submit();
		} finally {
			submitting = false;
		}
	}

	function reset() {
		rating = 0;
		hover = 0;
		text = '';
		done = false;
		error = null;
	}
</script>

<div
	class="rounded-[28px] bg-white {compact
		? 'p-4'
		: 'p-5'} shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/60"
>
	{#if done}
		<div class="space-y-2 text-center">
			<div class="mx-auto grid h-10 w-10 place-items-center rounded-2xl bg-emerald-100 text-xl">
				💛
			</div>
			<p class="text-sm font-semibold text-slate-900">{m.feedback_thanks_title()}</p>
			<p class="text-xs text-slate-500">{m.feedback_thanks_subtitle()}</p>
			<button
				type="button"
				onclick={reset}
				class="mt-2 text-xs font-medium text-rust-700 hover:underline"
			>
				{m.feedback_send_another()}
			</button>
		</div>
	{:else}
		<div class="mb-3">
			<h2 class="text-sm font-semibold text-slate-900">{m.feedback_title()}</h2>
			<p class="text-xs text-slate-500">{m.feedback_subtitle()}</p>
		</div>

		<!-- Stars -->
		<div class="flex items-center gap-1.5">
			{#each [1, 2, 3, 4, 5] as n (n)}
				<button
					type="button"
					aria-label={m.feedback_star_aria({ n })}
					onmouseenter={() => (hover = n)}
					onmouseleave={() => (hover = 0)}
					onclick={() => (rating = n)}
					class="grid h-10 w-10 place-items-center rounded-xl transition hover:bg-warm-100 active:scale-90"
				>
					<svg
						class="h-7 w-7 transition {(hover || rating) >= n
							? 'text-ochre-600'
							: 'text-slate-300'}"
						viewBox="0 0 24 24"
						fill={(hover || rating) >= n ? 'currentColor' : 'none'}
						stroke="currentColor"
						stroke-width="1.8"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
						/>
					</svg>
				</button>
			{/each}
			{#if rating > 0 || hover > 0}
				<span class="ml-2 text-xs font-medium text-slate-600">
					{labels[(hover || rating) - 1]}
				</span>
			{/if}
		</div>

		<textarea
			bind:value={text}
			rows="3"
			maxlength="2000"
			placeholder={m.feedback_placeholder()}
			class="focus:ring-rust-100 mt-3 w-full resize-y rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-rust-700 focus:ring-2 focus:outline-none"
		></textarea>

		{#if error}
			<p class="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
		{/if}

		<button
			type="button"
			disabled={submitting || rating < 1}
			onclick={submit}
			class="mt-3 w-full rounded-2xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(114,28,23,0.55)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
		>
			{submitting ? m.feedback_submitting() : m.feedback_submit()}
		</button>
	{/if}
</div>
