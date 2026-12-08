<script lang="ts">
	import { onMount } from 'svelte';
	import type { Component } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import UserIcon from 'phosphor-svelte/lib/UserIcon';
	import ChartBarIcon from 'phosphor-svelte/lib/ChartBarIcon';
	import TargetIcon from 'phosphor-svelte/lib/TargetIcon';
	import StarIcon from 'phosphor-svelte/lib/StarIcon';
	import LinkIcon from 'phosphor-svelte/lib/LinkIcon';
	import PaletteIcon from 'phosphor-svelte/lib/PaletteIcon';
	import HouseIcon from 'phosphor-svelte/lib/HouseIcon';
	import ShieldIcon from 'phosphor-svelte/lib/ShieldIcon';
	import ShieldCheckIcon from 'phosphor-svelte/lib/ShieldCheckIcon';
	import InfoIcon from 'phosphor-svelte/lib/InfoIcon';
	import { getLandingTab, LANDING_TABS, prefs, type LandingTab } from '$lib/prefs.svelte';
	import { GOAL_DEFAULTS } from '$lib/chartTheme';
	import { auth, forgetUser } from '$lib/auth.svelte';
	import { clearClientState } from '$lib/offline';
	import { api, type ConnectionStatus } from '$lib/api';
	import { getTheme, type Theme } from '$lib/theme';
	import ConfirmSheet from '$lib/components/ConfirmSheet.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';

	let confirmSignOut = $state(false);

	// Each row shows the value the section page itself reads, so a change made on
	// that page shows up the moment the runner navigates back here. The link
	// status comes from the server, and the theme and start tab from local
	// storage, so all three are refreshed on mount and on the way back here.
	let theme = $state<Theme>('system');
	let landingTab = $state<LandingTab>('today');
	let connection = $state<ConnectionStatus | null>(null);
	let connectionsLoaded = $state(false);
	// Whether to show the Admin entry. Checked once per load; the admin routes
	// are guarded on the server, so this only decides whether to draw the row.
	let isAdmin = $state(false);
	let adminChecked = $state(false);

	async function refresh() {
		theme = getTheme();
		landingTab = getLandingTab();
		if (!adminChecked) {
			try {
				isAdmin = (await api.adminMe()).isAdmin;
			} catch {
				// Not signed in, or the check failed; leave the entry hidden.
			} finally {
				adminChecked = true;
			}
		}
		try {
			const res = await api.connections();
			connection = res.providers.find((p) => p.id === 'google-health') ?? null;
			connectionsLoaded = true;
		} catch {
			// Leave the status unknown and the value blank; the row still opens the page.
		}
	}

	onMount(refresh);
	afterNavigate((nav) => {
		if (nav && nav.type === 'enter') return;
		void refresh();
	});

	const THEME_LABEL: Record<Theme, string> = {
		system: 'Follows your device',
		light: 'Light',
		dark: 'Dark',
	};

	const youValue = $derived.by(() => {
		const bits = [prefs.name, prefs.eventName].filter((v): v is string => Boolean(v));
		return bits.length ? bits.join(' · ') : 'Not set yet';
	});

	const trainingValue = $derived(
		`${prefs.units === 'imperial' ? 'Miles' : 'Kilometers'} · week starts ${prefs.weekStart === 1 ? 'Sunday' : 'Monday'}`,
	);

	const goalsValue = $derived(
		`${(prefs.stepGoal ?? GOAL_DEFAULTS.steps).toLocaleString()} steps · ${prefs.activeEnergyGoalKcal ?? GOAL_DEFAULTS.active_energy_kcal} kcal · ${prefs.activeZoneGoalMin ?? GOAL_DEFAULTS.active_zone_min} zone min`,
	);

	const favoritesValue = $derived.by(() => {
		const n = (prefs.favoriteMachines?.length ?? 0) + (prefs.favoriteWorkouts?.length ?? 0);
		return n ? `${n} picked` : 'None picked yet';
	});

	const landingLabel = $derived(
		LANDING_TABS.find((tab) => tab.key === landingTab)?.label ?? 'Today',
	);

	const connectionValue = $derived.by(() => {
		if (!connectionsLoaded) return '';
		if (!connection) return 'Not linked';
		if (!connection.configured) return 'Not available here';
		return connection.connected ? `${connection.label} linked` : 'Not linked';
	});

	const rows = $derived([
		{
			href: '/settings/profile',
			label: 'You',
			value: youValue,
			edit: true,
			icon: UserIcon,
		},
		{
			href: '/settings/training',
			label: 'Training',
			value: trainingValue,
			edit: true,
			icon: ChartBarIcon,
		},
		{
			href: '/settings/goals',
			label: 'Daily goals',
			value: goalsValue,
			edit: true,
			icon: TargetIcon,
		},
		{
			href: '/settings/favorites',
			label: 'Favorites',
			value: favoritesValue,
			edit: true,
			icon: StarIcon,
		},
		{
			href: '/settings/connections',
			label: 'Connections',
			value: connectionValue,
			edit: true,
			icon: LinkIcon,
		},
		{
			href: '/settings/appearance',
			label: 'Appearance',
			value: THEME_LABEL[theme],
			edit: true,
			icon: PaletteIcon,
		},
		{
			href: '/settings/landing',
			label: 'Start tab',
			value: landingLabel,
			edit: true,
			icon: HouseIcon,
		},
		{
			href: '/settings/account',
			label: 'Account',
			value: auth.user?.email ?? 'Not signed in',
			edit: true,
			icon: ShieldIcon,
		},
		...(isAdmin
			? [
					{
						href: '/settings/admin',
						label: 'Admin',
						value: 'Users and system status',
						edit: false,
						icon: ShieldCheckIcon,
					},
				]
			: []),
		{
			href: '/settings/about',
			label: 'About',
			value: 'What this is and the version',
			edit: false,
			icon: InfoIcon,
		},
	]);

	async function signOut() {
		await api.logout().catch(() => {});
		clearClientState();
		forgetUser();
		window.location.href = '/';
	}
</script>

<PageHeader
	eyebrow="Settings"
	title={prefs.name ? `${prefs.name}'s settings` : 'Settings'}
/>

<nav class="divide-y divide-hairline border-y border-hairline" aria-label="Settings sections">
	{#each rows as row (row.href)}
		{@const Icon = row.icon}
		<a href={row.href} class="flex items-center gap-4 py-4">
			<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunken text-ink" aria-hidden="true">
				<Icon class="h-5 w-5" />
			</span>
			<span class="min-w-0 flex-1">
				<span class="font-display block font-medium">{row.label}</span>
				<span class="block truncate text-sm text-steel">{row.value}</span>
			</span>
			{#if row.edit}<span class="shrink-0 text-xs font-medium text-steel">Edit</span>{/if}
			<span class="text-steel" aria-hidden="true">›</span>
		</a>
	{/each}
</nav>

<div class="mt-7">
	<button
		type="button"
		onclick={() => (confirmSignOut = true)}
		class="w-full rounded-md border border-hairline px-4 py-3 text-sm hover:border-signal hover:text-signal-ink"
	>
		Sign out
	</button>
	<p class="mt-2 text-xs text-steel">You can sign back in any time with Google.</p>
</div>

<ConfirmSheet
	open={confirmSignOut}
	title="Sign out?"
	body="You can sign back in any time with Google."
	confirmLabel="Sign out"
	tone="danger"
	onConfirm={signOut}
	onClose={() => (confirmSignOut = false)}
/>
