<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import CalendarBlankIcon from 'phosphor-svelte/lib/CalendarBlankIcon';
	import { VDOT_MAX, VDOT_MIN, pacesFromVdot, vdotFromRace } from '@strideguide/shared/plan';
	import TimeInput from '$lib/components/TimeInput.svelte';
	import ScheduleGrid from '$lib/components/ScheduleGrid.svelte';
	import FavoritePicker from '$lib/components/FavoritePicker.svelte';
	import ScrollArea from '$lib/components/ScrollArea.svelte';
	import InfoButton from '$lib/components/InfoButton.svelte';
	import { recommendSessionMinutes, recommendWeeklyKm, recommendBuildPreference, GYM_PRESETS, type StretchPart, type DayRole, type StrengthDayFocus, type StrengthFocusChoice, type WeekTemplate } from '@strideguide/shared/plan';
	import { STRETCH_PART_OPTIONS, stretchPartsField } from '$lib/stretch-parts';
	import { milesToKm, type ScheduleBlock } from '@strideguide/shared/units';
	import { api, type GeneratePlanInput } from '$lib/api';
	import { reportClientError } from '$lib/clientErrors';
	import { modal } from '$lib/actions';
	import { prefs, distanceUnit, fmtPace, fmtPaceBand, setEquipment, setEquipmentItems, setFavoriteMachines, setFavoriteWorkouts, setGymPreset, setPersonal, setSchedule, setUnits, setVitals } from '$lib/prefs.svelte';
	import { auth } from '$lib/auth.svelte';
	import { reloadPlan } from '$lib/planStore.svelte';
	import { DAY_INITIALS, DAY_NAMES, addDaysIso, formatIsoDay, localIso, type CurrentPlan } from '$lib/plan';

	let { data } = $props();

	interface ProfileLite {
		slug: string;
		name: string;
		description: string;
		requiredInputs: string[];
	}

	let profiles = $state<ProfileLite[]>([]);
	let showConnectStep = $state(false);
	let slug = $state('half-marathon');
	let targetDate = $state('');
	let startChoice = $state<'today' | 'next' | 'custom'>('today');
	let customStartDate = $state('');
	let experience = $state<'beginner' | 'intermediate' | 'advanced'>('beginner');
	let weeklyKm = $state('');
	let buildPreference = $state<'ease-in' | 'steady' | 'ambitious'>('steady');
	// The runner's declared week: a role per weekday, 0 = Monday. The editor shows
	// these in the runner's own week-start order, and the runner sets each role, so
	// the engine honours it instead of inventing a shape. `days` below is derived
	// from it, so the schedule grid and the plan input still read a plain day set.
	let weekTemplate = $state<WeekTemplate>(defaultWeekTemplate('beginner'));
	let strengthFocus = $state<StrengthFocusChoice>('running');
	let tunedTemplate = $state(false);
	let tunedFocus = $state(false);
	// The free windows the runner blocks out on those days, in local time. Plain
	// prefs data, saved with the rest; the plan fits sessions inside them later.
	let schedule = $state<ScheduleBlock[]>([]);
	let notes = $state('');

	// Personal details, asked first. The birth year drives the plan (see the
	// engine's age bands), so we ask for the year itself and it stays right as
	// the years pass. The name is only used in the app. Vitals are optional.
	let firstName = $state('');
	const currentYear = new Date().getUTCFullYear();
	// Recent birth years, newest first, down to 1900. Age 10 is the youngest we
	// allow, matching the settings range.
	const birthYears = Array.from(
		{ length: currentYear - 10 - 1900 + 1 },
		(_, i) => currentYear - 10 - i,
	);
	// A fixed default so the picker is never blank before the runner chooses.
	let birthYear = $state(1998);
	let heightInput = $state('');
	let heightFt = $state('');
	let heightIn = $state('');
	let weightInput = $state('');
	let restingHrInput = $state('');

	// Height entry follows the app's units until the runner picks their own, so
	// a US runner opens on feet and inches and can switch to centimetres (or the
	// other way) without losing what they typed. Weight and resting heart rate
	// keep following the app's units, as they did before.
	let heightUnitPick = $state<'cm' | 'ftin' | null>(null);
	const heightUnit = $derived(heightUnitPick ?? (prefs.units === 'imperial' ? 'ftin' : 'cm'));

	/** The height on screen, in centimetres, or null while it is blank. */
	function heightCmOnScreen(): number | null {
		if (heightUnit === 'ftin') {
			const totalIn = Number(str(heightFt)) * 12 + Number(str(heightIn));
			return Number.isFinite(totalIn) && totalIn > 0 ? totalIn * 2.54 : null;
		}
		const cm = Number(str(heightInput));
		return Number.isFinite(cm) && cm > 0 ? cm : null;
	}

	/** Pin the entry unit once a height is typed, so a later change to the app's
	 *  units in the header cannot switch the fields out from under the number.
	 *  Both paths are covered. With a typed height the pick is set and the entry
	 *  keeps its unit: 178 cm stays 178 cm, and submits as 178 cm, after the
	 *  header flips to miles. With nothing typed the pick stays null and the
	 *  fields simply follow the app's units, where there is no number to lose. */
	function pinHeightUnit() {
		if (heightUnitPick === null) heightUnitPick = heightUnit;
	}

	/** Switch the entry unit, carrying the height across instead of clearing it. */
	function setHeightUnit(next: 'cm' | 'ftin') {
		if (next === heightUnit) return;
		const cm = heightCmOnScreen();
		heightUnitPick = next;
		if (next === 'cm') {
			heightInput = cm == null ? '' : String(Math.round(cm * 10) / 10);
			heightFt = '';
			heightIn = '';
			return;
		}
		if (cm == null) {
			heightFt = '';
			heightIn = '';
			return;
		}
		const totalIn = cm / 2.54;
		const ft = Math.floor(totalIn / 12);
		let inch = Math.round(totalIn - ft * 12);
		if (inch >= 12) {
			inch -= 12;
			heightFt = String(ft + 1);
		} else {
			heightFt = String(ft);
		}
		heightIn = String(inch);
	}

	const age = $derived(currentYear - birthYear);

	// Strength and body preferences.
	let equipment = $state<
		| 'machines'
		| 'bodyweight'
		| 'bodyweight-dumbbells'
		| 'dumbbells'
		| 'barbell'
		| 'kettlebell'
		| 'bands'
		| 'both'
		| 'full-gym'
	>('both');
	let equipmentItems = $state<('machines' | 'dumbbells' | 'barbell' | 'kettlebell' | 'bands')[]>([]);
	let gymPreset = $state<string | undefined>(undefined);
	// Machines and workouts the runner would rather train. A soft preference the
	// plan reaches for when it fits; it is stored in prefs and read at generation.
	let favoriteMachines = $state<string[]>([]);
	let favoriteWorkouts = $state<string[]>([]);
	// The strength day count now comes from the week template; the effect below
	// proposes a template until the runner edits it, and the daily time cap stays.
	let sessionMinutes = $state(60);
	let tunedMinutes = $state(false);
	let tunedBuild = $state(false);
	// The gap between the two ratings sets the dose, so the opener asks for the
	// honest pair: tight today, aiming high.
	let flexCurrent = $state(1);
	let flexGoal = $state(5);
	// The stretch parts the runner wants mobility aimed at, all that apply. Empty
	// keeps the engine's vote-driven focus, so leaving them off changes nothing.
	let stretchParts = $state<StretchPart[]>([]);
	let customActivity = $state('');
	let showMoreCross = $state(false);
	let crossSchedule = $state<Record<string, number[]>>({});
	let crossTraining = $state<string[]>([]);
	let terrain = $state<'flat' | 'hilly' | 'mixed'>('mixed');
	let niggles = $state('');

	const todayIso = localIso();

	function weekdayIndex(iso: string): number {
		const d = new Date(`${iso}T00:00:00Z`);
		return (d.getUTCDay() + 6) % 7;
	}

	function addOneMonthIso(iso: string): string {
		const d = new Date(`${iso}T00:00:00Z`);
		const day = d.getUTCDate();
		d.setUTCDate(1);
		d.setUTCMonth(d.getUTCMonth() + 1);
		const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
		d.setUTCDate(Math.min(day, lastDay));
		return d.toISOString().slice(0, 10);
	}

	function fmtShortDate(iso: string): string {
		return formatIsoDay(iso, { day: 'numeric', month: 'short' });
	}

	/** Open the native calendar from the icon beside a date field. */
	function openCalendar(el: HTMLInputElement | null) {
		if (!el) return;
		const field = el as HTMLInputElement & { showPicker?: () => void };
		// Focus first: on iOS Safari 17 showPicker() exists but does nothing and
		// does not throw, so focusing the field is what opens the picker there.
		// Other browsers still get the explicit showPicker() call below.
		field.focus();
		if (typeof field.showPicker === 'function') {
			try {
				field.showPicker();
			} catch {
				// Focus is already set, so the field's own picker still opens.
			}
		}
	}

	let startFieldEl = $state<HTMLInputElement | null>(null);
	let raceDateEl = $state<HTMLInputElement | null>(null);

	let draft = $state<CurrentPlan | null>(untrack(() => data.returnPlan ?? null));
	// Set once the plan is stored, when there is a health connector to offer, so
	// the flow shows the connect screen before the completion state. Without a
	// connector the flow goes straight to the completion state.
	let showConnect = $state(false);
	// True once the plan is done and the runner is on the completion state. The
	// tab stays here, whether they connect, skip or return from Google.
	let done = $state(untrack(() => Boolean(data.returnPlan?.weeks?.length)));
	// The health connector returns to /onboarding?connected=... . The server reads
	// the plan when it can, so the done screen renders on the first paint. When
	// that read fails, hold a neutral loading screen until the client fetch
	// resolves instead of flashing the onboarding questions.
	let returnResolved = $state(untrack(() => Boolean(data.returnPlan?.weeks?.length)));
	const resolvingReturn = $derived(
		page.url.searchParams.has('connected') && !returnResolved,
	);
	// Set while the completion screen plays its exit before the app opens.
	let leaving = $state(false);

	let stepIndex = $state(0);
	let dir = $state<1 | -1>(1);
	// The current step's heading, so each move can send focus to the top of the
	// new question instead of leaving it part way down the old one.
	let stepHeading = $state<HTMLElement | null>(null);
	let submitting = $state(false);
	let generating = $state(false);
	// A stable id, so the build overlay can be labelled for assistive tech.
	const buildTitleId = `build-title-${crypto.randomUUID()}`;

	// While the plan builds, the page behind the overlay is not just covered: it
	// cannot be scrolled, and the modal action holds focus inside the overlay, so
	// nothing behind it can be reached with a keyboard or a screen reader.
	$effect(() => {
		if (!generating) return;
		const root = document.documentElement;
		const previous = root.style.overflow;
		root.style.overflow = 'hidden';
		return () => {
			root.style.overflow = previous;
		};
	});
	// The action bar is fixed to the viewport rather than laid out in the flow.
	// The shell is an h-dvh flex chain and every link carries min-h-0, so the
	// section is clamped to the viewport height and a sticky bar there has no
	// travel: sticky may only pin while its container reaches below the viewport,
	// which never happens. So it read as pinned on the steps where nothing
	// scrolled, and rode up on any step where the document did scroll (a long
	// title, a short screen, iOS moving the page for the keyboard). Fixed pins it
	// to the screen, where nothing the page does can move it. The spacer below
	// returns its height to the flow, so the answers keep the room the bar takes
	// and nothing is hidden behind a fixed element.
	let actionBar = $state<HTMLElement | null>(null);
	let actionBarHeight = $state(0);

	$effect(() => {
		const bar = actionBar;
		if (!bar) return;
		const measure = () => {
			const h = bar.getBoundingClientRect().height;
			if (h > 0) actionBarHeight = h;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(bar);
		return () => observer.disconnect();
	});

	let stage = $state(0);
	let stageTimer: ReturnType<typeof setInterval> | undefined;
	const STAGES = [
		'Writing your weeks',
		'Balancing running and strength',
		'Adding the reasons behind each session',
		'Finishing your plan',
	];
	let error = $state<string | null>(null);

	// Race anchor (M4d): a recent race time drives training paces.
	const RACE_DISTANCES: { key: string; label: string; meters: number }[] = [
		{ key: 'mile', label: 'Mile', meters: 1609.34 },
		{ key: '5k', label: '5K', meters: 5000 },
		{ key: '10k', label: '10K', meters: 10000 },
		{ key: 'half', label: 'Half marathon', meters: 21097.5 },
		{ key: 'marathon', label: 'Marathon', meters: 42195 },
	];
	let raceKey = $state('mile');
	// Race time is held in seconds and edited with pickers, so nothing is misread.
	let raceSecs = $state(0);
	// The runner's way past this step with no time to give: Continue stays
	// disabled until a time is in the pickers or this is ticked.
	let raceUnknown = $state(false);

	const selected = $derived(profiles.find((p) => p.slug === slug));
	const needsRaceDate = $derived(slug !== 'whole-fitness');

	const vdot = $derived.by(() => {
		// A skipped effort stays out of the plan entirely: gating here keeps the
		// time out of the payload, out of recentTimes, and off the pace preview,
		// while the pickers keep their numbers, so unchecking the box brings the
		// time straight back.
		if (raceUnknown) return undefined;
		const dist = RACE_DISTANCES.find((d) => d.key === raceKey);
		if (!dist || raceSecs <= 0) return undefined;
		const v = vdotFromRace(dist.meters, raceSecs);
		// Ignore an implausible time rather than set impossible paces.
		return v >= VDOT_MIN && v <= VDOT_MAX ? v : undefined;
	});
	const raceTimeLooksOff = $derived(!raceUnknown && raceSecs > 0 && !vdot);
	function fmtRace(secs: number): string {
		const h = Math.floor(secs / 3600);
		const m = Math.floor((secs % 3600) / 60);
		const sec = secs % 60;
		return h > 0
			? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
			: `${m}:${String(sec).padStart(2, '0')}`;
	}
	const paces = $derived(vdot ? pacesFromVdot(vdot) : undefined);
	const goalPace = $derived.by(() => {
		if (!paces) return undefined;
		switch (slug) {
			case 'marathon':
				return paces.marathon;
			case 'half-marathon':
				return (paces.marathon + paces.threshold) / 2;
			case '10k':
				return paces.threshold;
			case '5k':
				return (paces.threshold + paces.interval) / 2;
			default:
				return paces.threshold;
		}
	});

	const weekStartWeekday = $derived(prefs.weekStart === 1 ? 6 : 0);
	const nextStartName = $derived(DAY_NAMES[weekStartWeekday]);
	const nextWeekStartDate = $derived.by(() => {
		const todayWeekday = weekdayIndex(todayIso);
		const delta = (weekStartWeekday - todayWeekday + 7) % 7 || 7;
		return addDaysIso(todayIso, delta);
	});
	const maxStartIso = $derived(addOneMonthIso(todayIso));
	const resolvedStartDate = $derived(
		startChoice === 'today' ? todayIso : startChoice === 'next' ? nextWeekStartDate : customStartDate || todayIso,
	);

	// The seven weekdays in the runner's own week-start order, so a Sunday-start
	// runner sees Sunday first while the template stays indexed 0 = Monday, the
	// way the engine reads it.
	const displayDays = $derived(
		Array.from({ length: 7 }, (_, i) => (weekStartWeekday + i) % 7),
	);
	// The training days the template declares (everything but rest and cross-train),
	// read by the schedule grid and the plan input, and the strength day count.
	const days = $derived(
		weekTemplate.flatMap((d, i) => (d.role === 'rest' || d.role === 'cross-train' ? [] : [i])),
	);
	const strengthDays = $derived(weekTemplate.filter((d) => d.role === 'strength').length);
	const trainingDayCount = $derived(days.length);

	interface Step {
		id: string;
		title: string;
		lede: string;
		guide: string[];
	}

	// One question per screen. Guides are plain and concrete, and where we can we
	// give ranges so the choice is easy: what is typical, what is better, what is a lot.
	const steps = $derived.by<Step[]>(() => {
		const out: Step[] = [
			{
				id: 'about',
				title: 'A little about you',
				lede: 'Your birth year sets how much weekly volume the plan builds and how gently it climbs, since recovery changes with age. Height, weight and resting heart rate are optional and stay private.',
				guide: [
					'The birth year tunes the training. Your name is just how we greet you.',
					'Everything else is optional.',
				],
			},
			{
				id: 'goal',
				title: 'What are you training for?',
				lede: 'Your goal sets the plan shape: how much easy running, how much quality, and how much strength work sits alongside it. Everything else is built back from it.',
				guide: [
					'Race goals lean on easy running with one or two hard sessions a week.',
					'General fitness spreads effort across running, strength and mobility.',
					'Pick what you are training for, not what sounds best.',
				],
			},
			{
				id: 'start',
				title: 'When should the plan start?',
				lede: 'Pick when week one starts. Today keeps things moving, next week gives you a few days to clear your calendar, and a custom date lines the plan up with a holiday or a break.',
				guide: [
					'Today is the default: week one starts the day you finish here.',
					'Next week starts on your week-start day.',
					'A custom date can be up to a month ahead. No past dates.',
				],
			},
		];
		if (needsRaceDate) {
			out.push({
				id: 'date',
				title: 'When is your race?',
				lede: 'We count back from race day to set each block: a long base, a build, a short peak, a taper, then easy recovery weeks. A far-off date stretches every phase, not just the base.',
				guide: [
					'Most plans want 10 to 20 weeks. Under 8 weeks is a compressed build.',
					'Not sure? Pick the date you are aiming for. You can rebuild later.',
				],
			});
		}
		out.push(
			{
				id: 'race',
				title: 'How fit are you right now?',
				lede: 'A recent race or time trial sets your training paces best, so easy days stay easy and hard days stay hard. It is a starting point, not a target.',
				guide: [
					'Any recent hard effort works: a race, a parkrun or a solo time trial.',
					"No recent effort? Tick I don't know and we estimate from your weekly volume, then adjust after your first runs.",
					'A slow time is fine; we use whatever you give us.',
				],
			},
			// Experience is a valid lever for the ramp and the starting point, and it
			// caps a reported weekly volume; the weekly distance is its own input and
			// gets its own question. See research/wave-12/run-cadence-and-inputs.md.
			{
				id: 'experience',
				title: 'How long have you been running?',
				lede: 'This sets how fast the plan ramps and how far it builds toward, not a weekly mileage. The distance you run now is a separate answer, asked next.',
				guide: [
					'Match the last two months, not your best ever.',
					'Experience sets the ramp and a ceiling. Your weekly distance is its own question.',
					'When in doubt, pick lower. The plan builds from where you are.',
				],
			},
			{
				id: 'volume',
				title: `How many ${prefs.units === 'imperial' ? 'miles' : 'kilometres'} do you run now?`,
				lede: `Your distance in a normal week right now, in ${distanceUnit()}. Week one eases in below it to start gently, then the plan builds with lighter weeks along the way. A starting point, not a limit.`,
				guide: [
					'Use a recent week, not your biggest ever.',
					'The plan builds about 10 percent a week, with a lighter week every fourth.',
					'An honest figure is the safest way to start.',
				],
			},
			{
				id: 'build',
				title: 'How would you like the plan to build?',
				lede: 'Your weekly distance grows from where you are now. This sets how boldly it climbs; it never changes the hard sessions or the number of days.',
				guide: [
					'Ease me in ramps slowly with more step-back weeks. Good when you are new or returning.',
					'Steady grows about 10 percent a week, the usual balance.',
					'Push me climbs faster. Best when you have raced recently and handle the load.',
					'You can rebuild with a different choice any time.',
				],
			},
			{
				id: 'days',
				title: 'Shape your training week',
				lede: 'Set a role for each day: the long run, a run, strength, rest or cross-training. We start you with a shape that suits your goal, and you change any day. Then block the hours you are usually free.',
				guide: [
					'Three or four training days is enough to progress. Fewer is fine; the plan scales to what you can do.',
					'The long run sits on the day you choose, and the day after it starts as rest so you recover.',
					'Block each stretch of free time, for example 6:00 to 7:30 before work.',
					'Change your week any time in Settings, under Training.',
				],
			},
			{
				id: 'equipment',
				title: 'What will you train strength with?',
				lede: 'Pick the setup, the kind of strength work you want, then tick the kit you actually have. The setup shapes the circuit; your kit narrows the moves.',
				guide: [
					'Machines fix the path, so they are easy to load and repeat week to week.',
					'Bodyweight needs no kit and trains balance and single-leg control.',
					'Leave your kit blank to use everything the setup allows.',
				],
			},
			{
				id: 'strength',
				title: 'How should the strength work fit?',
				lede: 'Strength protects joints and supports running economy. Your strength days come from your week, and this sets how long each session can run. We keep one workout a day, so a run and strength never share a day.',
				guide: [
					'Two or three strength days a week builds well; fewer is fine when your week is full.',
					'A 30 minute session is about 5 moves, 45 minutes about 6, and an hour about 8.',
					'Make the lowering phase the slow part, then add load or harder variations over time.',
				],
			},
			{
				id: 'favoriteMachines',
				title: 'Favorite machines',
				lede: 'Pick the machines you enjoy. When a strength day fits, the plan reaches for these first. Leave it blank if you have no preference.',
				guide: [
					'Pick machines you can actually get to at your gym, so the plan does not name kit you cannot use.',
					'A favorite only applies where it fits, so the plan is never forced into a session that does not suit the day.',
				],
			},
			{
				id: 'favoriteWorkouts',
				title: 'Favorite workouts',
				lede: 'Pick the workouts you enjoy. When a mobility day fits, the plan names one of these first. Leave it blank if you have no preference.',
				guide: [
					'Pick sessions you enjoy, so the plan reaches for them when the day fits.',
					'Pick as many or as few as you like; the plan fills the rest.',
				],
			},
			{
				id: 'flexibility',
				title: 'How flexible are you, and where do you want to be?',
				lede: 'Rate your flexibility today and the range you want. Every workout warms up dynamically and ends with gentle stretches. The gap between now and your goal sets how much mobility work we add.',
				guide: [
					'For running, more range is not always better. Train toward the range you need, then hold it.',
					'Tighter runners often gain the most from gentle, regular stretching.',
					'Long static holds before hard running can cost a little power, so we place them after.',
				],
			},
			{
				id: 'crossTraining',
				title: 'Any cross-training you can do?',
				lede: 'Low-impact aerobic work builds fitness while sparing the running legs. Useful when you are sore or building back from a break.',
				guide: [
					'Bike, pool or rower are the usual picks. Choose any you can get to.',
					'We only use it where it fits, never in place of key running.',
				],
			},
			{
				id: 'terrain',
				title: 'What do you mostly run on?',
				lede: 'Terrain shapes your hard sessions. Hills build power and economy, so on hilly ground we lean toward hill work.',
				guide: [
					'Flat: road speed work.',
					'Hilly: hill reps that build strength-endurance.',
					'Mixed: a blend. Pick this if you are not sure.',
				],
			},
			{
				id: 'niggles',
				title: 'Anything sore or tight?',
				lede: 'Tell us what to be careful with and we keep it in mind. This is not medical advice.',
				guide: [
					'For example: a cranky Achilles, a knee that aches on downhills, a tight hamstring.',
					'If something is sharp or getting worse, see a professional first.',
				],
			},
			{
				id: 'notes',
				title: 'Anything your coach should know?',
				lede: 'This goes straight into the prompt that writes your plan, so write it like a note to a coach.',
				guide: [
					'For example: a hilly course, only dumbbells at home, a day you want kept free.',
					'Leave it blank if there is nothing to add.',
				],
			},
		);
		return out;
	});

	const step = $derived(steps[Math.min(stepIndex, steps.length - 1)]);
	// The step body is the page's only scroll region: it takes the height the
	// header, the question and the action bar leave over, so search and filter
	// rows stay put and nothing needs a second scroll to reach the end. Every
	// step body carries a small inset so a focused control's outline is not
	// clipped at the scroll edge; the horizontal inset uses a matching negative
	// margin to leave content where it was. The favourite steps also make the
	// body a flex column, so their card can stretch to the region and scroll its
	// own list inside.
	const stepScrollClass = $derived(
		[
			'min-h-0 flex-1',
			'px-1.5 -mx-1.5 py-1.5',
			step.id === 'favoriteMachines' || step.id === 'favoriteWorkouts' ? 'flex flex-col' : '',
		]
			.filter(Boolean)
			.join(' '),
	);
	// The favourites card also needs the ScrollArea's inner wrapper to pass the
	// height through, or `flex-1` stops at that plain div and the card grows with
	// its list instead of scrolling inside the step.
	const stepContentClass = $derived(
		step.id === 'favoriteMachines' || step.id === 'favoriteWorkouts'
			? 'flex min-h-0 flex-1 flex-col'
			: '',
	);
	const isLast = $derived(stepIndex >= steps.length - 1);
	const progress = $derived((Math.min(stepIndex, steps.length - 1) + 1) / steps.length);

	const recWeekly = $derived(recommendWeeklyKm(experience, slug, prefs.units, age));
	const recMinutes = $derived(recommendSessionMinutes());
	const recBuild = $derived(recommendBuildPreference(experience));

	// Propose a weekly template from the goal and experience until the runner edits
	// it, and default the strength aim the same way. Every answer is theirs to
	// change, so nothing is invented silently behind the grid.
	$effect(() => {
		if (!tunedTemplate) weekTemplate = proposeWeekTemplate(experience);
		if (!tunedFocus) strengthFocus = slug === 'whole-fitness' ? 'full-body' : 'running';
		if (!tunedMinutes) sessionMinutes = recMinutes.value;
		if (!tunedBuild) buildPreference = recBuild.value;
	});

	const flexGap = $derived(Math.max(0, flexGoal - flexCurrent));
	const flexCadence = $derived.by(() => {
		if (flexGap <= 0)
			return 'You are happy with your range, so we keep a short maintenance stretch after runs.';
		// The target the gap sets, not a floor: the engine eases the count in
		// lighter weeks, and the schedule can trim a session that will not fit.
		return `We aim for ${flexGap} mobility ${flexGap === 1 ? 'workout' : 'workouts'} a week, and more when the schedule has room.`;
	});

	const EXPERIENCE: { v: 'beginner' | 'intermediate' | 'advanced'; name: string; note: string }[] = [
		{ v: 'beginner', name: 'Beginner', note: 'New to running, or back after a long break.' },
		{ v: 'intermediate', name: 'Intermediate', note: 'Running consistently for a year or more.' },
		{ v: 'advanced', name: 'Advanced', note: 'Years of steady, structured training.' },
	];

	const BUILD_PREFS: { v: 'ease-in' | 'steady' | 'ambitious'; name: string; note: string }[] = [
		{ v: 'ease-in', name: 'Ease me in', note: 'Slower ramp, and more step-back weeks.' },
		{ v: 'steady', name: 'Steady', note: 'About 10 percent a week, the usual balance.' },
		{ v: 'ambitious', name: 'Push me', note: 'A bolder climb if you are handling the load.' },
	];

	const EQUIPMENT: {
		v:
			| 'machines'
			| 'bodyweight'
			| 'bodyweight-dumbbells'
			| 'dumbbells'
			| 'barbell'
			| 'kettlebell'
			| 'bands'
			| 'both'
			| 'full-gym';
		name: string;
		note: string;
	}[] = [
		{ v: 'machines', name: 'Machines', note: 'Fixed path, easy to load and repeat.' },
		{ v: 'bodyweight', name: 'Bodyweight', note: 'No equipment; trains balance and single-leg control.' },
		{
			v: 'bodyweight-dumbbells',
			name: 'Bodyweight plus dumbbells',
			note: 'Starts bodyweight, then adds dumbbells as the plan progresses.',
		},
		{ v: 'dumbbells', name: 'Dumbbells', note: 'A pair of dumbbells, plus bodyweight.' },
		{ v: 'barbell', name: 'Barbell', note: 'Barbell and rack work for the heaviest strength.' },
		{ v: 'kettlebell', name: 'Kettlebell', note: 'Swings and single-leg work with a bell or two.' },
		{ v: 'bands', name: 'Bands and home kit', note: 'Resistance bands and a chair, for training at home.' },
		{ v: 'both', name: 'A mix', note: 'Legs from bodyweight, a machine or two up top.' },
		{ v: 'full-gym', name: 'Full gym', note: 'Machines and free weights, a broad circuit.' },
	];

	const EQUIPMENT_ITEMS: { v: 'machines' | 'dumbbells' | 'barbell' | 'kettlebell' | 'bands'; name: string }[] = [
		{ v: 'machines', name: 'Machines' },
		{ v: 'dumbbells', name: 'Dumbbells' },
		{ v: 'barbell', name: 'Barbell' },
		{ v: 'kettlebell', name: 'Kettlebell' },
		{ v: 'bands', name: 'Bands' },
	];
	const STRETCHING: { v: 'after-runs' | 'rest-days' | 'both' | 'none'; name: string; note: string }[] = [
		{ v: 'after-runs', name: 'After easy runs', note: 'Fits into the cool-down.' },
		{ v: 'rest-days', name: 'On rest days', note: 'A short mobility session.' },
		{ v: 'both', name: 'Both', note: 'After runs and on rest days.' },
		{ v: 'none', name: 'None', note: 'Keep the plan lean.' },
	];
	const TERRAIN: { v: 'flat' | 'hilly' | 'mixed'; name: string; note: string }[] = [
		{ v: 'flat', name: 'Flat', note: 'Road speed work.' },
		{ v: 'hilly', name: 'Hilly', note: 'Hill reps for power and economy.' },
		{ v: 'mixed', name: 'Mixed', note: 'A blend. Pick this if unsure.' },
	];
	const CROSS: { v: string; name: string }[] = [
		{ v: 'bike', name: 'Bike' },
		{ v: 'swim', name: 'Swim' },
		{ v: 'rower', name: 'Rower' },
		{ v: 'elliptical', name: 'Elliptical' },
		{ v: 'soccer', name: 'Soccer' },
		{ v: 'tennis', name: 'Tennis' },
		{ v: 'pickleball', name: 'Pickleball' },
		{ v: 'basketball', name: 'Basketball' },
		{ v: 'dance', name: 'Dance' },
		{ v: 'yoga', name: 'Yoga' },
		{ v: 'hiking', name: 'Hiking' },
		{ v: 'skiing', name: 'Skiing' },
	];
	const CROSS_PRIMARY = CROSS.slice(0, 6);
	const CROSS_MORE = CROSS.slice(6);

	onMount(async () => {
		// The server already loaded the plan for a health-connector return, so the
		// done screen is already rendered. Nothing to fetch.
		if (data.returnPlan?.weeks?.length) return;
		// Returning from the health connector: the callback sends the runner back to
		// this page with connected set. Show the completion state, so the connect
		// path ends on the same screen as the skip path.
		if (page.url.searchParams.has('connected')) {
			try {
				const plan = await api.currentPlan(auth.user?.id ?? null);
				if (plan?.weeks?.length) {
					draft = plan;
					done = true;
					returnResolved = true;
					return;
				}
			} catch {
				// No plan to show; fall through to the normal onboarding flow.
			}
			// The return has been handled, either with a plan or without one. Let
			// the page leave the loading screen and show whichever state applies.
			returnResolved = true;
		}
		// Prefill the name from the Google sign-in, using the first word. Blank when
		// Google gave us no name.
		const googleName = auth.user?.name?.trim();
		if (googleName) firstName = googleName.split(/\s+/)[0] ?? '';
		try {
			profiles = (await api.profiles()).profiles;
		} catch {
			error = 'Could not load goal profiles.';
		}
		// Offer the connect step only when the server has the connector set up and
		// it is not already linked. Same check the Settings connections page uses.
		try {
			const res = await api.connections();
			const provider = res.providers.find((p) => p.id === 'google-health');
			showConnectStep = Boolean(provider?.configured && !provider.connected);
		} catch {
			// No connections to offer; leave the step out.
		}
	});

	/** Open the connector in a new tab, so the answers on this page are never lost.
	 * The connector returns to this page, which shows the completion state, so the
	 * runner lands on the finish screen whether they connect or skip. */
	function connectHealth() {
		window.open(api.connectionConnectUrl('google-health', '/onboarding'), '_blank', 'noopener');
	}

	/** A number input binds as a number, a text input as a string; normalise both. */
	function str(v: unknown): string {
		return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
	}

	/** Vitals in stored metric, converted from the runner's units. Null when blank or implausible. */
	function vitalsToStore(): { heightCm: number | null; weightKg: number | null; restingHr: number | null } {
		const w = Number(str(weightInput));
		const hr = Number(str(restingHrInput));
		const heightCm = heightCmOnScreen() ?? Number.NaN;
		const weightKg = prefs.units === 'imperial' ? w / 2.20462 : w;
		return {
			heightCm: Number.isFinite(heightCm) && heightCm >= 120 && heightCm <= 250 ? Math.round(heightCm * 10) / 10 : null,
			weightKg: Number.isFinite(weightKg) && weightKg >= 25 && weightKg <= 300 ? Math.round(weightKg * 10) / 10 : null,
			restingHr: Number.isFinite(hr) && hr >= 30 && hr <= 120 ? Math.round(hr) : null,
		};
	}

	// The roles a day can carry, in the order a tap cycles them, and the focus a
	// strength day can carry. Plain words, so the grid and the cards read the same.
	const ROLE_CYCLE: DayRole[] = ['run', 'strength', 'long', 'cross-train', 'rest'];
	const FOCUS_CYCLE: StrengthDayFocus[] = ['rotate', 'legs', 'upper', 'back', 'push', 'pull', 'core'];

	function roleLabel(role: DayRole): string {
		switch (role) {
			case 'long':
				return 'Long run';
			case 'run':
				return 'Run';
			case 'strength':
				return 'Strength';
			case 'cross-train':
				return 'Cross-train';
			default:
				return 'Rest';
		}
	}

	function focusLabel(focus: StrengthDayFocus | undefined): string {
		switch (focus) {
			case 'legs':
				return 'Legs';
			case 'upper':
				return 'Upper body';
			case 'back':
				return 'Back';
			case 'push':
				return 'Push';
			case 'pull':
				return 'Pull';
			case 'core':
				return 'Core';
			default:
				return 'Rotating';
		}
	}

	/** The visual weight of a role in the editor: the long run stands out, rest recedes. */
	function roleClass(role: DayRole): string {
		switch (role) {
			case 'long':
				return 'border-ink bg-ink font-semibold text-paper';
			case 'run':
			case 'strength':
			case 'cross-train':
				return 'border-hairline bg-sunken';
			default:
				return 'border-dashed border-hairline text-steel';
		}
	}

	/**
	 * The default week when the runner has not chosen one: a shape the research
	 * supports (a weekend long run, quality midweek, rest the day after the long
	 * run, strength on non-quality days), scaled to experience. It is a starting
	 * point the runner edits, never a fixed grid.
	 */
	function defaultWeekTemplate(experience: 'beginner' | 'intermediate' | 'advanced'): WeekTemplate {
		const day = (role: DayRole, focus?: StrengthDayFocus): WeekTemplate[number] =>
			focus ? { role, focus } : { role };
		if (experience === 'beginner') {
			// Four training days: a run, a strength day, an easy run, the long run.
			return [
				day('run'),
				day('strength'),
				day('rest'),
				day('run'),
				day('rest'),
				day('long'),
				day('rest'),
			];
		}
		if (experience === 'advanced') {
			// Six training days: runs and two strength days around the long run.
			return [
				day('run'),
				day('strength'),
				day('run'),
				day('strength'),
				day('run'),
				day('long'),
				day('rest'),
			];
		}
		// Five training days, the common intermediate shape.
		return [
			day('run'),
			day('strength'),
			day('run'),
			day('rest'),
			day('run'),
			day('long'),
			day('rest'),
		];
	}

	/**
	 * Propose a week from the experience. The proposal is the default shape; the
	 * runner changes any day. Whole fitness keeps the same skeleton (its "long" day
	 * is the week's longest run).
	 */
	function proposeWeekTemplate(
		experience: 'beginner' | 'intermediate' | 'advanced',
	): WeekTemplate {
		return defaultWeekTemplate(experience).map((d) => ({ ...d }));
	}

	function cycleRole(d: number) {
		const current = weekTemplate[d]?.role ?? 'rest';
		const next = ROLE_CYCLE[(ROLE_CYCLE.indexOf(current) + 1) % ROLE_CYCLE.length]!;
		const nextTemplate = weekTemplate.map((day, i) =>
			i === d ? { ...day, role: next } : day,
		);
		// Only one long run in a week: moving the long day clears the old one.
		if (next === 'long') {
			for (let i = 0; i < nextTemplate.length; i++) {
				if (i !== d && nextTemplate[i]!.role === 'long') nextTemplate[i] = { role: 'run' };
			}
		}
		weekTemplate = nextTemplate;
		tunedTemplate = true;
	}

	function cycleFocus(d: number) {
		const current = weekTemplate[d]?.focus ?? 'rotate';
		const next = FOCUS_CYCLE[(FOCUS_CYCLE.indexOf(current) + 1) % FOCUS_CYCLE.length]!;
		weekTemplate = weekTemplate.map((day, i) => (i === d ? { ...day, focus: next } : day));
		tunedTemplate = true;
	}

	function templateSummary(): string {
		const count = (role: DayRole) => weekTemplate.filter((d) => d.role === role).length;
		const parts: string[] = [];
		const runs = count('run');
		const longs = count('long');
		const strength = count('strength');
		const cross = count('cross-train');
		const rest = count('rest');
		if (longs) parts.push(`${longs} long run`);
		if (runs) parts.push(`${runs} ${runs === 1 ? 'run' : 'runs'}`);
		if (strength) parts.push(`${strength} strength`);
		if (cross) parts.push(`${cross} cross-train`);
		parts.push(`${rest} rest ${rest === 1 ? 'day' : 'days'}`);
		return `${trainingDayCount} training ${trainingDayCount === 1 ? 'day' : 'days'}: ${parts.join(', ')}.`;
	}

	function toggleCrossDay(key: string, d: number) {
		const cur = crossSchedule[key] ?? [];
		const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b);
		crossSchedule = { ...crossSchedule, [key]: next };
	}
	function crossLabel(id: string): string {
		if (id === 'custom') return customActivity.trim() || 'Your activity';
		return CROSS.find((c) => c.v === id)?.name ?? id;
	}

	function toggleCross(v: string) {
		crossTraining = crossTraining.includes(v)
			? crossTraining.filter((x) => x !== v)
			: [...crossTraining, v];
	}

	function toggleStretchPart(v: StretchPart) {
		stretchParts = stretchParts.includes(v)
			? stretchParts.filter((x) => x !== v)
			: [...stretchParts, v];
	}

	async function enterApp() {
		// Refresh the shared plan store, so the app shows the plan onboarding just
		// built. The store loads once and then bails, and a brand-new runner loads
		// it (empty) before onboarding, so without this the app keeps its
		// "no plan yet" state even though the plan exists.
		await reloadPlan().catch(() => {});
		// Play the completion screen's exit, then open the app as a client-side
		// navigation so the route transition carries the move instead of a reload.
		if (typeof window === 'undefined') return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			await goto('/');
			return;
		}
		leaving = true;
		await new Promise((r) => setTimeout(r, 340));
		await goto('/');
	}
	/** Connect in a new tab, then show the completion state in this tab. */
	function connectFromFinish() {
		connectHealth();
		done = true;
	}

	// Whether the current step is answerable, so Continue can be disabled until
	// it is. Pure, with no side effects on the error message.
	const stepValid = $derived.by(() => {
		if (step.id === 'start' && startChoice === 'custom') {
			return !!customStartDate && customStartDate >= todayIso && customStartDate <= maxStartIso;
		}
		if (step.id === 'date') return !!targetDate;
		if (step.id === 'race') return raceUnknown || raceSecs > 0;
		if (step.id === 'days') return days.length >= 2;
		return true;
	});

	function validate(): boolean {
		if (step.id === 'start' && startChoice === 'custom') {
			if (!customStartDate) {
				error = 'Pick a start date.';
				return false;
			}
			if (customStartDate < todayIso) {
				error = 'The start date cannot be in the past.';
				return false;
			}
			if (customStartDate > maxStartIso) {
				error = 'Pick a start date within the next month.';
				return false;
			}
		}
		if (step.id === 'date' && !targetDate) {
			error = 'Pick a race date.';
			return false;
		}
		if (step.id === 'race' && !raceUnknown && raceSecs <= 0) {
			error = "Enter a recent race time, or tick I don't know.";
			return false;
		}
		if (step.id === 'days' && days.length < 2) {
			error = 'Choose at least two training days.';
			return false;
		}
		error = null;
		return true;
	}

	// Steps swap inside a {#key} block, so the shell keeps the scroll position the
	// last step left and the new question opens part way down. On Continue and
	// Back we move focus to the new step's heading and bring its top into view.
	// The scroll target is found by walking up from the heading to whichever
	// ancestor actually scrolls, rather than assumed to be window; under reduced
	// motion the move is a jump instead of a glide.
	async function landStepAtTop() {
		await tick();
		const heading = stepHeading;
		if (!heading) return;
		// Focus the heading without letting the browser jump to it, so a keyboard
		// or screen reader user starts at the top of the new question.
		heading.focus({ preventScroll: true });
		const behavior: ScrollBehavior = prefersReducedMotion.current ? 'auto' : 'smooth';
		let node = heading.parentElement;
		while (node) {
			const overflowY = getComputedStyle(node).overflowY;
			if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
				node.scrollTo({ top: 0, behavior });
				return;
			}
			node = node.parentElement;
		}
		// The step's own scroll region carries the answers; this fallback covers a
		// step short enough that no ancestor overflows, where there is nothing to
		// reset anyway, and the rare tall viewport where a shell wrapper scrolls.
		window.scrollTo({ top: 0, behavior });
	}

	function next() {
		if (!validate()) return;
		dir = 1;
		stepIndex = Math.min(steps.length - 1, stepIndex + 1);
		void landStepAtTop();
	}
	function back() {
		error = null;
		dir = -1;
		stepIndex = Math.max(0, stepIndex - 1);
		void landStepAtTop();
	}

	async function submit() {
		if (!validate()) return;
		submitting = true;
		error = null;
		generating = true;
		stage = 0;
		try {
			stageTimer = setInterval(() => {
				stage = Math.min(STAGES.length - 1, stage + 1);
			}, 2200);

			const recentTimes = vdot ? { [raceKey]: fmtRace(raceSecs) } : undefined;

			const weeklyNum = str(weeklyKm) ? Number(str(weeklyKm)) : undefined;

			const body: GeneratePlanInput = {
				goalProfileSlug: slug,
				startDate: resolvedStartDate,
				availableDays: days,
				baseline: {
					experience,
					buildPreference,
					equipment,
					...(equipmentItems.length ? { equipmentItems } : {}),
					// The runner's declared week is the primary input; the engine
					// honours it rather than inferring the shape. availableDays stays
					// for an older plan shape and for the rebuild.
					weekTemplate,
					strengthFocus,
					strengthDays,
					sessionMinutes,
					flexibility: { current: flexCurrent, goal: flexGoal },
					...stretchPartsField(stretchParts),
					...(customActivity.trim() ? { customActivity: customActivity.trim() } : {}),
					...(() => {
						const schedule = [
							...crossTraining.map((a) => ({ activity: crossLabel(a), days: crossSchedule[a] ?? [] })),
							...(customActivity.trim()
								? [{ activity: customActivity.trim(), days: crossSchedule.custom ?? [] }]
								: []),
						].filter((e) => e.days.length);
						return schedule.length ? { crossTrainingSchedule: schedule } : {};
					})(),
					terrain,
					...(crossTraining.length ? { crossTraining } : {}),
					...(str(niggles) ? { niggles: str(niggles) } : {}),
					...(recentTimes ? { recentTimes } : {}),
					weeklyKm:
						weeklyNum != null && Number.isFinite(weeklyNum) && weeklyNum > 0
							? prefs.units === 'imperial'
								? Math.round(milesToKm(weeklyNum) * 10) / 10
								: weeklyNum
							: recWeekly.value,
					...(str(notes) ? { notes: str(notes) } : {}),
				},
				...(needsRaceDate && targetDate ? { targetDate } : {}),
			};

			// Store the personal details first, so plan generation reads the age.
			// The birth year is stored as a year so it stays right over time.
			await setPersonal({ name: str(firstName), birthYear });
			await setVitals(vitalsToStore());

			// Store the equipment choice first, so plan generation reads it.
			await setEquipment(equipment);
			await setEquipmentItems(equipmentItems);
			await setGymPreset(gymPreset);

			// Store the favorites next, so the generated plan can lean on them.
			await setFavoriteMachines(favoriteMachines);
			await setFavoriteWorkouts(favoriteWorkouts);

			// Store the blocked-out windows, if the runner added any.
			await setSchedule(schedule);

			await Promise.race([
				api.generatePlan(body),
				new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 25000)),
			]);
			// The plan is stored. Load it, then land on the finish screen, or the
			// connect screen when there is a health connector to offer.
			draft = await api.currentPlan(auth.user?.id ?? null);
			if (showConnectStep) showConnect = true;
			else done = true;
			generating = false;
			submitting = false;
		} catch (e) {
			const timedOut = e instanceof Error && e.message === 'timeout';
			error = timedOut
				? 'That took longer than expected. Your answers are still here, so give it another go.'
				: 'We could not build the plan just now. Try again.';
			reportClientError('generate-failed', timedOut ? 'timeout' : String(e), e);
			// Always re-enable the button, so a failed attempt is never a dead end.
			generating = false;
			submitting = false;
		} finally {
			if (stageTimer) {
				clearInterval(stageTimer);
				stageTimer = undefined;
			}
		}
	}
</script>

{#if resolvingReturn}
	<div class="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center" aria-busy="true">
		<p class="tabular text-sm text-steel">Loading your plan…</p>
	</div>
{:else if draft}
	{#if done}
		<section class="sg-done-screen mx-auto max-w-xl text-center" class:sg-leaving={leaving}>
			<div class="sg-done-mark mx-auto" aria-hidden="true">
				<svg viewBox="0 0 48 48" fill="none" class="block h-20 w-20">
					<circle
						class="sg-done-ring"
						cx="24"
						cy="24"
						r="21"
						stroke="var(--signal-ink)"
						stroke-width="2"
					></circle>
					<path
						class="sg-done-check"
						d="M15 24.5l6.5 6.5L33 18"
						stroke="var(--signal-ink)"
						stroke-width="3"
						stroke-linecap="round"
						stroke-linejoin="round"
					></path>
				</svg>
			</div>
			<p class="sg-done-item mt-6 eyebrow" style="--i: 0">
				{draft.weeks.length} weeks ready
			</p>
			<h1 class="sg-done-item page-title mt-2" style="--i: 1">
				Your plan is built
			</h1>
			<p class="sg-done-item mt-3 text-sm leading-relaxed text-steel" style="--i: 2">
				Saved and ready. It keeps adapting as you train, meeting the runner you are becoming.
			</p>
			<button
				type="button"
				onclick={enterApp}
				disabled={leaving}
				class="sg-done-item mt-8 w-full rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
				style="--i: 3"
			>
				Enter Stride
			</button>
		</section>
	{:else if showConnect}
		<section class="mx-auto max-w-xl">
			<p class="eyebrow">One last thing</p>
			<h1 class="page-title mt-1">Your plan is ready</h1>
			<p class="mt-2 text-sm leading-relaxed text-steel">
				Link Google Health to pull in the runs and rides you do outside the plan, so your real work counts and the plan stays honest. It opens Google in a new tab, so this page stays put.
			</p>
			<button type="button" onclick={connectFromFinish} class="mt-6 w-full rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90">
				Connect Google Health
			</button>
			<button type="button" onclick={() => (done = true)} class="mt-3 w-full rounded-md border border-hairline-strong px-5 py-3 text-sm text-steel hover:border-signal hover:text-signal-ink">
				Skip for now
			</button>
			<p class="mt-2 text-xs text-steel">You can connect any time from Settings.</p>
		</section>
	{/if}
{:else}
	<!-- The step flow fills the viewport: header, question, a scroll region for
	     the answers, then the action bar. The flex chain runs from the app shell
	     down to this section, so the scroll region takes whatever height is left
	     over and the bar can sit in the flow instead of overlaying the content. -->
	<section class="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
		<!-- Sticky top bar. The Sign out and close controls live in the app shell
		     as a fixed float on the right, so this reserves room for them and the
		     two read as one bar. z is under the float (40) so they stay tappable. -->
		<header
			data-app-header
			class="sticky top-0 z-30 -mx-4 shrink-0 border-b border-hairline bg-paper/95 px-4 backdrop-blur"
			style="padding-top: env(safe-area-inset-top)"
		>
			<div class="flex min-h-[3.25rem] items-center justify-between gap-2 pb-1 pt-2 pr-36 sm:pr-0">
				<p class="tabular text-xs text-steel">
					Step {Math.min(stepIndex, steps.length - 1) + 1} of {steps.length}
				</p>
				<div class="flex items-center gap-2">
					<div class="flex overflow-hidden rounded-md border border-hairline" role="group" aria-label="Units">
						{#each [{ v: 'imperial', l: 'mi' }, { v: 'metric', l: 'km' }] as opt (opt.v)}
							<button
								type="button"
								aria-pressed={prefs.units === opt.v}
								onclick={() => setUnits(opt.v as 'metric' | 'imperial')}
								class="px-2 py-0.5 text-xs {prefs.units === opt.v ? 'bg-ink text-paper' : 'text-steel hover:text-ink'}"
							>
								{opt.l}
							</button>
						{/each}
					</div>
					<p class="tabular w-9 text-right text-xs text-steel">{Math.round(progress * 100)}%</p>
				</div>
			</div>
			<div class="h-1 w-full overflow-hidden rounded-full bg-hairline">
				<div class="h-full rounded-full bg-signal-ink transition-[width] duration-500 ease-out" style="width: {progress * 100}%"></div>
			</div>
		</header>

	{#key step.id}
		<div class="flex min-h-0 flex-1 flex-col {dir === 1 ? 'sg-enter-right' : 'sg-enter-left'}">
			<!-- The question and its notes button. The lede and the guide lines
			     live in the popover, so nothing explanatory trails the answers. -->
			<div class="flex shrink-0 items-start gap-3 pr-1 pt-6">
				<h1
					bind:this={stepHeading}
					tabindex="-1"
					class="page-title min-w-0 flex-1 outline-none"
				>
					{step.title}
				</h1>
				<InfoButton
					term={step.title}
					definition={step.lede}
					notes={step.guide}
					label="Notes on this question"
				/>
			</div>

			<ScrollArea
				frameClass="mt-3.5 flex min-h-0 flex-1 flex-col"
				class={stepScrollClass}
				contentClass={stepContentClass}
				label={step.title}
			>
				{#if step.id === 'about'}
					<div class="grid gap-4">
						<label class="block">
							<span class="text-sm font-medium">What should we call you?</span>
							<input
								type="text"
								bind:value={firstName}
								maxlength="40"
								placeholder="First name"
								class="mt-1 w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-sm"
							/>
						</label>
						<label class="block">
							<span class="text-sm font-medium">Birth year</span>
							<select
								bind:value={birthYear}
								class="tabular mt-1 w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-sm"
							>
								{#each birthYears as year (year)}
									<option value={year}>{year}</option>
								{/each}
							</select>
							<span class="mt-1 block text-xs text-steel">Used only to tune the plan by age band.</span>
						</label>
						<div class="grid gap-3">
							<div class="flex items-center justify-between gap-2">
								<p class="eyebrow">Vitals, optional</p>
								<InfoButton
									term="Vitals"
									definition="Stored to tune the plan by pace and heart-rate zones. Never shown to anyone else."
								/>
							</div>
							<div class="grid gap-1">
								<div class="flex items-center justify-between gap-2">
									<span class="text-sm font-medium">Height</span>
									<div
										class="flex overflow-hidden rounded-md border border-hairline"
										role="group"
										aria-label="Height unit"
									>
										{#each [{ v: 'ftin', l: 'ft in' }, { v: 'cm', l: 'cm' }] as opt (opt.v)}
											<button
												type="button"
												aria-pressed={heightUnit === opt.v}
												onclick={() => setHeightUnit(opt.v as 'cm' | 'ftin')}
												class="min-h-11 min-w-11 px-2 text-xs {heightUnit === opt.v
													? 'bg-ink text-paper'
													: 'text-steel hover:text-ink'}"
											>
												{opt.l}
											</button>
										{/each}
									</div>
								</div>
								{#if heightUnit === 'ftin'}
									<div class="mt-1 flex items-center gap-2">
										<input
											type="number"
											bind:value={heightFt}
											oninput={pinHeightUnit}
											aria-label="Height in feet"
											placeholder="5"
											class="tabular w-full min-w-0 rounded-xl border border-hairline bg-paper px-3 py-3 text-sm"
										/>
										<span class="shrink-0 text-[10px] uppercase tracking-wide text-steel">ft</span>
										<input
											type="number"
											bind:value={heightIn}
											oninput={pinHeightUnit}
											aria-label="Height in additional inches"
											placeholder="9"
											class="tabular w-full min-w-0 rounded-xl border border-hairline bg-paper px-3 py-3 text-sm"
										/>
										<span class="shrink-0 text-[10px] uppercase tracking-wide text-steel">in</span>
									</div>
								{:else}
									<input
										type="number"
										bind:value={heightInput}
										oninput={pinHeightUnit}
										aria-label="Height in centimetres"
										placeholder="178"
										class="tabular mt-1 w-full min-w-0 rounded-xl border border-hairline bg-paper px-3 py-3 text-sm"
									/>
									<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">cm</span>
								{/if}
							</div>
							<div class="grid grid-cols-2 gap-2">
								<label class="block">
									<span class="text-sm font-medium">Weight</span>
									<input
										type="number"
										bind:value={weightInput}
										placeholder={prefs.units === 'imperial' ? '160' : '72'}
										class="tabular mt-1 w-full min-w-0 rounded-xl border border-hairline bg-paper px-3 py-3 text-sm"
									/>
									<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">
										{prefs.units === 'imperial' ? 'lb' : 'kg'}
									</span>
								</label>
								<label class="block">
									<span class="text-sm font-medium">Resting HR</span>
									<input
										type="number"
										bind:value={restingHrInput}
										min="30"
										max="120"
										placeholder="60"
										class="tabular mt-1 w-full min-w-0 rounded-xl border border-hairline bg-paper px-3 py-3 text-sm"
									/>
									<span class="mt-1 block text-[10px] uppercase tracking-wide text-steel">bpm</span>
								</label>
							</div>
						</div>
					</div>
				{:else if step.id === 'goal'}
					<div class="grid gap-2">
						{#each profiles as p (p.slug)}
							<button
								type="button"
								aria-pressed={slug === p.slug}
								onclick={() => (slug = p.slug)}
								class="flex flex-col rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {slug === p.slug
									? 'border-signal-ink bg-signal-wash'
									: 'border-hairline hover:border-steel'}"
							>
								<span class="font-display font-medium">{p.name}</span>
								<span class="mt-0.5 text-sm text-steel">{p.description}</span>
							</button>
						{/each}
					</div>
				{:else if step.id === 'start'}
					<div class="grid gap-2">
						<button
							type="button"
							aria-pressed={startChoice === 'today'}
							onclick={() => (startChoice = 'today')}
							class="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {startChoice === 'today'
								? 'border-signal-ink bg-signal-wash'
								: 'border-hairline hover:border-steel'}"
						>
							<span class="font-display font-medium">Today</span>
							<span class="tabular text-sm text-steel">{fmtShortDate(todayIso)}</span>
						</button>
						<button
							type="button"
							aria-pressed={startChoice === 'next'}
							onclick={() => (startChoice = 'next')}
							class="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {startChoice === 'next'
								? 'border-signal-ink bg-signal-wash'
								: 'border-hairline hover:border-steel'}"
						>
							<span class="font-display font-medium">Next {nextStartName}</span>
							<span class="tabular text-sm text-steel">{fmtShortDate(nextWeekStartDate)}</span>
						</button>
						<button
							type="button"
							aria-pressed={startChoice === 'custom'}
							onclick={() => (startChoice = 'custom')}
							class="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {startChoice === 'custom'
								? 'border-signal-ink bg-signal-wash'
								: 'border-hairline hover:border-steel'}"
						>
							<span class="font-display font-medium">Pick a date</span>
							<span class="tabular text-sm text-steel">{customStartDate ? fmtShortDate(customStartDate) : 'Choose a date'}</span>
						</button>
						{#if startChoice === 'custom'}
							<div class="relative">
								<input
									type="date"
									bind:this={startFieldEl}
									bind:value={customStartDate}
									min={todayIso}
									max={maxStartIso}
									aria-label="Plan start date"
									class="date-field tabular mt-1 w-full rounded-xl border border-hairline bg-paper px-4 py-3 pr-11 text-base sm:text-sm"
								/>
								<button
									type="button"
									onclick={() => openCalendar(startFieldEl)}
									aria-label="Pick the start date from a calendar"
									class="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg bg-paper text-steel hover:bg-sunken hover:text-ink"
								>
									<CalendarBlankIcon class="h-5 w-5" aria-hidden="true" />
								</button>
							</div>
							<p class="text-xs text-steel">Up to {fmtShortDate(maxStartIso)}. Past dates are not allowed.</p>
						{/if}
					</div>
				{:else if step.id === 'date'}
					<div class="relative">
						<input
							type="date"
							bind:this={raceDateEl}
							bind:value={targetDate}
							aria-label="Race date"
							class="date-field tabular w-full rounded-xl border border-hairline bg-paper px-4 py-3 pr-11 text-base sm:text-sm"
						/>
						<button
							type="button"
							onclick={() => openCalendar(raceDateEl)}
							aria-label="Pick the race date from a calendar"
							class="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg bg-paper text-steel hover:bg-sunken hover:text-ink"
						>
							<CalendarBlankIcon class="h-5 w-5" aria-hidden="true" />
						</button>
					</div>
				{:else if step.id === 'race'}
					<select
						bind:value={raceKey}
						aria-label="Race distance"
						class="tabular w-full rounded-xl border border-hairline-strong bg-paper px-3 py-3 text-sm"
					>
						{#each RACE_DISTANCES as d (d.key)}
							<option value={d.key}>{d.label}</option>
						{/each}
					</select>
					<div class="mt-3">
						<TimeInput seconds={raceSecs} onChange={(secs) => (raceSecs = secs)} />
					</div>
					{#if raceTimeLooksOff}
						<p class="mt-2 text-xs text-warn">
							That time is not possible for a {RACE_DISTANCES.find((d) => d.key === raceKey)?.label}. Check the pickers, or tick I don't know below.
						</p>
					{/if}
					<label class="mt-4 flex w-fit items-center gap-2 rounded-xl border border-hairline px-3 py-2.5 text-sm">
						<input type="checkbox" bind:checked={raceUnknown} class="h-4 w-4" />
						I don't know
					</label>
					{#if paces && goalPace}
						<div class="mt-3 rounded-xl border border-hairline p-4">
							<p class="text-xs uppercase tracking-widest text-steel">Your training paces</p>
							<ul class="mt-2 space-y-1 text-sm">
								<li class="flex justify-between"><span>Easy</span><span class="tabular">{fmtPaceBand(paces.easy)}</span></li>
								<li class="flex justify-between"><span>Threshold</span><span class="tabular">{fmtPace(paces.threshold)}</span></li>
								<li class="flex justify-between"><span>Interval</span><span class="tabular">{fmtPace(paces.interval)}</span></li>
								<li class="flex justify-between text-signal-ink"><span>Goal pace</span><span class="tabular">{fmtPace(goalPace)}</span></li>
							</ul>
							<p class="mt-2 text-xs text-steel">
								From your {RACE_DISTANCES.find((d) => d.key === raceKey)?.label} in {fmtRace(raceSecs)} (VDOT {Math.round(vdot!)}).
							</p>
						</div>
					{/if}
				{:else if step.id === 'experience'}
					<div class="grid gap-2">
						{#each EXPERIENCE as opt (opt.v)}
							<button
								type="button"
								aria-pressed={experience === opt.v}
								onclick={() => (experience = opt.v)}
								class="flex flex-col rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {experience === opt.v
									? 'border-signal-ink bg-signal-wash'
									: 'border-hairline hover:border-steel'}"
							>
								<span class="font-display font-medium">{opt.name}</span>
								<span class="mt-0.5 text-sm text-steel">{opt.note}</span>
							</button>
						{/each}
					</div>
				{:else if step.id === 'volume'}
					<div class="flex items-center gap-2">
						<input
							type="number"
							bind:value={weeklyKm}
							aria-label="Weekly distance"
							class="tabular w-24 min-w-0 shrink-0 rounded-xl border border-hairline bg-paper px-4 py-3 text-sm"
						/>
						<span class="min-w-0 text-sm text-steel">{distanceUnit()} per week</span>
					</div>
					<p class="mt-3 text-sm leading-relaxed text-steel">
						An estimate is fine; we adjust it after your first runs.
					</p>
				{:else if step.id === 'build'}
					<div class="grid gap-2">
						{#each BUILD_PREFS as opt (opt.v)}
							<button
								type="button"
								aria-pressed={buildPreference === opt.v}
								onclick={() => { buildPreference = opt.v; tunedBuild = true; }}
								class="flex flex-col rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {buildPreference === opt.v
									? 'border-signal-ink bg-signal-wash'
									: 'border-hairline hover:border-steel'}"
							>
								<span class="font-display font-medium">{opt.name}</span>
								<span class="mt-0.5 text-sm text-steel">{opt.note}</span>
							</button>
						{/each}
					</div>
					<p class="mt-3 rounded-lg bg-sunken p-3 text-sm leading-relaxed text-steel">{recBuild.reason}</p>
				{:else if step.id === 'days'}
					<div class="grid gap-4">
						<div class="rounded-xl border border-hairline bg-paper p-4">
							<p class="eyebrow">Your week</p>
							<p class="mt-1 text-xs text-steel">
								Tap a day to set its role. On a strength day, tap the focus to change what it trains.
							</p>
							<ul class="mt-3 grid gap-1.5">
								{#each displayDays as d (d)}
									{@const entry = weekTemplate[d] ?? { role: 'rest' as const, focus: undefined }}
									<li class="flex flex-wrap items-center gap-1.5">
										<span class="w-8 shrink-0 text-sm font-medium text-steel">{DAY_INITIALS[d]}</span>
										<button
											type="button"
											onclick={() => cycleRole(d)}
											aria-label="{DAY_NAMES[d]}: {roleLabel(entry.role)}. Tap to change."
											class="flex h-11 min-w-[7rem] flex-1 items-center rounded-lg border px-3 text-left text-sm transition-colors {roleClass(entry.role)}"
										>
											{roleLabel(entry.role)}
										</button>
										{#if entry.role === 'strength'}
											<button
												type="button"
												onclick={() => cycleFocus(d)}
												aria-label="{DAY_NAMES[d]} strength focus: {focusLabel(entry.focus)}. Tap to change."
												class="flex h-11 shrink-0 items-center rounded-lg border border-hairline px-3 text-sm text-steel transition-colors hover:border-steel"
											>
												{focusLabel(entry.focus)}
											</button>
										{/if}
									</li>
								{/each}
							</ul>
							<p class="mt-3 text-sm text-steel">{templateSummary()}</p>
						</div>

						{#if strengthDays > 0}
							<div class="rounded-xl border border-hairline bg-paper p-4">
								<p class="eyebrow">Strength focus</p>
								<div class="mt-2 grid grid-cols-2 gap-2">
									<button
										type="button"
										aria-pressed={strengthFocus === 'running'}
										onclick={() => {
											strengthFocus = 'running';
											tunedFocus = true;
										}}
										class="flex min-h-11 items-center justify-center rounded-lg border px-3 text-sm transition-colors {strengthFocus ===
										'running'
											? 'border-signal-ink bg-signal-wash'
											: 'border-hairline hover:border-steel'}"
									>
										Running-focused
									</button>
									<button
										type="button"
										aria-pressed={strengthFocus === 'full-body'}
										onclick={() => {
											strengthFocus = 'full-body';
											tunedFocus = true;
										}}
										class="flex min-h-11 items-center justify-center rounded-lg border px-3 text-sm transition-colors {strengthFocus ===
										'full-body'
											? 'border-signal-ink bg-signal-wash'
											: 'border-hairline hover:border-steel'}"
									>
										Full-body
									</button>
								</div>
								<p class="mt-2 text-sm leading-relaxed text-steel">
									{strengthFocus === 'running'
										? 'Legs, core and the muscles that carry your running.'
										: 'A rotating spread of body-part days, upper and lower.'}
								</p>
							</div>
						{/if}

						<div class="rounded-xl border border-hairline bg-paper p-4">
							<div class="flex items-start justify-between gap-2">
								<p class="eyebrow">Block out time</p>
								<InfoButton
									term="Block out time"
									definition="Optional. Block the hours you are usually free: unpicked days are dimmed, and a training day with no window counts as any time. Skip it entirely and any time on a training day is open."
									notes={[
										'Tap an empty slot to add a window, and tap a window’s body to remove it. Drag a window to move it, or drag an edge to change that end.',
										'With a keyboard, the arrow keys move a focused window, and Shift with the arrow keys on an edge changes that edge.',
									]}
								/>
							</div>
							<div class="mt-3">
								<ScheduleGrid
									blocks={schedule}
									onChange={(b) => (schedule = b)}
									activeDays={days}
									showHelp={false}
								/>
							</div>
						</div>
					</div>
				{:else if step.id === 'equipment'}
					<p class="eyebrow">Your setup</p>
					<p class="mt-1 text-xs text-steel">Pick the kind of strength work you want. This shapes each session.</p>
					<div class="mt-2 grid gap-2">
						{#each EQUIPMENT as opt (opt.v)}
							<button
								type="button"
								aria-pressed={equipment === opt.v}
								onclick={() => (equipment = opt.v)}
								class="flex flex-col rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {equipment === opt.v
									? 'border-signal-ink bg-signal-wash'
									: 'border-hairline hover:border-steel'}"
							>
								<span class="font-display font-medium">{opt.name}</span>
								<span class="mt-0.5 text-sm text-steel">{opt.note}</span>
							</button>
						{/each}
					</div>
					{#if equipment !== 'bodyweight'}
						<p class="mt-5 eyebrow">What you have</p>
						<p class="mt-1 text-xs text-steel">Now tick the kit that is really there when you train. Leave it blank to use everything the setup allows.</p>
						<div class="mt-2 flex flex-wrap gap-2">
							{#each EQUIPMENT_ITEMS as item (item.v)}
								<button
									type="button"
									aria-pressed={equipmentItems.includes(item.v)}
									onclick={() =>
										(equipmentItems = equipmentItems.includes(item.v)
											? equipmentItems.filter((x) => x !== item.v)
											: [...equipmentItems, item.v])}
									class="rounded-full border px-3 py-1.5 text-sm transition-colors {equipmentItems.includes(item.v)
										? 'border-signal-ink bg-signal-wash text-signal-ink'
										: 'border-hairline text-steel hover:border-steel'}"
								>
									{item.name}
								</button>
							{/each}
						</div>
					{/if}
					{#if equipment === 'machines' || equipment === 'both' || equipment === 'full-gym'}
						<p class="mt-5 eyebrow">Your gym</p>
						<p class="mt-1 text-xs text-steel">Optional. Pick your gym chain and we match your setup. Change it any time in Settings.</p>
						<div class="mt-2 flex flex-wrap gap-2">
							{#each GYM_PRESETS as gym (gym.id)}
								<button
									type="button"
									aria-pressed={gymPreset === gym.id}
									onclick={() => {
										if (gymPreset === gym.id) {
											gymPreset = undefined;
										} else {
											gymPreset = gym.id;
											equipment = gym.mode;
										}
									}}
									class="rounded-full border px-3 py-1.5 text-sm transition-colors {gymPreset === gym.id
										? 'border-signal-ink bg-signal-wash text-signal-ink'
										: 'border-hairline text-steel hover:border-steel'}"
								>
									{gym.name}
								</button>
							{/each}
						</div>
					{/if}
				{:else if step.id === 'strength'}
					<p class="eyebrow">Strength days</p>
					<p class="mt-2 rounded-lg bg-sunken p-3 text-sm leading-relaxed text-steel">
						Your strength days come from your week: you marked {strengthDays} {strengthDays === 1 ? 'day' : 'days'}. Tap a day on the week step to add or remove one, and the plan fills each with a session.
					</p>
					<p class="mt-5 eyebrow">Time you can train in a day</p>
					<div class="mt-2 flex gap-2">
						{#each [30, 45, 60] as n (n)}
							<button type="button" aria-pressed={sessionMinutes === n} onclick={() => { sessionMinutes = n; tunedMinutes = true; }} class="tabular flex h-12 flex-1 items-center justify-center rounded-lg text-sm transition-colors {sessionMinutes === n ? 'bg-ink font-bold text-paper' : 'border border-hairline text-steel hover:border-steel'}">{n} min</button>
						{/each}
					</div>
					<p class="mt-3 rounded-lg bg-sunken p-3 text-sm leading-relaxed text-steel">{recMinutes.reason}</p>
				{:else if step.id === 'favoriteMachines'}
					<FavoritePicker section="machines" embed bind:favoriteMachines bind:favoriteWorkouts />
				{:else if step.id === 'favoriteWorkouts'}
					<FavoritePicker section="workouts" embed bind:favoriteMachines bind:favoriteWorkouts />
				{:else if step.id === 'flexibility'}
					<div class="grid gap-4">
						<div class="rounded-xl border border-hairline bg-paper p-4">
							<p class="eyebrow">Flexibility today</p>
							<div class="mt-2 flex gap-2">
								{#each [1, 2, 3, 4, 5] as n (n)}
									<button type="button" aria-pressed={flexCurrent === n} onclick={() => (flexCurrent = n)} class="tabular flex h-12 flex-1 items-center justify-center rounded-lg text-sm transition-colors {flexCurrent === n ? 'bg-ink font-bold text-paper' : 'border border-hairline text-steel hover:border-steel'}">{n}</button>
								{/each}
							</div>
							<p class="mt-1 text-xs text-steel">1 is tight, 5 is very flexible.</p>
							<p class="mt-4 eyebrow">Goal flexibility</p>
							<div class="mt-2 flex gap-2">
								{#each [1, 2, 3, 4, 5] as n (n)}
									<button type="button" aria-pressed={flexGoal === n} onclick={() => (flexGoal = n)} class="tabular flex h-12 flex-1 items-center justify-center rounded-lg text-sm transition-colors {flexGoal === n ? 'bg-ink font-bold text-paper' : 'border border-hairline text-steel hover:border-steel'}">{n}</button>
								{/each}
							</div>
							<p class="mt-3 rounded-lg bg-sunken p-3 text-sm leading-relaxed text-steel">{flexCadence}</p>
						</div>

						<div>
							<div class="flex items-start justify-between gap-2">
								<p class="eyebrow">Areas to cover</p>
								<InfoButton
									term="Areas to cover"
									definition="Pick the areas you want mobility to reach, all that apply. The focus rotates across your picks, session to session, and a session covers more of them on weeks with fewer mobility sessions. Leave them off and we choose from your niggles, terrain and sports."
								/>
							</div>
							<div class="mt-2 flex flex-wrap gap-2">
								{#each STRETCH_PART_OPTIONS as opt (opt.value)}
									<button
										type="button"
										aria-pressed={stretchParts.includes(opt.value)}
										onclick={() => toggleStretchPart(opt.value)}
										class="rounded-xl border px-4 py-3 text-sm transition-colors {stretchParts.includes(
											opt.value,
										)
											? 'border-signal-ink bg-signal-wash font-medium'
											: 'border-hairline text-steel hover:border-steel'}"
									>
										{opt.label}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{:else if step.id === 'crossTraining'}
					<div class="flex flex-wrap gap-2">
						{#each CROSS_PRIMARY as opt (opt.v)}
							<button type="button" aria-pressed={crossTraining.includes(opt.v)} onclick={() => toggleCross(opt.v)} class="rounded-xl border px-4 py-3 text-sm transition-colors {crossTraining.includes(opt.v) ? 'border-signal-ink bg-signal-wash font-medium' : 'border-hairline text-steel hover:border-steel'}">{opt.name}</button>
						{/each}
						{#if showMoreCross}
							{#each CROSS_MORE as opt (opt.v)}
								<button type="button" aria-pressed={crossTraining.includes(opt.v)} onclick={() => toggleCross(opt.v)} class="rounded-xl border px-4 py-3 text-sm transition-colors {crossTraining.includes(opt.v) ? 'border-signal-ink bg-signal-wash font-medium' : 'border-hairline text-steel hover:border-steel'}">{opt.name}</button>
							{/each}
						{:else}
							<button type="button" onclick={() => (showMoreCross = true)} class="rounded-xl border border-dashed border-hairline-strong px-4 py-3 text-sm text-signal-ink hover:border-signal">Show more</button>
						{/if}
					</div>
					<label class="mt-4 block">
						<span class="text-sm">Anything else you do?</span>
						<input
							type="text"
							bind:value={customActivity}
							maxlength="120"
							placeholder="e.g. rock climbing, paddle boarding"
							class="mt-1 w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-sm"
						/>
						<span class="mt-1 block text-xs text-steel">Your coach uses this to shape the plan. Whatever you add stays gentle, so it never crowds the running.</span>
					</label>
					{#if crossTraining.length || customActivity.trim()}
						<div class="mt-5 grid gap-4">
							<p class="eyebrow">Which days?</p>
							{#each [...crossTraining, ...(customActivity.trim() ? ['custom'] : [])] as key (key)}
								<div>
									<p class="text-sm font-medium">{crossLabel(key)}</p>
									<div class="mt-1 flex flex-wrap justify-between gap-0.5">
										{#each DAY_INITIALS as initial, d (d)}
											<button
												type="button"
												aria-pressed={(crossSchedule[key] ?? []).includes(d)}
												onclick={() => toggleCrossDay(key, d)}
												class="tabular flex h-11 min-w-11 flex-1 items-center justify-center rounded-lg text-sm transition-colors {(crossSchedule[key] ?? []).includes(
													d,
												)
													? 'bg-ink font-bold text-paper'
													: 'border border-hairline text-steel hover:border-steel'}"
											>
												{initial}
											</button>
										{/each}
									</div>
								</div>
							{/each}
							<p class="text-xs text-steel">
								We keep running off those days and put the sport there instead. Leave a row blank if it varies.
							</p>
						</div>
					{/if}
				{:else if step.id === 'terrain'}
					<div class="grid gap-2">
						{#each TERRAIN as opt (opt.v)}
							<button type="button" aria-pressed={terrain === opt.v} onclick={() => (terrain = opt.v)} class="flex flex-col rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-ink {terrain === opt.v ? 'border-signal-ink bg-signal-wash' : 'border-hairline hover:border-steel'}">
								<span class="font-display font-medium">{opt.name}</span>
								<span class="mt-0.5 text-sm text-steel">{opt.note}</span>
							</button>
						{/each}
					</div>
				{:else if step.id === 'niggles'}
					<textarea
						bind:value={niggles}
						rows="3"
						maxlength="400"
						placeholder="For example: a cranky Achilles, a knee that aches on downhills…"
						aria-label="Soreness or injury"
						class="w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-sm leading-relaxed"
					></textarea>
				{:else if step.id === 'notes'}
					<textarea
						bind:value={notes}
						rows="5"
						maxlength="600"
						placeholder="Anything that should shape the plan…"
						aria-label="Notes for your coach"
						class="w-full rounded-xl border border-hairline bg-paper px-4 py-3 text-sm leading-relaxed"
					></textarea>
				{/if}
			</ScrollArea>
		</div>
	{/key}

	{#if error}
		<p class="shrink-0 pt-3 text-sm text-signal-ink">{error}</p>
	{/if}

	<!-- Action bar, fixed to the viewport. It cannot simply be sticky: the shell
	     is an h-dvh flex chain whose every link carries min-h-0, so the section is
	     clamped to the viewport height, and sticky may only pin while its
	     container reaches below the viewport, which never happens. It therefore
	     looked pinned on the steps where nothing scrolled and rode up on any step
	     where the document scrolled. Fixed pins it to the screen instead. The two
	     wrappers mirror main and the step section, so the buttons line up with the
	     question above, and its own bottom padding keeps the safe-area inset under
	     the buttons. -->
	<div
		bind:this={actionBar}
		class="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-paper/95 backdrop-blur"
	>
		<div class="mx-auto w-full max-w-5xl px-4">
			<div class="mx-auto max-w-xl">
				<div
					class="flex items-center gap-3 pt-4"
					style="padding-bottom: calc(1rem + env(safe-area-inset-bottom))"
				>
			{#if stepIndex > 0}
				<button
					type="button"
					onclick={back}
					class="rounded-md border border-hairline-strong px-5 py-3 text-sm text-steel hover:border-signal hover:text-signal-ink"
				>
					Back
				</button>
			{/if}
			{#if isLast}
				<button
					type="button"
					onclick={submit}
					disabled={submitting || !stepValid}
					class="flex-1 rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
				>
					{submitting ? 'Generating…' : `Build my ${selected?.name ?? ''} plan`}
				</button>
			{:else}
				<button
					type="button"
					onclick={next}
					disabled={!stepValid}
					class="flex-1 rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
				>
					Continue
				</button>
			{/if}
				</div>
			</div>
		</div>
	</div>
	<!-- The bar left the flow, so it leaves its height behind: the spacer keeps
	     its place at the end of the column, so the answers above still get the
	     room the bar occupies and nothing is hidden under a fixed element. The
	     height is measured off the bar itself, so it tracks a wrapped button
	     label (the last step's build button) and the device's safe-area inset
	     instead of guessing at either. -->
	<div class="shrink-0" style="height: {actionBarHeight}px" aria-hidden="true"></div>
	</section>
{/if}

{#if generating}
	<div
		class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-paper/95 px-6 text-center backdrop-blur"
		role="dialog"
		aria-modal="true"
		aria-labelledby={buildTitleId}
		use:modal={() => {}}
	>
		<div data-modal-panel tabindex="-1" class="flex flex-col items-center gap-4 outline-none">
			<span class="breathe h-3 w-3 rounded-full bg-signal-ink" aria-hidden="true"></span>
			<div role="status" aria-live="polite">
				<p id={buildTitleId} class="font-display text-lg font-medium">{STAGES[stage]}…</p>
				<p class="mt-1 text-sm text-steel">This usually takes a few seconds.</p>
			</div>
		</div>
	</div>
{/if}

<style>
	/*
	 * A native date input carries its own intrinsic width, sized for the longest
	 * date plus the picker icon, and Safari renders it internally as inline-flex.
	 * On iOS 17 and earlier width: 100% is ignored on it, so it spills past the
	 * padded container however small the max-width is; min-width alone cannot fix
	 * it because the intrinsic width is the control's own minimum. Clearing the
	 * appearance makes it size like a normal field. The native picker still opens
	 * on tap, since only the CSS rendering changes.
	 */
	.date-field {
		display: block;
		width: 100%;
		min-width: 0;
		max-width: 100%;
		box-sizing: border-box;
		-webkit-appearance: none;
		appearance: none;
	}
	/* One calendar affordance: the button beside the field carries the icon and
	   opens the picker, so the native indicator is hidden where the browser lets
	   us, and the button's own background keeps anything left underneath covered. */
	.date-field::-webkit-calendar-picker-indicator {
		display: none;
	}
	/* The completion moment: the mark draws in, then the copy and the button rise
	   in turn, and the whole screen plays an exit before the app opens. The
	   resting state is the finished drawing, so with reduced motion everything is
	   complete at rest. */
	.sg-done-mark {
		width: 5rem;
		height: 5rem;
		animation: sg-done-pop 0.55s var(--ease-out) both;
	}
	.sg-done-ring {
		stroke-dasharray: 132;
		animation: sg-ring-draw 0.75s var(--ease-out) both;
	}
	.sg-done-check {
		stroke-dasharray: 30;
		animation: sg-check-draw 0.45s var(--ease-out) 0.42s both;
	}
	.sg-done-item {
		animation: sg-done-rise 0.5s var(--ease-out) both;
		animation-delay: calc(0.5s + var(--i, 0) * 0.12s);
	}
	.sg-done-screen.sg-leaving {
		animation: sg-done-leave 0.34s ease-in both;
	}
	@keyframes sg-done-pop {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.9);
		}
		60% {
			transform: translateY(0) scale(1.04);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes sg-ring-draw {
		from {
			stroke-dashoffset: 132;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes sg-check-draw {
		from {
			stroke-dashoffset: 30;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes sg-done-rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes sg-done-leave {
		to {
			opacity: 0;
			transform: translateY(-10px) scale(0.97);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sg-done-mark,
		.sg-done-ring,
		.sg-done-check,
		.sg-done-item,
		.sg-done-screen.sg-leaving {
			animation: none;
		}
	}
</style>
