import { z } from 'zod';

/**
 * The bounded shape of a stored session prescription. The engine produces this
 * shape, and the preview rebuild lets the runner send an edited week one back, so
 * validating here keeps an unbounded or malformed payload from being stored
 * verbatim. Unknown keys are dropped and every string and array is bounded.
 */
const pacePair = z.tuple([z.number().min(0).max(100000), z.number().min(0).max(100000)]);
const rpePair = z.tuple([z.number().min(0).max(10), z.number().min(0).max(10)]);
const repPair = z.tuple([z.number().int().min(0).max(1000), z.number().int().min(0).max(1000)]);

const strengthSetSchema = z.object({
	exerciseId: z.string().max(60).optional(),
	machine: z.string().max(60).optional(),
	sets: z
		.array(
			z.object({
				reps: z.number().int().min(0).max(1000),
				weightKg: z.number().min(0).max(1000),
				rpe: z.number().min(0).max(10).optional(),
			}),
		)
		.max(100),
});

const workoutStepSchema = z.object({
	kind: z.enum(['warmup', 'work', 'recovery', 'rest', 'cooldown']),
	label: z.string().max(200),
	distanceM: z.number().min(0).max(100000).optional(),
	durationSec: z.number().min(0).max(100000).optional(),
	restSec: z.number().min(0).max(100000).optional(),
	targetPaceSecPerKm: pacePair.optional(),
	targetZone: z.string().max(40).optional(),
	targetRpe: rpePair.optional(),
	note: z.string().max(500).optional(),
	machine: z.string().max(60).optional(),
	sets: z.number().int().min(0).max(100).optional(),
	reps: z.number().int().min(0).max(1000).optional(),
});

const stepBlockSchema = z.object({
	repeat: z.number().int().min(0).max(200),
	label: z.string().max(200).optional(),
	steps: z.array(workoutStepSchema).max(200),
});

const workoutSchema = z.object({
	blocks: z.array(stepBlockSchema).max(100),
	totalDistanceKm: z.number().min(0).max(1000).optional(),
	estimatedDurationMin: z.number().min(0).max(10000).optional(),
});

/** The composed session reason, in parts, as the engine builds it in plan/why.ts. */
const sessionWhySchema = z.object({
	role: z.string().max(600).optional(),
	dayReason: z.string().max(600).optional(),
	planContext: z.string().max(600).optional(),
});

/**
 * The structure of a run session, so its name can be read from the prescription
 * (research/wave-15, section 7.2). Kept so a reviewed week one round-trips its
 * structure instead of dropping it.
 */
const runVarietySchema = z.object({
	family: z.enum([
		'easy',
		'recovery',
		'long',
		'strides',
		'hills',
		'fartlek',
		'tempo',
		'cruise',
		'interval',
		'reps',
		'race-pace',
		'time-trial',
	]),
	character: z.enum(['unstructured', 'progressive', 'race-pace']).optional(),
	phase: z.string().max(40).optional(),
	terrain: z.enum(['flat', 'hilly', 'mixed']).optional(),
	reps: z.number().int().min(0).max(1000).optional(),
	repM: z.number().min(0).max(100000).optional(),
	repSec: z.number().min(0).max(100000).optional(),
	strides: z.boolean().optional(),
});

export const prescriptionSchema = z.object({
	summary: z.string().max(600).optional(),
	intensity: z.enum(['easy', 'steady', 'hard']).optional(),
	targetPaceSecPerKm: pacePair.optional(),
	targetZone: z.string().max(40).optional(),
	targetRpe: rpePair.optional(),
	targetDistanceKm: z.number().min(0).max(1000).optional(),
	blocks: z.array(strengthSetSchema).max(100).optional(),
	/** The strength phase's rep band, [low, high], read by the 2-for-2 load bump. */
	repBand: repPair.optional(),
	/** The strength day's lean as body parts, or "full body". Shown as a pill. */
	focus: z.string().max(120).optional(),
	notes: z.string().max(2000).optional(),
	why: z.string().max(2000).optional(),
	whyStructured: sessionWhySchema.optional(),
	// Superseded: kept so a stored prescription that carries it still validates.
	// The retired reason pass wrote it, and nothing reads it now.
	whyText: sessionWhySchema.optional(),
	workout: workoutSchema.optional(),
	variety: runVarietySchema.optional(),
	libraryId: z.string().max(60).optional(),
	added: z.boolean().optional(),
	custom: z.boolean().optional(),
});
