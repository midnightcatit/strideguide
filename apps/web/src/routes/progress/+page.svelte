<script lang="ts">
	import { onMount } from 'svelte';
	import { computeProgress, type WeekLike } from '@strideguide/shared/analytics';
	import { fitnessState } from '@strideguide/shared/plan';
	import { getGoalProfile } from '@strideguide/shared/profiles';
	import { store, ensurePlan } from '$lib/planStore.svelte';
	import { type ClientLog, type ClientSession, addDaysIso, sessionsByDate } from '$lib/plan';
	import { startOfWeekIso, weekDates } from '$lib/calendarWeek';
	import { today } from '$lib/today.svelte';
	import { isSkipped, skippedIds } from '$lib/skipped.svelte';
	import { auth } from '$lib/auth.svelte';
	import { ensureHealth, healthFor } from '$lib/healthCache.svelte';
	import { summary, ensureSummary } from '$lib/summaryStore.svelte';
	import { fmtDistance, fmtPace, convertPaceDelta, paceDeltaUnit, sessionLabel, prefs } from '$lib/prefs.svelte';
	import { weekPreview, trainedDays, currentStreak, logMs } from '$lib/metrics';
	import { planWeekVolumes, volumeWindow } from '$lib/volume';
	import { TRAINING_LOAD, TRAINING_PACE } from '$lib/chartPalette';
	import Card from '$lib/components/Card.svelte';
	import ProgressRing from '$lib/components/ProgressRing.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SectionHeader from '$lib/components/SectionHeader.svelte';
	import WeekPreviewCard from '$lib/components/WeekPreviewCard.svelte';
	import StreakPreviewCard from '$lib/components/StreakPreviewCard.svelte';
	import VolumePreviewCard from '$lib/components/VolumePreviewCard.svelte';
	import HealthSummary from '$lib/components/HealthSummary.svelte';
	import AdjustmentsCard from '$lib/components/AdjustmentsCard.svelte';
	import PlanError from '$lib/components/PlanError.svelte';
	import ProportionBar from '$lib/components/charts/ProportionBar.svelte';
	import DrillCard from '$lib/components/DrillCard.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import { badgeIcon } from '$lib/badgeIcons';
	import { buildLedger, planCounts } from '$lib/progressLedger';
	import { personalRecords, type DistanceRecord } from '@strideguide/shared/records';
	import { computeStats } from '@strideguide/shared/stats';
	import {
		computeAchievements,
		type Achievement,
		type AchievementCategory,
	} from '@strideguide/shared/achievements';
	import { formatClock } from '@strideguide/shared/units';
	import { formatDurationSeconds, formatIsoDay } from '$lib/plan';
	import MedalIcon from 'phosphor-svelte/lib/MedalIcon';

	// The health summary reads from the shared cache, the same one the drill-down
	// uses, so opening Progress does not bypass it with its own fetch.
	const health = $derived(healthFor(auth.user?.id ?? null, 30));

	// The pace trend is the only chart on this page, and the only reason the chart
	// library would be pulled into this route. It is loaded on demand, and only
	// once there are enough points to draw, so the route's own chunk stays small.
	type TrendComponent = (typeof import('$lib/components/charts/TimeSeriesCard.svelte'))['default'];
	let Trend = $state<TrendComponent | null>(null);

	const todayIso = $derived(today.iso);

	onMount(() => {
		void ensurePlan();
		void ensureSummary();
	});

	$effect(() => {
		const id = auth.user?.id;
		if (id) void ensureHealth(id, 30);
	});

	const weeksLike = $derived<WeekLike[]>(
		(store.plan?.weeks ?? []).map((w) => ({
			weekNumber: w.weekNumber,
			startDate: w.startDate,
			endDate: w.endDate,
			phase: w.phase,
			sessions: w.sessions,
		})),
	);
	const metrics = $derived(
		store.plan
			? computeProgress(store.logs, weeksLike, {
					targetDate: store.plan.goal?.targetDate ?? null,
					todayIso,
					skippedIds: skippedIds(),
				})
			: null,
	);
	const hasLogs = $derived(store.logs.length > 0);

	// The current-week preview reads the runner's calendar week, the same seven
	// days the Today strip shows, so the two surfaces cannot disagree on where a
	// week begins. The plan's own week stays for the plan structure and phases.
	const weekStartIso = $derived(startOfWeekIso(todayIso, prefs.weekStart));
	const byDate = $derived(sessionsByDate(store.plan?.weeks ?? []));
	const weekSessions = $derived(weekDates(weekStartIso).flatMap((d) => byDate.get(d) ?? []));
	const loggedIds = $derived(
		new Set(store.logs.filter((l) => l.sessionId).map((l) => l.sessionId as string)),
	);
	const skippedSet = $derived(new Set<string>(skippedIds()));
	const week = $derived(weekPreview(weekSessions.map((s) => s.id), loggedIds, skippedSet));
	// The volume surface reads its own plan-week window: the headline stands on
	// the plan's target for the current week, and the strip on the completed weeks
	// around it.
	const volumeWeeks = $derived(planWeekVolumes(store.plan?.weeks ?? [], store.logs, todayIso));
	const volume = $derived(volumeWindow(volumeWeeks, { recent: 6, upcoming: 3 }));
	const logDays = $derived(trainedDays(store.logs));
	const streak = $derived(currentStreak(logDays, todayIso));
	const skippedDaySet = $derived.by(() => {
		const out = new Set<string>();
		for (const w of store.plan?.weeks ?? []) {
			if (!w.startDate) continue;
			for (const s of w.sessions) if (isSkipped(s.id)) out.add(addDaysIso(w.startDate, s.day));
		}
		return out;
	});

	// The last three logged sessions, one row each: a re-log or an edit replaces
	// the previous entry for that session.
	const recentLogs = $derived.by(() => {
		const byId = new Map<string, ClientSession>();
		for (const w of store.plan?.weeks ?? []) for (const s of w.sessions) byId.set(s.id, s);
		const seen = new Set<string>();
		const out: { log: ClientLog; session: ClientSession | undefined }[] = [];
		for (const l of [...store.logs].sort((a, b) => logMs(b.createdAt) - logMs(a.createdAt))) {
			if (!l.sessionId || seen.has(l.sessionId)) continue;
			seen.add(l.sessionId);
			out.push({ log: l, session: byId.get(l.sessionId) });
			if (out.length === 3) break;
		}
		return out;
	});

	// What the runner's own logs say about their fitness: paces set from real
	// efforts, whether effort is drifting, and which session types they rate well.
	// The weekly-distance read lives on the volume page, so it is not repeated.
	const fitness = $derived.by(() => {
		const typeById = new Map<string, string>();
		for (const w of store.plan?.weeks ?? []) {
			for (const s of w.sessions) typeById.set(s.id, s.type);
		}
		return fitnessState(
			store.logs.map((l) => ({
				sessionId: l.sessionId,
				type: l.sessionId ? (typeById.get(l.sessionId) ?? null) : null,
				date: (l.createdAt ?? null) as string | number | null,
				distanceKm: l.runStats?.distanceKm ?? null,
				durationSec: l.runStats?.durationSec ?? null,
				rpe: l.rpe,
				feedback: l.feedback,
			})),
		);
	});

	const profileName = $derived(
		store.plan?.goal
			? (getGoalProfile(store.plan.goal.goalProfileSlug)?.name ?? store.plan.goal.goalProfileSlug)
			: '',
	);

	// The plan's phases as one bar for the ring card, deeper as the block loads:
	// base is a faint step, peak the strongest, a taper falls back, and recovery
	// eases after the race.
	const phaseSegments = $derived.by(() => {
		const weeks = store.plan?.weeks ?? [];
		const segs: { phase: string; count: number }[] = [];
		for (const w of weeks) {
			const ph = w.phase ?? 'base';
			const last = segs[segs.length - 1];
			if (last && last.phase === ph) last.count++;
			else segs.push({ phase: ph, count: 1 });
		}
		return segs;
	});
	const PHASE_OPACITY: Record<string, number> = {
		base: 0.25,
		build: 0.5,
		peak: 0.85,
		taper: 0.4,
		recovery: 0.2,
	};
	const phaseBars = $derived(
		phaseSegments.map((seg) => ({
			label: seg.phase,
			value: seg.count,
			opacity: PHASE_OPACITY[seg.phase] ?? 0.4,
		})),
	);

	// Completed intensity as one ordered ramp: easy is the faintest, hard the
	// strongest, so the split reads as one metric divided up.
	const intensitySegments = $derived([
		{ label: 'Easy', value: metrics?.intensity.easy ?? 0, opacity: 0.3 },
		{ label: 'Steady', value: metrics?.intensity.steady ?? 0, opacity: 0.6 },
		{ label: 'Hard', value: metrics?.intensity.hard ?? 0, opacity: 1 },
	]);

	// The logged pace trend, long and quality runs only. Easy runs are left out
	// on purpose, so the trend is not flattened by them.
	const pacePoints = $derived(
		(metrics?.pace.points ?? [])
			.filter((p) => p.intensity !== 'easy')
			.map((p) => ({ date: p.day, value: p.paceSecPerKm })),
	);

	// A compact pace for the axis and the tooltip: the formatted pace in the
	// user's unit without the "/km" or "/mi" tail, so the ticks never crowd.
	// It converts through fmtPace, so imperial users see the right numbers.
	const fmtPaceShort = (sec: number): string => fmtPace(sec).split(' ')[0] ?? fmtPace(sec);

	// Load the chart only once the trend is long enough to draw, so a page with
	// too few runs never downloads the chart library at all.
	$effect(() => {
		if (pacePoints.length >= 3 && !Trend) {
			void import('$lib/components/charts/TimeSeriesCard.svelte')
				.then((m) => (Trend = m.default))
				.catch(() => {
					// no chart; the section keeps its placeholder
				});
		}
	});

	// The three drill-in surfaces read the same ledger: the runner's own logs and
	// the plan's sessions, turned into plain entries the shared modules read.
	// Everything is derived, so an empty account opens on quiet, well-formed
	// previews rather than a broken one.
	const ledger = $derived(buildLedger(store.logs, store.plan?.weeks ?? []));
	const records = $derived(
		personalRecords(ledger.map((e) => ({ id: e.id, distanceKm: e.distanceKm, durationSec: e.durationSec }))),
	);
	const recordsEarned = $derived(records.filter((r) => r.earned).length);
	// The preview shows the marquee distances, whether or not they are earned, so
	// the card reads the same on a first visit and a hundred runs in.
	const recordsPreview = $derived(
		['5k', '10k', 'half']
			.map((k) => records.find((r) => r.key === k))
			.filter((r): r is DistanceRecord => !!r),
	);
	const stats = $derived(computeStats(ledger));
	const statsPreview = $derived([
		{ key: 'activities', icon: 'activities', label: 'Activities', value: String(stats.activities), earned: stats.activities > 0 },
		{ key: 'distance', icon: 'distance', label: 'Distance', value: fmtDistance(stats.totalDistanceKm), earned: stats.totalDistanceKm > 0 },
		{ key: 'time', icon: 'time', label: 'Time', value: formatDurationSeconds(stats.totalTimeSec), earned: stats.totalTimeSec > 0 },
	]);
	const planProgressCounts = $derived(planCounts(store.plan?.weeks ?? [], todayIso));
	const achievements = $derived(
		computeAchievements({
			entries: ledger,
			plansCompleted: planProgressCounts.plansCompleted,
			planCompleteDate: planProgressCounts.planCompleteDate,
			planProgress: planProgressCounts.planProgress,
		}),
	);
	const achievementsEarned = $derived(
		achievements.reduce((n, c) => n + c.achievements.filter((a) => a.earned).length, 0),
	);

	interface AchievementPreview {
		key: string;
		icon: string;
		label: string;
		earned: boolean;
		dateLabel: string | null;
		progress: number | null;
		progressText: string | null;
	}

	function progressText(category: AchievementCategory, a: Achievement): string {
		if (category.unit === 'km') return `${fmtDistance(a.progress)} of ${fmtDistance(a.target)}`;
		return `${a.progress} of ${a.target}`;
	}

	// The preview leans on what the runner has just earned, newest first, and
	// tops up with the next tier in each category so the card is never empty.
	function achievementsPreview(n: number): AchievementPreview[] {
		const out: AchievementPreview[] = [];
		const seen = new Set<string>();
		const push = (category: AchievementCategory, a: Achievement) => {
			if (out.length >= n || seen.has(a.id)) return;
			seen.add(a.id);
			out.push({
				key: a.id,
				icon: category.icon,
				label: a.label,
				earned: a.earned,
				dateLabel:
					a.earned && a.unlockDate
						? formatIsoDay(a.unlockDate, { month: 'short', day: 'numeric', year: 'numeric' })
						: null,
				progress: a.earned ? null : a.fraction,
				progressText: a.earned ? null : progressText(category, a),
			});
		};
		const earnedAll = achievements
			.flatMap((category) => category.achievements.filter((a) => a.earned && a.unlockDate).map((a) => ({ category, a })))
			.sort((x, y) => (x.a.unlockDate! < y.a.unlockDate! ? 1 : -1));
		for (const { category, a } of earnedAll) push(category, a);
		for (const category of achievements) {
			if (out.length >= n) break;
			const next = category.achievements.find((a) => !a.earned);
			if (next) push(category, next);
		}
		return out;
	}

	const achievementsPreviewItems = $derived(achievementsPreview(3));
</script>

{#if store.error}
	<PlanError message={store.error} />
{:else if !store.loaded}
	<p class="tabular text-sm text-steel">Loading…</p>
{:else if !store.plan}
	<p class="mt-6 text-sm text-steel">No plan yet. <a href="/onboarding" class="text-signal-ink hover:underline">Build one →</a></p>
{:else if !metrics}
	<p class="mt-6 text-sm text-steel">Nothing to show yet.</p>
{:else}
	<PageHeader eyebrow="Progress" title={profileName} />

	<!-- The ring leads the page: where the plan stands, at a glance, and opens
	     the full plan with its phases and every week. -->
	<section aria-labelledby="p-plan">
		<SectionHeader
			id="p-plan"
			eyebrow="Plan progress"
			meta="{metrics.planMeta.percent}% · {metrics.planMeta.weeksToGo} weeks to go{metrics.adherence.skipped ? ` · ${metrics.adherence.skipped} skipped` : ''}"
		/>
		<a href="/progress/plan?from=/progress" class="lift block rounded-xl">
			<Card class="flex h-full flex-col">
				<div class="flex items-center gap-4">
					<ProgressRing percent={metrics.planMeta.percent} size={96} stroke={9} />
					<div class="min-w-0">
						<p class="section-title">
							{#if metrics.planMeta.currentWeek}Week {metrics.planMeta.currentWeek} of {metrics.planMeta.weeksTotal}{:else}{metrics.planMeta.weeksTotal} weeks{/if}
						</p>
						{#if metrics.planMeta.currentPhase}
							<p class="mt-0.5 text-sm text-steel">In the {metrics.planMeta.currentPhase} block</p>
						{/if}
						{#if metrics.planMeta.daysToRace != null}
							<p class="mt-0.5 text-sm text-steel">{metrics.planMeta.daysToRace} days to race</p>
						{/if}
					</div>
				</div>
				{#if phaseSegments.length > 1}
					<div class="mt-4">
						<ProportionBar
							segments={phaseBars}
							color={TRAINING_LOAD}
							height={8}
							ariaLabel="Plan phases, base to recovery"
						/>
					</div>
					<p class="mt-1.5 text-xs text-steel">Base, build, peak, taper, then recovery.</p>
				{/if}
			</Card>
		</a>
	</section>

	<!-- The metric pages. Each card opens its full page. -->
	<section aria-labelledby="p-pages">
		<SectionHeader id="p-pages" eyebrow="Metric pages" />
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
			<WeekPreviewCard
				done={week.done}
				planned={week.planned}
				skipped={week.skipped}
				percent={week.percent}
				segments={week.segments}
				from="/progress"
			/>
			<StreakPreviewCard {streak} trainedDays={logDays} skippedDays={skippedDaySet} {todayIso} from="/progress" />
			<VolumePreviewCard current={volume.current} recent={volume.recent} upcoming={volume.upcoming} from="/progress" />
		</div>
	</section>

	<!-- The drill-in surfaces. Each card opens its own page: the personal
	     records, the all-time stats, and the achievements. Each shows a
	     three-item preview, so the hub stays a hub rather than a full grid. -->
	<section aria-labelledby="p-drill">
		<SectionHeader id="p-drill" eyebrow="Records and achievements" />
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
			<DrillCard href="/progress/records" title="Personal records" from="/progress">
				<div class="grid grid-cols-3 gap-x-2 gap-y-3">
					{#each recordsPreview as r (r.key)}
						<Badge
							shape="hexagon"
							earned={r.earned}
							label={r.label}
							value={r.earned ? (r.timeSec == null ? '-' : formatClock(r.timeSec)) : null}
							ariaLabel="{r.label}: {r.earned ? (r.timeSec == null ? 'logged, no time' : formatClock(r.timeSec)) : 'not yet'}"
						>
							{#snippet children()}
								<MedalIcon class="h-6 w-6" aria-hidden="true" />
							{/snippet}
						</Badge>
					{/each}
				</div>
				<p class="mt-2 text-[11px] text-steel">{recordsEarned} of {records.length} earned.</p>
			</DrillCard>

			<DrillCard href="/progress/stats" title="All time stats" from="/progress">
				<div class="grid grid-cols-3 gap-x-2 gap-y-3">
					{#each statsPreview as s (s.key)}
						{@const Icon = badgeIcon(s.icon)}
						<Badge shape="hexagon" earned={s.earned} label={s.label} value={s.value} ariaLabel="{s.label}: {s.value}">
							{#snippet children()}
								<Icon class="h-6 w-6" aria-hidden="true" />
							{/snippet}
						</Badge>
					{/each}
				</div>
				<p class="mt-2 text-[11px] text-steel">{stats.activities} logged.</p>
			</DrillCard>

			<DrillCard href="/progress/achievements" title="Achievements" from="/progress">
				<div class="grid grid-cols-3 gap-x-2 gap-y-3">
					{#each achievementsPreviewItems as a (a.key)}
						{@const Icon = badgeIcon(a.icon)}
						<Badge
							shape="shield"
							earned={a.earned}
							label={a.label}
							dateLabel={a.dateLabel}
							progress={a.progress}
							progressText={a.progressText}
							ariaLabel={a.label}
						>
							{#snippet children()}
								<Icon class="h-6 w-6" aria-hidden="true" />
							{/snippet}
						</Badge>
					{/each}
				</div>
				<p class="mt-2 text-[11px] text-steel">{achievementsEarned} unlocked.</p>
			</DrillCard>
		</div>
	</section>

	{#if health?.available && (Object.keys(health.metrics).length || Object.keys(health.samples).length)}
		<!-- The single health entry point. The full numbers live on the health page. -->
		<section aria-labelledby="p-health">
			<SectionHeader id="p-health" eyebrow="Health" meta="Last 30 days" />
			<Card>
				<a
					href="/progress/health?from=/progress"
					class="no-press block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-signal-ink"
				>
					<HealthSummary payload={health} max={6} />
				</a>
			</Card>
		</section>
	{/if}

	{#if !hasLogs}
		<Card class="mt-7">
			<p class="font-display text-lg font-medium">Nothing logged yet</p>
			<p class="mt-1 text-sm text-steel">Your progress shows up here once you log a session. Start with today's.</p>
			<a href="/today" class="mt-4 inline-block rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90">Go to today</a>
		</Card>
	{:else}
		{#if fitness.samples > 0}
			<section aria-labelledby="p-fitness">
				<SectionHeader id="p-fitness" eyebrow="Your fitness" meta="{fitness.samples} logged" />
				<Card>
					<ul class="space-y-1 text-sm">
						{#if fitness.effectiveVdot}
							<li class="flex justify-between">
								<span>Training paces set from your runs</span>
								<span class="tabular">VDOT {Math.round(fitness.effectiveVdot)}</span>
							</li>
						{/if}
						{#if fitness.rpeTrend}
							<li class="flex justify-between">
								<span>Effort trend</span>
								<span class="tabular">{fitness.rpeTrend}</span>
							</li>
						{/if}
					</ul>
					{#if fitness.likedTypes.length || fitness.dislikedTypes.length}
						<p class="mt-3 text-sm leading-relaxed text-steel">
							{#if fitness.likedTypes.length}You rated {fitness.likedTypes.join(' and ')} well.{/if}
							{#if fitness.dislikedTypes.length} You rated {fitness.dislikedTypes.join(' and ')} less well.{/if}
							The plan leans toward what works for you.
						</p>
					{/if}
				</Card>
			</section>
		{/if}

		<section aria-labelledby="p-intensity">
			<SectionHeader id="p-intensity" eyebrow="Completed intensity" meta="{metrics.intensity.completed} done" />
			<Card tone="sunken">
				{#if metrics.intensity.completed === 0}
					<p class="text-xs text-steel">No completed sessions yet.</p>
				{:else}
					<ProportionBar
						segments={intensitySegments}
						color={TRAINING_LOAD}
						height={16}
						ariaLabel="{metrics.intensity.easy} easy, {metrics.intensity.steady} steady, {metrics.intensity.hard} hard"
					/>
					<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-steel">
						<span class="tabular">Easy {metrics.intensity.easy}</span>
						<span class="tabular">Steady {metrics.intensity.steady}</span>
						<span class="tabular">Hard {metrics.intensity.hard}</span>
					</div>
					<p class="mt-2 text-xs text-steel">Most running should sit easy. This is a split of what you have logged.</p>
				{/if}
			</Card>
		</section>

		<section aria-labelledby="p-pace">
			<SectionHeader id="p-pace" eyebrow="Pace trend" />
			{#if pacePoints.length < 3}
				<Card tone="sunken">
					<p class="text-xs text-steel">Log at least 3 long or quality runs to see a pace trend. Fewer points aren't meaningful.</p>
				</Card>
			{:else if Trend}
				<Trend
					title="Pace"
					value={fmtPace(pacePoints[pacePoints.length - 1].value)}
					color={TRAINING_PACE}
					points={pacePoints}
					format={fmtPaceShort}
					note="Long and quality runs only. Easy runs are left out on purpose, so the trend is not hidden by them.{metrics.pace.changeSecPerKm !== undefined ? ` Recent runs are ${metrics.pace.changeSecPerKm > 0 ? 'faster' : 'slower'} on average by ${convertPaceDelta(Math.abs(metrics.pace.changeSecPerKm))}${paceDeltaUnit()}.` : ''}"
				/>
			{:else}
				<Card tone="sunken">
					<p class="text-xs text-steel">Loading the pace chart…</p>
				</Card>
			{/if}
		</section>

		<section aria-labelledby="p-pb">
			<SectionHeader id="p-pb" eyebrow="Personal bests" />
			<Card>
				<ul class="divide-y divide-hairline text-sm">
					{#if metrics.prs.longestRunKm}
						<li class="flex justify-between py-2"><span class="text-steel">Longest run</span><span class="tabular">{fmtDistance(metrics.prs.longestRunKm)}</span></li>
					{/if}
					{#if metrics.prs.fastestPaceSecPerKm}
						<li class="flex justify-between py-2"><span class="text-steel">Fastest pace</span><span class="tabular">{fmtPace(metrics.prs.fastestPaceSecPerKm)}</span></li>
					{/if}
					{#if metrics.prs.biggestWeekKm}
						<li class="flex justify-between py-2"><span class="text-steel">Biggest week</span><span class="tabular">{fmtDistance(metrics.prs.biggestWeekKm)}</span></li>
					{/if}
					{#if metrics.rpe.avg !== undefined}
						<li class="flex justify-between py-2"><span class="text-steel">Average RPE</span><span class="tabular">{metrics.rpe.avg}</span></li>
					{/if}
				</ul>
			</Card>
		</section>
	{/if}

	{#if summary.body}
		<section aria-labelledby="p-coach-note">
			<SectionHeader id="p-coach-note" eyebrow="Coach note" />
			<Card tone="sunken">
				<p class="text-sm">{summary.body}</p>
			</Card>
		</section>
	{/if}

	<section aria-labelledby="p-recent">
		<SectionHeader id="p-recent" eyebrow="Recent activity" />
		<Card tone="sunken" class="max-w-2xl">
			{#if recentLogs.length}
				<div class="max-h-64 overflow-y-auto pr-1">
					<ul class="divide-y divide-hairline">
						{#each recentLogs as { log, session } (log.id)}
							<li class="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
								<span class="min-w-0 break-words text-sm">{session ? sessionLabel(session) : 'Run'}</span>
								<span class="tabular shrink-0 text-sm text-steel">
									{#if log.runStats?.distanceKm}{fmtDistance(log.runStats.distanceKm)}{/if}
									{#if log.rpe} · RPE {log.rpe}{/if}
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{:else}
				<p class="text-sm text-steel">Nothing logged yet. When you finish a session, it shows up here.</p>
				<a href="/today" class="mt-2 inline-block text-xs text-signal-ink hover:underline">Log today's session →</a>
			{/if}
		</Card>
	</section>

	<AdjustmentsCard />
{/if}
