<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type CoachSource } from '$lib/api';
	import Card from '$lib/components/Card.svelte';

	interface Msg {
		role: 'user' | 'coach';
		text: string;
		/** For a coach reply: how it was reached, so the page can label it. */
		kind?: 'answer' | 'declined' | 'refused' | 'safety';
		/** What the answer leaned on, named for the runner. */
		sources?: CoachSource[];
	}

	let messages = $state<Msg[]>([]);
	let input = $state('');
	let sending = $state(false);
	let failure = $state<'error' | 'rate_limited' | null>(null);
	let announcement = $state('');
	let composerHeight = $state(0);
	/** The last question asked, so a failed send can be retried in place. */
	let lastQuestion = $state('');

	const STORAGE_KEY = 'stride.coach.chat.v1';

	const starters = [
		'How hard should today feel?',
		'Should I move a session if I am sore?',
		'Am I ready to increase my long run?',
	];

	onMount(() => {
		try {
			const raw = sessionStorage.getItem(STORAGE_KEY);
			const parsed = raw ? (JSON.parse(raw) as Msg[]) : [];
			if (Array.isArray(parsed)) {
				messages = parsed.filter(
					(m) => m && (m.role === 'user' || m.role === 'coach') && typeof m.text === 'string',
				);
			}
		} catch {
			// A corrupt or unavailable store just starts the chat empty.
		}
		scrollToBottom();
	});

	// Keep the chat for the life of the tab, so a tab switch or a reload does not
	// lose it. It is deliberately session-only: nothing is written to the server.
	$effect(() => {
		const snapshot = JSON.stringify(messages);
		try {
			sessionStorage.setItem(STORAGE_KEY, snapshot);
		} catch {
			// Storage full or blocked; the chat simply does not persist.
		}
	});

	function scrollToBottom() {
		requestAnimationFrame(() => {
			window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
		});
	}

	async function send(text: string, appendUser = true) {
		const q = text.trim();
		if (!q || sending) return;
		if (appendUser) messages = [...messages, { role: 'user', text: q }];
		lastQuestion = q;
		input = '';
		sending = true;
		failure = null;
		announcement = '';
		scrollToBottom();
		const res = await api.chat(q);
		if (res.ok) {
			messages = [
				...messages,
				{ role: 'coach', text: res.reply, kind: res.kind, sources: res.sources },
			];
			announcement = `Coach: ${res.reply}`;
		} else {
			failure = res.reason === 'rate_limited' ? 'rate_limited' : 'error';
		}
		sending = false;
		scrollToBottom();
	}

	function retry() {
		if (lastQuestion) void send(lastQuestion, false);
	}

	function onSubmit(e: SubmitEvent) {
		e.preventDefault();
		void send(input);
	}

	/** Distinct source labels, in order, so a repeated source shows once. */
	function sourceLabels(sources?: CoachSource[]): string[] {
		if (!sources?.length) return [];
		return [...new Set(sources.map((s) => s.label))];
	}
</script>

<header class="mb-6">
	<p class="eyebrow">Coach</p>
	<h1 class="page-title mt-1">Ask about your training</h1>
	<p class="mt-0.5 text-sm text-steel">
		Answers use your plan, your logged runs and the same research as each session. Not medical advice.
	</p>
</header>

{#if messages.length === 0}
	<Card>
		<p class="text-sm text-steel">Common questions:</p>
		<div class="mt-3 flex flex-col gap-2">
			{#each starters as s (s)}
				<button
					type="button"
					onclick={() => send(s)}
					class="rounded-md border border-hairline px-4 py-3 text-left text-sm hover:border-signal hover:text-signal-ink"
				>
					{s}
				</button>
			{/each}
		</div>
	</Card>
{:else}
	<ul class="space-y-5">
		{#each messages as m, i (i)}
			<li>
				{#if m.role === 'user'}
					<div class="flex justify-end">
						<Card tone="sunken">
							<p class="text-sm">{m.text}</p>
						</Card>
					</div>
				{:else}
					<div class="flex gap-3">
						<span class="mt-0.5 shrink-0 eyebrow">Coach</span>
						<div class="min-w-0 flex-1">
							{#if m.kind === 'declined'}
								<p class="mb-1 text-xs text-steel">Outside what I cover</p>
							{:else if m.kind === 'refused'}
								<p class="mb-1 text-xs text-steel">Something I will not help with</p>
							{:else if m.kind === 'safety'}
								<p class="mb-1 text-xs text-steel">Before you train</p>
							{/if}
							<p class="whitespace-pre-line break-words text-sm leading-relaxed">{m.text}</p>
							{#if sourceLabels(m.sources).length}
								<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
									<span class="text-xs text-steel">Used:</span>
									{#each sourceLabels(m.sources) as label (label)}
										<span class="rounded-full border border-hairline px-2 py-0.5 text-xs text-steel">{label}</span>
									{/each}
								</div>
							{/if}
						</div>
					</div>
				{/if}
			</li>
		{/each}
		{#if sending}
			<li>
				<div class="flex gap-3">
					<span class="mt-0.5 shrink-0 eyebrow">Coach</span>
					<div class="flex-1 text-sm text-steel">
						<span class="breathe inline-block h-2 w-2 rounded-full bg-signal-ink align-middle" aria-hidden="true"></span>
						<span class="ml-2 align-middle">Thinking, using your plan and logs</span>
					</div>
				</div>
			</li>
		{/if}
	</ul>
{/if}

{#if failure === 'rate_limited'}
	<div role="alert" class="mt-5 flex items-start justify-between gap-3 rounded-lg border border-hairline bg-sunken px-4 py-3 text-sm">
		<span>You have reached the coach limit for now. It resets within the hour.</span>
	</div>
{:else if failure === 'error'}
	<div role="alert" class="mt-5 flex items-center justify-between gap-3 rounded-lg border border-hairline bg-sunken px-4 py-3 text-sm">
		<span>That answer did not come through.</span>
		<button
			type="button"
			onclick={retry}
			class="shrink-0 rounded-md border border-hairline-strong px-3 py-1.5 text-xs hover:border-signal hover:text-signal-ink"
		>
			Retry
		</button>
	</div>
{/if}

<p class="mt-6 text-xs text-steel">This chat is session-only. It clears when you close the app.</p>

<p class="sr-only" role="status" aria-live="polite">{announcement}</p>

<!-- The spacer holds the composer's place in the flow: the bar left it, so the
     last message would otherwise hide under a fixed element. The height is
     measured off the composer itself, so it tracks a wrapped label and the
     device's safe-area inset instead of guessing at either. -->
<div style="height: {composerHeight}px" aria-hidden="true"></div>

<!-- Composer, fixed to the viewport the way a chat app pins it, so the message
     list scrolls above it and it never rides up. It sits above the phone tab bar
     (its own height plus the home indicator) and at the screen edge from sm up,
     where the tab bar is gone. Fixed rather than sticky because the page is a
     normal scrolling document, where sticky would only pin while its container
     reached below the viewport. -->
<div
	bind:clientHeight={composerHeight}
	class="fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom))] z-30 border-t border-hairline bg-paper/95 backdrop-blur sm:bottom-0"
>
	<form
		onsubmit={onSubmit}
		class="mx-auto w-full max-w-5xl px-4 pb-3 pt-3 sm:pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]"
	>
		<div class="mx-auto flex max-w-2xl items-center gap-2">
			<input
				bind:value={input}
				placeholder="Ask the coach"
				aria-label="Message the coach"
				enterkeyhint="send"
				maxlength="2000"
				class="min-w-0 flex-1 rounded-md border border-hairline bg-paper px-4 py-3 text-sm"
			/>
			<button
				type="submit"
				disabled={sending || !input.trim()}
				aria-busy={sending}
				class="shrink-0 rounded-md bg-ink px-4 py-3 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60 sm:px-5"
			>
				Send
			</button>
		</div>
	</form>
</div>
