<script lang="ts">
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	type BeforeInstallPromptEvent = Event & {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	};

	const DISMISS_KEY = 'archaeotag-install-dismissed-until';
	const SNOOZE_DAYS = 7;

	let isStandalone = $state(false);
	let isIOS = $state(false);
	let canInstall = $state(false);
	let deferredPrompt: BeforeInstallPromptEvent | null = null;
	let visible = $state(false);

	function isDismissed(): boolean {
		try {
			const ts = Number(localStorage.getItem(DISMISS_KEY) ?? '0');
			return Number.isFinite(ts) && Date.now() < ts;
		} catch {
			return false;
		}
	}

	function snooze() {
		try {
			localStorage.setItem(DISMISS_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
		} catch {
			// ignore
		}
		visible = false;
	}

	async function doInstall() {
		if (!deferredPrompt) return;
		await deferredPrompt.prompt();
		const choice = await deferredPrompt.userChoice;
		deferredPrompt = null;
		canInstall = false;
		visible = false;
		if (choice.outcome === 'dismissed') snooze();
	}

	onMount(() => {
		// Detect standalone (already installed)
		isStandalone =
			window.matchMedia('(display-mode: standalone)').matches ||
			// iOS Safari uses this property
			(navigator as unknown as { standalone?: boolean }).standalone === true;

		if (isStandalone) return;

		// Detect iOS (Safari has no beforeinstallprompt — needs manual instructions)
		isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);

		// Don't re-nag if user dismissed recently
		if (isDismissed()) return;

		let showTimer: ReturnType<typeof setTimeout> | undefined;
		let iosTimer: ReturnType<typeof setTimeout> | undefined;

		// Android Chrome / Edge: capture the prompt event
		const onBeforeInstall = (e: Event) => {
			e.preventDefault();
			deferredPrompt = e as BeforeInstallPromptEvent;
			canInstall = true;
			// Show banner after small delay so it doesn't jump in immediately
			showTimer = setTimeout(() => (visible = true), 1500);
		};
		window.addEventListener('beforeinstallprompt', onBeforeInstall);

		// iOS: show instructions banner after a delay
		if (isIOS) {
			iosTimer = setTimeout(() => (visible = true), 3000);
		}

		// Hide if user later installs via menu
		const onAppInstalled = () => {
			visible = false;
			canInstall = false;
		};
		window.addEventListener('appinstalled', onAppInstalled);

		return () => {
			window.removeEventListener('beforeinstallprompt', onBeforeInstall);
			window.removeEventListener('appinstalled', onAppInstalled);
			if (showTimer) clearTimeout(showTimer);
			if (iosTimer) clearTimeout(iosTimer);
		};
	});
</script>

{#if visible && !isStandalone}
	<div
		class="fixed inset-x-3 z-40 mx-auto max-w-md rounded-3xl bg-white p-4 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.30)] ring-1 ring-slate-200/70"
		style="bottom: calc(env(safe-area-inset-bottom) + 6.5rem);"
	>
		<div class="flex items-start gap-3">
			<img src="/archaeotag-logo.svg" alt="" class="h-12 w-12 shrink-0" />
			<div class="min-w-0 flex-1">
				<p class="text-sm font-bold tracking-tight text-slate-900">
					{m.install_title()}
				</p>
				{#if canInstall}
					<p class="mt-0.5 text-xs text-slate-600">
						{m.install_benefits()}
					</p>
					<div class="mt-3 flex gap-2">
						<button
							type="button"
							onclick={doInstall}
							class="rounded-xl bg-gradient-to-br from-rust-700 to-ochre-600 px-4 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
						>
							{m.install_button()}
						</button>
						<button
							type="button"
							onclick={snooze}
							class="rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-700"
						>
							{m.install_later()}
						</button>
					</div>
				{:else if isIOS}
					<p class="mt-0.5 text-xs text-slate-600">
						{m.install_ios_intro()}
					</p>
					<ol class="mt-2 space-y-1.5 text-xs text-slate-700">
						<li class="flex items-center gap-2">
							<span
								class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-warm-100 text-[10px] font-bold text-rust-700"
								>1</span
							>
							<span>
								{m.install_ios_step1_before()}
								<svg
									class="-mt-0.5 inline-block h-4 w-4 align-middle text-rust-700"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline
										points="16 6 12 2 8 6"
									/><line x1="12" y1="2" x2="12" y2="15" /></svg
								>
								<strong>{m.install_ios_step1_share()}</strong>
								{m.install_ios_step1_after()}
							</span>
						</li>
						<li class="flex items-center gap-2">
							<span
								class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-warm-100 text-[10px] font-bold text-rust-700"
								>2</span
							>
							<span
								>{m.install_ios_step2_before()}
								<strong>{m.install_ios_step2_action()}</strong></span
							>
						</li>
					</ol>
					<div class="mt-3 flex justify-end">
						<button
							type="button"
							onclick={snooze}
							class="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
						>
							{m.install_got_it()}
						</button>
					</div>
				{/if}
			</div>
			<button
				type="button"
				onclick={snooze}
				aria-label={m.common_close()}
				class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
					><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg
				>
			</button>
		</div>
	</div>
{/if}
