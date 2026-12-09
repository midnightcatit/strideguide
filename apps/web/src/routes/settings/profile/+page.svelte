<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import ClockIcon from 'phosphor-svelte/lib/ClockIcon';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SettingsSaveBar from '$lib/components/SettingsSaveBar.svelte';
	import SettingsDraftGuard from '$lib/components/SettingsDraftGuard.svelte';
	import AvatarPicker from '$lib/components/AvatarPicker.svelte';
	import { prefs, setAvatarSeed, setPersonal, setVitals } from '$lib/prefs.svelte';
	import { auth } from '$lib/auth.svelte';
	import { api, type ConnectionStatus } from '$lib/api';
	import { formatIsoDay } from '$lib/plan';
	import { vitalsSummaryLine } from '$lib/vitals';
	import { shouldAdoptStoredDraft } from '$lib/settingsDraft';
	import type { HealthDay } from '@strideguide/shared/plan';

	// The linked-device state comes from the server, not from a value captured at
	// build time, so the row is right the moment the runner returns from linking.
	let device = $state<ConnectionStatus | null>(null);
	// The daily readings the connector has already supplied. They decide which
	// vitals Google Health owns and which ones stay hand typed.
	let days = $state<HealthDay[]>([]);

	async function loadDevice() {
		try {
			const res = await api.connections();
			device = res.providers.find((p) => p.id === 'google-health') ?? null;
		} catch {
			// Leave the state unknown; the button still offers to link.
		}
		try {
			const res = await api.recovery();
			days = res.available ? res.days : [];
		} catch {
			// No health data yet; the manual fields stay in charge.
		}
	}

	onMount(loadDevice);
	// Refresh whenever the runner navigates back to this page, for example after
	// finishing the Google Health link in another view.
	afterNavigate((nav) => {
		if (nav && nav.type === 'enter') return;
		void loadDevice();
	});

	const deviceConnected = $derived(Boolean(device?.connected));
	const deviceConfigured = $derived(device ? device.configured : true);

	// The recovery route answers newest first, so the first day that carries a
	// resting heart rate is the latest reading Google Health has given us.
	const synced = $derived.by(() => {
		if (!deviceConnected) return null;
		const day = days.find((d) => d.restingHr);
		return day?.restingHr ? { bpm: day.restingHr, date: day.date } : null;
	});
	const syncedDate = $derived(
		synced ? formatIsoDay(synced.date, { month: 'short', day: 'numeric' }) : '',
	);

	function linkDevice() {
		window.location.href = api.connectionConnectUrl('google-health', '/settings/profile');
	}

	// Every field edits a draft. Typing only changes local state, and one save
	// writes them all. Discard throws the draft away and restores what is stored.
	// The numbers are held as text so a half-typed value never fights the input,
	// and each is parsed back on save the same way the old blur handlers did.
	type Draft = {
		avatarSeed: string;
		name: string;
		birthYear: string;
		eventName: string;
		height: string;
		weight: string;
		restingHr: string;
	};
	function displayHeight(cm: number): number {
		return Math.round((cm / 2.54) * 10) / 10;
	}
	function displayWeight(kg: number): number {
		return Math.round(kg * 2.20462 * 10) / 10;
	}
	function readDraft(): Draft {
		return {
			avatarSeed: prefs.avatarSeed ?? '',
			name: prefs.name ?? '',
			birthYear: prefs.birthYear != null ? String(prefs.birthYear) : '',
			eventName: prefs.eventName ?? '',
			height: prefs.heightCm != null ? String(displayHeight(prefs.heightCm)) : '',
			weight: prefs.weightKg != null ? String(displayWeight(prefs.weightKg)) : '',
			restingHr: prefs.restingHr != null ? String(prefs.restingHr) : '',
		};
	}
	function same(a: Draft, b: Draft): boolean {
		return (
			a.avatarSeed === b.avatarSeed &&
			a.name === b.name &&
			a.birthYear === b.birthYear &&
			a.eventName === b.eventName &&
			a.height === b.height &&
			a.weight === b.weight &&
			a.restingHr === b.restingHr
		);
	}
	function clone(d: Draft): Draft {
		return { ...d };
	}

	let draft = $state<Draft>(readDraft());
	// The values the draft was last seeded from, so an untouched draft can adopt
	// stored prefs once they load, without clobbering edits in progress.
	let seeded = $state<Draft>(readDraft());
	const saved = $derived(readDraft());
	const dirty = $derived(!same(draft, saved));

	let saving = $state(false);
	// Set when a save fails, so the bar can show a message and the runner can retry.
	let saveError = $state(false);

	// Adopt stored prefs only while the draft is untouched and no save is in
	// progress. A save writes stored prefs field by field before it finishes, so
	// without the guard a value that lands mid-save would replace a newer edit
	// whenever that edit happens to match the seed again.
	$effect(() => {
		const s = saved;
		if (
			shouldAdoptStoredDraft({
				saving,
				draftUnchangedSinceSeed: untrack(() => same(draft, seeded)),
			})
		) {
			draft = clone(s);
			seeded = clone(s);
		}
	});

	// The vitals as one muted line, so the values in effect stay visible beside
	// the fields while the draft is being edited. A Google Health reading owns
	// resting heart rate, so the line shows it rather than a stale stored number.
	const vitalsSummary = $derived(
		vitalsSummaryLine({
			height: saved.height,
			weight: saved.weight,
			restingHr: saved.restingHr,
			units: prefs.units,
			reading: synced,
		}),
	);

	function discard() {
		const s = readDraft();
		draft = clone(s);
		seeded = clone(s);
		saveError = false;
	}

	function parseBirthYear(v: string): number | null {
		const n = Number(v);
		return Number.isInteger(n) && n > 1900 ? n : null;
	}
	function parseHeight(v: string): number | null {
		const n = Number(v);
		return n > 48 && n < 96 ? Math.round(n * 2.54 * 10) / 10 : null;
	}
	function parseWeight(v: string): number | null {
		const n = Number(v);
		return n > 55 && n < 550 ? Math.round((n / 2.20462) * 10) / 10 : null;
	}
	function parseRestingHr(v: string): number | null {
		const n = Number(v);
		return n > 30 && n < 120 ? n : null;
	}

	async function save() {
		saving = true;
		saveError = false;
		const next = clone(draft);
		try {
			await setAvatarSeed(next.avatarSeed);
			await setPersonal({
				name: next.name.trim(),
				birthYear: parseBirthYear(next.birthYear),
				eventName: next.eventName.trim(),
			});
			const vitals: {
				heightCm?: number | null;
				weightKg?: number | null;
				restingHr?: number | null;
			} = {
				heightCm: parseHeight(next.height),
				weightKg: parseWeight(next.weight),
			};
			// When Google Health owns resting heart rate, the field is hidden, so
			// leave it to the connector rather than writing a stale value back.
			if (!synced) vitals.restingHr = parseRestingHr(next.restingHr);
			await setVitals(vitals);
			// Only now is the draft the stored value, so the bar can go clean.
			seeded = clone(next);
		} catch {
			// The avatar write failed. Keep the draft and the bar dirty, and show a
			// message, so Save stays available to try again.
			saveError = true;
		} finally {
			saving = false;
		}
	}
</script>

<PageHeader title="You" />

<section class="grid gap-4">
	<div class="border-b border-hairline pb-4">
		<AvatarPicker bind:seed={draft.avatarSeed} defaultSeed={auth.user?.id ?? ''} name={draft.name} />
	</div>

	<label class="block">
		<span class="flex items-baseline justify-between gap-2">
			<span class="text-sm font-medium">What should we call you?</span>
			<span class="text-xs text-steel">{saved.name || 'Not set'}</span>
		</span>
		<input
			type="text"
			value={draft.name}
			maxlength="40"
			placeholder="First name"
			oninput={(e) => (draft.name = (e.currentTarget as HTMLInputElement).value)}
			class="mt-1 w-full rounded-md border border-hairline bg-paper px-3 py-2.5 text-sm"
		/>
	</label>

	<label class="block">
		<span class="flex items-baseline justify-between gap-2">
			<span class="text-sm font-medium">Birth year</span>
			<span class="text-xs text-steel">{saved.birthYear || 'Not set'}</span>
		</span>
		<input
			type="number"
			value={draft.birthYear}
			min="1900"
			max={new Date().getUTCFullYear() - 10}
			placeholder="1990"
			oninput={(e) => (draft.birthYear = (e.currentTarget as HTMLInputElement).value)}
			class="tabular mt-1 w-full rounded-md border border-hairline bg-paper px-3 py-2.5 text-sm"
		/>
		<span class="mt-1 block text-xs text-steel">
			Stored as a year so your age stays right over time. We use it only to tune a few training settings, and never show it to anyone else.
		</span>
	</label>

	<label class="block">
		<span class="flex items-baseline justify-between gap-2">
			<span class="text-sm font-medium">What are you training for?</span>
			<span class="max-w-[45%] truncate text-xs text-steel">{saved.eventName || 'Not set'}</span>
		</span>
		<input
			type="text"
			value={draft.eventName}
			maxlength="80"
			placeholder="e.g. Chicago Marathon"
			oninput={(e) => (draft.eventName = (e.currentTarget as HTMLInputElement).value)}
			class="mt-1 w-full rounded-md border border-hairline bg-paper px-3 py-2.5 text-sm"
		/>
		<span class="mt-1 block text-xs text-steel">Names your race day when your plan does not already name it.</span>
	</label>

	<div class="mt-4 border-t border-hairline pt-4">
		<div class="flex items-baseline justify-between gap-3">
			<h2 class="eyebrow">Vitals, optional</h2>
			<span class="text-xs text-steel">{vitalsSummary}</span>
		</div>
		<p class="mt-1 text-xs text-steel">Stored for later, for training zones and load. Never shown to anyone else.</p>
		<div class="mt-3 grid grid-cols-3 gap-2">
			<label class="block">
				<span class="text-sm font-medium">Height</span>
				<input
					type="number"
					value={draft.height}
					min="48"
					max="96"
					oninput={(e) => (draft.height = (e.currentTarget as HTMLInputElement).value)}
					class="tabular mt-1 w-full min-w-0 rounded-md border border-hairline bg-paper px-2 py-2.5 text-sm"
				/>
				<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">
					{prefs.units === 'imperial' ? 'inches' : 'cm'}
				</span>
			</label>
			<label class="block">
				<span class="text-sm font-medium">Weight</span>
				<input
					type="number"
					value={draft.weight}
					min="55"
					max="550"
					oninput={(e) => (draft.weight = (e.currentTarget as HTMLInputElement).value)}
					class="tabular mt-1 w-full min-w-0 rounded-md border border-hairline bg-paper px-2 py-2.5 text-sm"
				/>
				<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">
					{prefs.units === 'imperial' ? 'lb' : 'kg'}
				</span>
			</label>
			{#if synced}
				<div class="block">
					<span class="text-sm font-medium">Resting HR</span>
					<div class="tabular mt-1 w-full min-w-0 rounded-md border border-hairline bg-sunken px-2 py-2.5 text-sm">
						{synced.bpm} bpm
					</div>
					<span class="mt-1 block text-[10px] uppercase tracking-wide text-signal-ink">from Google Health</span>
				</div>
			{:else}
				<label class="block">
					<span class="text-sm font-medium">Resting HR</span>
					<input
						type="number"
						value={draft.restingHr}
						min="30"
						max="120"
						placeholder="60"
						oninput={(e) => (draft.restingHr = (e.currentTarget as HTMLInputElement).value)}
						class="tabular mt-1 w-full min-w-0 rounded-md border border-hairline bg-paper px-2 py-2.5 text-sm"
					/>
					<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">bpm</span>
				</label>
			{/if}
		</div>
		<p class="mt-3 text-xs text-steel">
			{#if synced}
				Resting heart rate comes from Google Health, last read {syncedDate}. Weight and height stay yours to enter.
			{:else if deviceConnected}
				Google Health is linked, so its next sync fills in resting heart rate. Until then, and for weight and height, type the numbers yourself.
			{:else}
				Link Google Health and its resting heart rate reading takes over from anything typed here. Weight and height are always yours to enter.
			{/if}
		</p>

		{#if deviceConnected}
			<div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline px-4 py-2.5">
				<span class="flex items-center gap-2 text-sm">
					<CheckIcon class="h-4 w-4 text-signal-ink" weight="bold" aria-hidden="true" />
					{device?.label ?? 'Google Health'} linked
				</span>
				<a href="/settings/connections" class="text-sm text-signal-ink hover:underline">Manage</a>
			</div>
		{:else if deviceConfigured}
			<button
				type="button"
				onclick={linkDevice}
				class="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-hairline px-4 py-2.5 text-sm hover:border-signal hover:text-signal-ink"
			>
				<ClockIcon class="h-4 w-4" aria-hidden="true" />
				Link a device
			</button>
		{:else}
			<button
				type="button"
				disabled
				title="Not available"
				class="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-hairline px-4 py-2.5 text-sm text-steel opacity-70"
			>
				Link a device
				<span class="text-xs">Not available</span>
			</button>
		{/if}
	</div>
</section>

{#if saveError}
	<p role="alert" class="mt-4 text-sm text-danger">
		Could not save your avatar. Check your connection, then press Save to try again.
	</p>
{/if}

<SettingsSaveBar {dirty} {saving} onSave={save} onDiscard={discard} />

<SettingsDraftGuard {dirty} onDiscard={discard} />
