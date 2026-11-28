/**
 * The plain-language description behind every stat on Progress > Health, kept
 * pure so the wording can be read and tested on its own. Each entry names the
 * stat, explains what it means in one or two sentences, and records the
 * authoritative reference the wording rests on. The `source` field is for the
 * reader of the code and the pull request, never shown to the runner.
 *
 * A metric with a goal says so in its definition, because the ring around the
 * value is only meaningful once the goal is explained. The goal's own number is
 * the runner's setting (see metricGoal), so it is not repeated in the copy.
 *
 * Sources: WHO physical activity and sleep guidance; ACSM and the American
 * Heart Association for resting heart rate and VO2 max; Firstbeat for heart rate
 * variability; Apple Health and Google Fit documentation for the device metrics.
 */

export interface MetricInfo {
	/** The short name shown as the popover title. */
	term: string;
	/** One or two plain sentences on what the metric means, and its goal if it has one. */
	definition: string;
	/** The reference the wording rests on; not shown to the runner. */
	source: string;
}

const WHO_ACTIVITY = 'WHO 2020 physical activity guidelines';
const APPLE_HEALTH = 'Apple Health documentation';
const GOOGLE_FIT = 'Google Fit documentation';

export const METRIC_INFO: Record<string, MetricInfo> = {
	resting_hr: {
		term: 'Resting HR',
		definition:
			'Resting heart rate is how often your heart beats a minute while you are still and have not been active. A lower number usually means a fitter heart, and your own trend matters more than any single day.',
		source: 'American Heart Association, resting heart rate',
	},
	hrv_ms: {
		term: 'HRV',
		definition:
			'Heart rate variability is the small change in the time between heartbeats, measured in milliseconds. A higher number usually means your body has recovered, while a drop against your own normal points to strain.',
		source: 'Firstbeat, heart rate variability',
	},
	hr_avg: {
		term: 'Daily heart rate',
		definition:
			'Your heart rate across the day, from the lowest reading to the highest, with the average in between. The band is the day minimum to maximum and the line is the daily average.',
		source: 'American Heart Association, heart rate',
	},
	spo2_avg: {
		term: 'Blood oxygen',
		definition:
			'Blood oxygen is the share of oxygen your red blood cells are carrying, as a percentage. Healthy readings at rest sit around 95 to 100 percent, and a watch reading is a rough estimate rather than a medical measurement.',
		source: `${APPLE_HEALTH}, blood oxygen`,
	},
	respiratory_rate: {
		term: 'Respiratory rate',
		definition:
			'How many breaths you take a minute, usually counted while you sleep. Most adults at rest take about 12 to 20 breaths a minute.',
		source: `${APPLE_HEALTH}, respiratory rate`,
	},
	vo2_max: {
		term: 'VO2 max',
		definition:
			'The most oxygen your body can use in a minute of hard effort, in millilitres per kilogram of body weight per minute. It is a measure of aerobic fitness, and watches estimate it from your heart rate and pace.',
		source: 'ACSM, cardiorespiratory fitness; Apple Health',
	},

	sleep_min: {
		term: 'Sleep',
		definition:
			'The total time the device recorded you asleep each night. Most adults need seven or more hours, and a steady total matters more than one short night.',
		source: 'WHO sleep guidance; American Academy of Sleep Medicine',
	},
	sleep_deep_min: {
		term: 'Deep sleep',
		definition:
			'The slow-wave stage where the body repairs muscle and releases growth hormone. It usually takes its largest share early in the night.',
		source: 'American Academy of Sleep Medicine, sleep stages',
	},
	sleep_rem_min: {
		term: 'REM sleep',
		definition:
			'The dreaming stage, when the brain is active and the body is still. It tends to build toward the morning.',
		source: 'American Academy of Sleep Medicine, sleep stages',
	},
	sleep_light_min: {
		term: 'Light sleep',
		definition: 'The lighter stage that fills much of the night between deep and REM sleep.',
		source: 'American Academy of Sleep Medicine, sleep stages',
	},
	sleep_awake_min: {
		term: 'Awake time',
		definition: 'The minutes the device scored you awake between falling asleep and getting up.',
		source: `${APPLE_HEALTH}, sleep`,
	},
	sleep_temp_c: {
		term: 'Nightly skin temperature',
		definition:
			'Your wrist temperature while you sleep. The useful signal is a change against your own usual level, not the number on its own.',
		source: `${APPLE_HEALTH}, wrist temperature`,
	},

	steps: {
		term: 'Steps',
		definition:
			'Steps counts the footfalls your device detected across the day. Your goal is the daily number you set in Settings, drawn as a ring around the value.',
		source: `${WHO_ACTIVITY}; ${GOOGLE_FIT}`,
	},
	active_energy_kcal: {
		term: 'Active energy',
		definition:
			'The calories your body burned through movement, above what it burns at rest. Your goal is the daily number you set in Settings, drawn as a ring around the value.',
		source: `${APPLE_HEALTH}, active energy`,
	},
	active_zone_min: {
		term: 'Active zone minutes',
		definition:
			'The minutes your heart worked in a moderate or vigorous zone, with vigorous minutes counting double. Your goal is the daily number you set in Settings, drawn as a ring around the value.',
		source: `${WHO_ACTIVITY}; Fitbit active zone minutes`,
	},
	active_min: {
		term: 'Active minutes',
		definition:
			'The minutes the device scored as movement at or above a moderate pace. The WHO suggests at least 150 such minutes a week.',
		source: WHO_ACTIVITY,
	},
	floors: {
		term: 'Floors',
		definition:
			'The flights of stairs you climbed across the day, with one floor about three metres of ascent.',
		source: `${GOOGLE_FIT}, floors`,
	},
	total_calories_kcal: {
		term: 'Total calories',
		definition:
			'Everything your body burned across the day, your resting burn plus the energy you spent moving.',
		source: `${APPLE_HEALTH}, total energy`,
	},
	sedentary_min: {
		term: 'Sedentary minutes',
		definition:
			'The waking minutes you spent sitting or still. Long unbroken stretches are worth breaking up with a short walk.',
		source: WHO_ACTIVITY,
	},
	altitude_gain_m: {
		term: 'Altitude gain',
		definition: 'The total height you climbed over the day, adding up every rise, in metres.',
		source: `${GOOGLE_FIT}, elevation`,
	},
	distance_m: {
		term: 'Distance',
		definition:
			'How far the device recorded you moved each day, on foot and through the other activity it tracks, shown in your units.',
		source: `${GOOGLE_FIT}, distance`,
	},

	weight_kg: {
		term: 'Weight',
		definition: 'A body weight reading you or your scale logged.',
		source: 'A logged body measurement',
	},
	body_fat_pct: {
		term: 'Body fat',
		definition: 'The share of your body weight held as fat, as a percentage.',
		source: 'A logged body measurement',
	},
	height_mm: {
		term: 'Height',
		definition: 'A height reading you logged.',
		source: 'A logged body measurement',
	},
	core_temp_c: {
		term: 'Core temperature',
		definition: 'A body temperature reading you logged.',
		source: 'A logged body measurement',
	},
	blood_glucose_mgdl: {
		term: 'Blood glucose',
		definition: 'A blood glucose reading you logged, in milligrams per decilitre.',
		source: 'A logged body measurement',
	},
};

/** The info entry for a metric key, or null when the key is not described. */
export function metricInfo(key: string): MetricInfo | null {
	return METRIC_INFO[key] ?? null;
}
