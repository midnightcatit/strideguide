import type { Component } from 'svelte';
import PersonSimpleRunIcon from 'phosphor-svelte/lib/PersonSimpleRunIcon';
import PersonSimpleWalkIcon from 'phosphor-svelte/lib/PersonSimpleWalkIcon';
import PersonSimpleBikeIcon from 'phosphor-svelte/lib/PersonSimpleBikeIcon';
import PersonSimpleTaiChiIcon from 'phosphor-svelte/lib/PersonSimpleTaiChiIcon';
import BarbellIcon from 'phosphor-svelte/lib/BarbellIcon';
import HeartbeatIcon from 'phosphor-svelte/lib/HeartbeatIcon';
import PathIcon from 'phosphor-svelte/lib/PathIcon';
import MountainsIcon from 'phosphor-svelte/lib/MountainsIcon';
import MedalIcon from 'phosphor-svelte/lib/MedalIcon';
import TrophyIcon from 'phosphor-svelte/lib/TrophyIcon';
import TimerIcon from 'phosphor-svelte/lib/TimerIcon';
import ChartLineIcon from 'phosphor-svelte/lib/ChartLineIcon';
import CircleIcon from 'phosphor-svelte/lib/CircleIcon';

/**
 * The pictogram a badge draws, keyed by the semantic icon name the shared
 * modules carry. One map, so a discipline, a record and an achievement draw the
 * same shape on the hub preview and on the drill-in page. A key with no entry
 * falls back to a plain circle. The pictogram is presentational and hidden from
 * assistive tech.
 */
export const BADGE_ICONS: Record<string, Component> = {
	run: PersonSimpleRunIcon,
	strength: BarbellIcon,
	mobility: PersonSimpleTaiChiIcon,
	recovery: HeartbeatIcon,
	walk: PersonSimpleWalkIcon,
	'cross-train': PersonSimpleBikeIcon,
	distance: PathIcon,
	'max-distance': MountainsIcon,
	plans: TrophyIcon,
	records: MedalIcon,
	activities: ChartLineIcon,
	time: TimerIcon,
	longest: MountainsIcon,
};

export function badgeIcon(key: string): Component {
	return BADGE_ICONS[key] ?? CircleIcon;
}
