/**
 * Exercise images: one still per exercise, keyed by our catalog slug and served
 * straight from apps/web/static/exercises/<muscle-group>/<slug>.webp.
 *
 * Sources and licences: the bulk of the manifest was harvested from Calistree
 * datasheets (research/wave-8). Calistree's library is free to browse and use in
 * your own training, but it publishes no redistribution licence, so those stills
 * are flagged for a licensing review and should not be treated as clear to
 * relicense. Later additions that needed new media come from yuhonas/
 * free-exercise-db (Unlicense, public domain), named in the comment beside each
 * entry. No em dashes.
 */

export interface ExerciseImage {
	/** Public path the app serves, e.g. /exercises/legs/deep-squat.webp. */
	path: string;
	/** Muscle group the file sits under. */
	group: string;
}

/** Every exercise slug with an image, mapped to its file and group. */
export const EXERCISE_IMAGES: Record<string, ExerciseImage> = {
	'ab-crunch-machine': { path: '/exercises/core/ab-crunch-machine.webp', group: 'core' },
	'active-hang': { path: '/exercises/back/active-hang.webp', group: 'back' },
	'ankle-circles-and-alphabet': { path: '/exercises/legs/ankle-circles-and-alphabet.webp', group: 'legs' },
	'arch-body-hold': { path: '/exercises/back/arch-body-hold.webp', group: 'back' },
	'arch-body-opposite-limbs': { path: '/exercises/back/arch-body-opposite-limbs.webp', group: 'back' },
	'archer-push-up': { path: '/exercises/chest/archer-push-up.webp', group: 'chest' },
	'arm-circles': { path: '/exercises/other/arm-circles.webp', group: 'other' },
	'arnold-press': { path: '/exercises/shoulders/arnold-press.webp', group: 'shoulders' },
	'assisted-nordic-curl': { path: '/exercises/legs/assisted-nordic-curl.webp', group: 'legs' },
	// free-exercise-db "Band Assisted Pull-Up" (Unlicense).
	'assisted-pull-up-dip': { path: '/exercises/back/assisted-pull-up-dip.webp', group: 'back' },
	'assisted-reverse-nordic': { path: '/exercises/legs/assisted-reverse-nordic.webp', group: 'legs' },
	'back-extension': { path: '/exercises/back/back-extension.webp', group: 'back' },
	'back-extension-reverse-hyper': { path: '/exercises/back/back-extension-reverse-hyper.webp', group: 'back' },
	'band-assisted-pull-up': { path: '/exercises/back/band-assisted-pull-up.webp', group: 'back' },
	'band-pull-apart': { path: '/exercises/shoulders/band-pull-apart.webp', group: 'shoulders' },
	'banded-bent-over-row': { path: '/exercises/back/banded-bent-over-row.webp', group: 'back' },
	'banded-chest-press': { path: '/exercises/chest/banded-chest-press.webp', group: 'chest' },
	'banded-hamstring-curl-standing': { path: '/exercises/legs/banded-hamstring-curl-standing.webp', group: 'legs' },
	'banded-hip-adduction': { path: '/exercises/legs/banded-hip-adduction.webp', group: 'legs' },
	'banded-knee-drive': { path: '/exercises/legs/banded-knee-drive.webp', group: 'legs' },
	// free-exercise-db "Seated Band Hamstring Curl" (Unlicense).
	'banded-leg-curl': { path: '/exercises/legs/banded-leg-curl.webp', group: 'legs' },
	'banded-rear-delt-fly': { path: '/exercises/shoulders/banded-rear-delt-fly.webp', group: 'shoulders' },
	'banded-side-leg-raise': { path: '/exercises/glutes/banded-side-leg-raise.webp', group: 'glutes' },
	'banded-single-lat-pulldown': { path: '/exercises/back/banded-single-lat-pulldown.webp', group: 'back' },
	'barbell-back-squat': { path: '/exercises/glutes/barbell-back-squat.webp', group: 'glutes' },
	'barbell-bent-over-row': { path: '/exercises/back/barbell-bent-over-row.webp', group: 'back' },
	'barbell-front-squat': { path: '/exercises/glutes/barbell-front-squat.webp', group: 'glutes' },
	'barbell-hip-thrust': { path: '/exercises/back/barbell-hip-thrust.webp', group: 'back' },
	'bent-arm-hang': { path: '/exercises/back/bent-arm-hang.webp', group: 'back' },
	'bent-knee-soleus-raise': { path: '/exercises/glutes/bent-knee-soleus-raise.webp', group: 'glutes' },
	'bicep-curl': { path: '/exercises/arms/bicep-curl.webp', group: 'arms' },
	'bird-dog': { path: '/exercises/back/bird-dog.webp', group: 'back' },
	'boat-pose': { path: '/exercises/core/boat-pose.webp', group: 'core' },
	'bulgarian-split-squat': { path: '/exercises/glutes/bulgarian-split-squat.webp', group: 'glutes' },
	'butt-kicks': { path: '/exercises/legs/butt-kicks.webp', group: 'legs' },
	// free-exercise-db "Cable Crossover" (Unlicense).
	'cable-crossover-station': { path: '/exercises/chest/cable-crossover-station.webp', group: 'chest' },
	'cable-knee-drive': { path: '/exercises/legs/cable-knee-drive.webp', group: 'legs' },
	'cable-straight-leg-raise': { path: '/exercises/legs/cable-straight-leg-raise.webp', group: 'legs' },
	'cable-woodchop-pallof-press': { path: '/exercises/chest/cable-woodchop-pallof-press.webp', group: 'chest' },
	'calf-raise': { path: '/exercises/legs/calf-raise.webp', group: 'legs' },
	'cat-cow': { path: '/exercises/other/cat-cow.webp', group: 'other' },
	'chair-l-sit': { path: '/exercises/core/chair-l-sit.webp', group: 'core' },
	'chest-press-pec-deck-cable-fly': { path: '/exercises/chest/chest-press-pec-deck-cable-fly.webp', group: 'chest' },
	'clamshells-banded': { path: '/exercises/glutes/clamshells-banded.webp', group: 'glutes' },
	'clap-push-up': { path: '/exercises/chest/clap-push-up.webp', group: 'chest' },
	'copenhagen-adductor-plank': { path: '/exercises/back/copenhagen-adductor-plank.webp', group: 'back' },
	'dead-bug': { path: '/exercises/legs/dead-bug.webp', group: 'legs' },
	'deadlift': { path: '/exercises/legs/deadlift.webp', group: 'legs' },
	'decline-pike-push-up': { path: '/exercises/shoulders/decline-pike-push-up.webp', group: 'shoulders' },
	'decline-push-up': { path: '/exercises/chest/decline-push-up.webp', group: 'chest' },
	'donkey-calf-raise': { path: '/exercises/legs/donkey-calf-raise.webp', group: 'legs' },
	'doorway-chest-stretch': { path: '/exercises/other/doorway-chest-stretch.webp', group: 'other' },
	'double-cable-rear-delt-fly': { path: '/exercises/shoulders/double-cable-rear-delt-fly.webp', group: 'shoulders' },
	'double-dumbbell-biceps-curl': { path: '/exercises/arms/double-dumbbell-biceps-curl.webp', group: 'arms' },
	'double-dumbbell-hammer-curl': { path: '/exercises/arms/double-dumbbell-hammer-curl.webp', group: 'arms' },
	'double-leg-calf-raise': { path: '/exercises/legs/double-leg-calf-raise.webp', group: 'legs' },
	'downward-dog': { path: '/exercises/other/downward-dog.webp', group: 'other' },
	'dumbbell-bench-press': { path: '/exercises/chest/dumbbell-bench-press.webp', group: 'chest' },
	'dumbbell-calf-raise': { path: '/exercises/legs/dumbbell-calf-raise.webp', group: 'legs' },
	'dumbbell-deadlift': { path: '/exercises/legs/dumbbell-deadlift.webp', group: 'legs' },
	'dumbbell-farmer-carry': { path: '/exercises/back/dumbbell-farmer-carry.webp', group: 'back' },
	'dumbbell-fly': { path: '/exercises/chest/dumbbell-fly.webp', group: 'chest' },
	'dumbbell-goblet-squat': { path: '/exercises/back/dumbbell-goblet-squat.webp', group: 'back' },
	'dumbbell-lateral-raise': { path: '/exercises/shoulders/dumbbell-lateral-raise.webp', group: 'shoulders' },
	'dumbbell-overhead-press': { path: '/exercises/back/dumbbell-overhead-press.webp', group: 'back' },
	'dumbbell-reverse-lunge': { path: '/exercises/glutes/dumbbell-reverse-lunge.webp', group: 'glutes' },
	'dumbbell-row': { path: '/exercises/back/dumbbell-row.webp', group: 'back' },
	// free-exercise-db "Dumbbell Step Ups" (Unlicense).
	'dumbbell-step-up': { path: '/exercises/glutes/dumbbell-step-up.webp', group: 'glutes' },
	'elbows-supine-plank': { path: '/exercises/core/elbows-supine-plank.webp', group: 'core' },
	'elevated-glute-bridge': { path: '/exercises/glutes/elevated-glute-bridge.webp', group: 'glutes' },
	'face-pull': { path: '/exercises/back/face-pull.webp', group: 'back' },
	'farmer-trap-bar-carry': { path: '/exercises/back/farmer-trap-bar-carry.webp', group: 'back' },
	'foam-roll-glutes': { path: '/exercises/other/foam-roll-glutes.webp', group: 'other' },
	'foam-roll-hamstrings': { path: '/exercises/other/foam-roll-hamstrings.webp', group: 'other' },
	'foam-roll-quads': { path: '/exercises/other/foam-roll-quads.webp', group: 'other' },
	'frog-jump': { path: '/exercises/legs/frog-jump.webp', group: 'legs' },
	'glute-bridge': { path: '/exercises/back/glute-bridge.webp', group: 'back' },
	'glute-kickback-machine': { path: '/exercises/glutes/glute-kickback-machine.webp', group: 'glutes' },
	'goblet-squat': { path: '/exercises/back/goblet-squat.webp', group: 'back' },
	'half-pistol-squat': { path: '/exercises/legs/half-pistol-squat.webp', group: 'legs' },
	'half-pull-up': { path: '/exercises/back/half-pull-up.webp', group: 'back' },
	'hamstring-stretch': { path: '/exercises/other/hamstring-stretch.webp', group: 'other' },
	'hanging-knees-to-chest': { path: '/exercises/core/hanging-knees-to-chest.webp', group: 'core' },
	'hanging-knees-to-elbows': { path: '/exercises/core/hanging-knees-to-elbows.webp', group: 'core' },
	'hanging-leg-raises': { path: '/exercises/core/hanging-leg-raises.webp', group: 'core' },
	'hanging-shoulder-retraction-and-protraction': { path: '/exercises/back/hanging-shoulder-retraction-and-protraction.webp', group: 'back' },
	'heel-walk': { path: '/exercises/legs/heel-walk.webp', group: 'legs' },
	'high-knees': { path: '/exercises/legs/high-knees.webp', group: 'legs' },
	'hip-abduction-machine': { path: '/exercises/glutes/hip-abduction-machine.webp', group: 'glutes' },
	'hip-adduction-machine': { path: '/exercises/legs/hip-adduction-machine.webp', group: 'legs' },
	'hip-airplane': { path: '/exercises/glutes/hip-airplane.webp', group: 'glutes' },
	'hip-circles': { path: '/exercises/glutes/hip-circles.webp', group: 'glutes' },
	'hip-flexor-stretch': { path: '/exercises/other/hip-flexor-stretch.webp', group: 'other' },
	'hip-hike': { path: '/exercises/glutes/hip-hike.webp', group: 'glutes' },
	'hip-thrust-glute-drive-machine': { path: '/exercises/back/hip-thrust-glute-drive-machine.webp', group: 'back' },
	'hollow-body-hold': { path: '/exercises/core/hollow-body-hold.webp', group: 'core' },
	'hollow-body-rock': { path: '/exercises/core/hollow-body-rock.webp', group: 'core' },
	'incline-dumbbell-bench-press': { path: '/exercises/chest/incline-dumbbell-bench-press.webp', group: 'chest' },
	'incline-pike-push-up': { path: '/exercises/shoulders/incline-pike-push-up.webp', group: 'shoulders' },
	'incline-push-up': { path: '/exercises/chest/incline-push-up.webp', group: 'chest' },
	// free-exercise-db "Split Squats" (Unlicense).
	'isometric-split-squat-hold': { path: '/exercises/glutes/isometric-split-squat-hold.webp', group: 'glutes' },
	'jackknife-pull-up': { path: '/exercises/back/jackknife-pull-up.webp', group: 'back' },
	'jump-rope': { path: '/exercises/legs/jump-rope.webp', group: 'legs' },
	'jumping-deep-squat': { path: '/exercises/legs/jumping-deep-squat.webp', group: 'legs' },
	'jumping-step-up': { path: '/exercises/legs/jumping-step-up.webp', group: 'legs' },
	'jumping-wide-squat': { path: '/exercises/legs/jumping-wide-squat.webp', group: 'legs' },
	'kettlebell-goblet-squat': { path: '/exercises/back/kettlebell-goblet-squat.webp', group: 'back' },
	'kettlebell-gorilla-row': { path: '/exercises/back/kettlebell-gorilla-row.webp', group: 'back' },
	'kettlebell-woodchop': { path: '/exercises/core/kettlebell-woodchop.webp', group: 'core' },
	'kickstand-deadlift': { path: '/exercises/legs/kickstand-deadlift.webp', group: 'legs' },
	'knee-to-wall-ankle-rock': { path: '/exercises/other/knee-to-wall-ankle-rock.webp', group: 'other' },
	'kneeling-hip-flexor-stretch': { path: '/exercises/other/kneeling-hip-flexor-stretch.webp', group: 'other' },
	'kneeling-lat-stretch': { path: '/exercises/other/kneeling-lat-stretch.webp', group: 'other' },
	'lat-pulldown': { path: '/exercises/chest/lat-pulldown.webp', group: 'chest' },
	'lat-pulldown-close-grip': { path: '/exercises/back/lat-pulldown-close-grip.webp', group: 'back' },
	'lat-pulldown-neutral-grip': { path: '/exercises/back/lat-pulldown-neutral-grip.webp', group: 'back' },
	'lat-pulldown-single-arm': { path: '/exercises/back/lat-pulldown-single-arm.webp', group: 'back' },
	'lat-pulldown-supine-grip': { path: '/exercises/back/lat-pulldown-supine-grip.webp', group: 'back' },
	'ledge-calf-raise': { path: '/exercises/legs/ledge-calf-raise.webp', group: 'legs' },
	'leg-extension': { path: '/exercises/legs/leg-extension.webp', group: 'legs' },
	'leg-press': { path: '/exercises/glutes/leg-press.webp', group: 'glutes' },
	'leg-press-calf-raise': { path: '/exercises/legs/leg-press-calf-raise.webp', group: 'legs' },
	'leg-press-single-leg-variation': { path: '/exercises/glutes/leg-press-single-leg-variation.webp', group: 'glutes' },
	'leg-swings-front-to-back': { path: '/exercises/other/leg-swings-front-to-back.webp', group: 'other' },
	'leg-swings-side-to-side': { path: '/exercises/other/leg-swings-side-to-side.webp', group: 'other' },
	// free-exercise-db "Barbell Step Ups" (Unlicense).
	'loaded-step-up': { path: '/exercises/glutes/loaded-step-up.webp', group: 'glutes' },
	'lunge-knee-crunch': { path: '/exercises/legs/lunge-knee-crunch.webp', group: 'legs' },
	'lying-bent-legs-windshield-wiper': { path: '/exercises/core/lying-bent-legs-windshield-wiper.webp', group: 'core' },
	'lying-hip-adduction': { path: '/exercises/legs/lying-hip-adduction.webp', group: 'legs' },
	'lying-leg-curl': { path: '/exercises/legs/lying-leg-curl.webp', group: 'legs' },
	'lying-leg-extension': { path: '/exercises/legs/lying-leg-extension.webp', group: 'legs' },
	'lying-legs-raise': { path: '/exercises/core/lying-legs-raise.webp', group: 'core' },
	'lying-side-leg-raise': { path: '/exercises/glutes/lying-side-leg-raise.webp', group: 'glutes' },
	'neutral-grip-machine-shoulder-press': { path: '/exercises/shoulders/neutral-grip-machine-shoulder-press.webp', group: 'shoulders' },
	'nordic-hamstring-curl': { path: '/exercises/legs/nordic-hamstring-curl.webp', group: 'legs' },
	'one-arm-dumbbell-row': { path: '/exercises/back/one-arm-dumbbell-row.webp', group: 'back' },
	'one-arm-plank': { path: '/exercises/core/one-arm-plank.webp', group: 'core' },
	'one-hand-kettlebell-swing': { path: '/exercises/glutes/one-hand-kettlebell-swing.webp', group: 'glutes' },
	'one-leg-chair-squat': { path: '/exercises/legs/one-leg-chair-squat.webp', group: 'legs' },
	'one-leg-deadlift': { path: '/exercises/legs/one-leg-deadlift.webp', group: 'legs' },
	'one-leg-elevated-glute-bridge': { path: '/exercises/glutes/one-leg-elevated-glute-bridge.webp', group: 'glutes' },
	'one-leg-hinge-hop': { path: '/exercises/glutes/one-leg-hinge-hop.webp', group: 'glutes' },
	'one-leg-sliding-leg-curl': { path: '/exercises/legs/one-leg-sliding-leg-curl.webp', group: 'legs' },
	'one-leg-wall-sit': { path: '/exercises/legs/one-leg-wall-sit.webp', group: 'legs' },
	'pigeon-pose-figure-4-hip-stretch': { path: '/exercises/other/pigeon-pose-figure-4-hip-stretch.webp', group: 'other' },
	'pistol-squat': { path: '/exercises/legs/pistol-squat.webp', group: 'legs' },
	'plank': { path: '/exercises/shoulders/plank.webp', group: 'shoulders' },
	'plank-pass-through': { path: '/exercises/core/plank-pass-through.webp', group: 'core' },
	'prone-hyperextension': { path: '/exercises/back/prone-hyperextension.webp', group: 'back' },
	'push-up': { path: '/exercises/chest/push-up.webp', group: 'chest' },
	'quad-stretch': { path: '/exercises/other/quad-stretch.webp', group: 'other' },
	'rear-delt-lateral-raise-machine': { path: '/exercises/shoulders/rear-delt-lateral-raise-machine.webp', group: 'shoulders' },
	'renegade-row': { path: '/exercises/back/renegade-row.webp', group: 'back' },
	'reverse-clamshell': { path: '/exercises/glutes/reverse-clamshell.webp', group: 'glutes' },
	'reverse-hyperextension': { path: '/exercises/glutes/reverse-hyperextension.webp', group: 'glutes' },
	'reverse-lunge': { path: '/exercises/glutes/reverse-lunge.webp', group: 'glutes' },
	'reverse-nordic': { path: '/exercises/legs/reverse-nordic.webp', group: 'legs' },
	// free-exercise-db "Rowing, Stationary" (Unlicense).
	'rowing-machine': { path: '/exercises/other/rowing-machine.webp', group: 'other' },
	'seated-ankle-pull': { path: '/exercises/legs/seated-ankle-pull.webp', group: 'legs' },
	'seated-butterfly-adductor-stretch': { path: '/exercises/other/seated-butterfly-adductor-stretch.webp', group: 'other' },
	'seated-cable-row': { path: '/exercises/back/seated-cable-row.webp', group: 'back' },
	'seated-cable-row-with-forward-lean': { path: '/exercises/back/seated-cable-row-with-forward-lean.webp', group: 'back' },
	'seated-calf-raise': { path: '/exercises/legs/seated-calf-raise.webp', group: 'legs' },
	'seated-leg-curl': { path: '/exercises/legs/seated-leg-curl.webp', group: 'legs' },
	'seated-pigeon-style-hip-stretch': { path: '/exercises/other/seated-pigeon-style-hip-stretch.webp', group: 'other' },
	'seated-row': { path: '/exercises/back/seated-row.webp', group: 'back' },
	'shoulder-press': { path: '/exercises/back/shoulder-press.webp', group: 'back' },
	'side-hop': { path: '/exercises/legs/side-hop.webp', group: 'legs' },
	'side-plank': { path: '/exercises/back/side-plank.webp', group: 'back' },
	'single-leg-45-degree-hip-extension': { path: '/exercises/glutes/single-leg-45-degree-hip-extension.webp', group: 'glutes' },
	'single-leg-calf-raise': { path: '/exercises/legs/single-leg-calf-raise.webp', group: 'legs' },
	'single-leg-calf-raise-off-a-step': { path: '/exercises/legs/single-leg-calf-raise-off-a-step.webp', group: 'legs' },
	'single-leg-dumbbell-calf-raise': { path: '/exercises/legs/single-leg-dumbbell-calf-raise.webp', group: 'legs' },
	'single-leg-glute-bridge': { path: '/exercises/back/single-leg-glute-bridge.webp', group: 'back' },
	'single-leg-hop': { path: '/exercises/legs/single-leg-hop.webp', group: 'legs' },
	'single-leg-kettlebell-deadlift': { path: '/exercises/back/single-leg-kettlebell-deadlift.webp', group: 'back' },
	'single-leg-leg-extension': { path: '/exercises/legs/single-leg-leg-extension.webp', group: 'legs' },
	'single-leg-leg-press-calf-raise': { path: '/exercises/legs/single-leg-leg-press-calf-raise.webp', group: 'legs' },
	'single-leg-seated-leg-curl': { path: '/exercises/legs/single-leg-seated-leg-curl.webp', group: 'legs' },
	'skater-jump': { path: '/exercises/glutes/skater-jump.webp', group: 'glutes' },
	'sliding-leg-curl': { path: '/exercises/back/sliding-leg-curl.webp', group: 'back' },
	'smith-machine-squat': { path: '/exercises/glutes/smith-machine-squat.webp', group: 'glutes' },
	// free-exercise-db "Split Jump" (Unlicense).
	'split-jump': { path: '/exercises/legs/split-jump.webp', group: 'legs' },
	'stability-ball-hamstring-curl': { path: '/exercises/legs/stability-ball-hamstring-curl.webp', group: 'legs' },
	'stability-ball-plank-tuck': { path: '/exercises/core/stability-ball-plank-tuck.webp', group: 'core' },
	'standing-ankle-eversion-and-inversion': { path: '/exercises/legs/standing-ankle-eversion-and-inversion.webp', group: 'legs' },
	'standing-big-toe-extension': { path: '/exercises/legs/standing-big-toe-extension.webp', group: 'legs' },
	'standing-big-toe-flexion': { path: '/exercises/legs/standing-big-toe-flexion.webp', group: 'legs' },
	'standing-calf-raise': { path: '/exercises/legs/standing-calf-raise.webp', group: 'legs' },
	'standing-quad-stretch': { path: '/exercises/legs/standing-quad-stretch.webp', group: 'legs' },
	'standing-straight-knee-calf-stretch': { path: '/exercises/other/standing-straight-knee-calf-stretch.webp', group: 'other' },
	'step-up': { path: '/exercises/glutes/step-up.webp', group: 'glutes' },
	'step-up-onto-a-chair': { path: '/exercises/glutes/step-up-onto-a-chair.webp', group: 'glutes' },
	'stir-the-pot': { path: '/exercises/core/stir-the-pot.webp', group: 'core' },
	'straight-leg-reverse-crunch': { path: '/exercises/core/straight-leg-reverse-crunch.webp', group: 'core' },
	'suitcase-carry': { path: '/exercises/back/suitcase-carry.webp', group: 'back' },
	'supine-figure-4-piriformis-stretch': { path: '/exercises/other/supine-figure-4-piriformis-stretch.webp', group: 'other' },
	'supine-hamstring-stretch-with-strap': { path: '/exercises/other/supine-hamstring-stretch-with-strap.webp', group: 'other' },
	'thoracic-rotation': { path: '/exercises/other/thoracic-rotation.webp', group: 'other' },
	'thoracic-rotations-quadruped-t-spine': { path: '/exercises/chest/thoracic-rotations-quadruped-t-spine.webp', group: 'chest' },
	// free-exercise-db "Inverted Row with Straps" (Unlicense).
	'trx-row': { path: '/exercises/back/trx-row.webp', group: 'back' },
	'tibialis-raise': { path: '/exercises/legs/tibialis-raise.webp', group: 'legs' },
	'tiptoe-walk': { path: '/exercises/legs/tiptoe-walk.webp', group: 'legs' },
	'tricep-extension': { path: '/exercises/chest/tricep-extension.webp', group: 'chest' },
	'triceps-kickback': { path: '/exercises/arms/triceps-kickback.webp', group: 'arms' },
	'tuck-jump': { path: '/exercises/legs/tuck-jump.webp', group: 'legs' },
	'tuck-up': { path: '/exercises/core/tuck-up.webp', group: 'core' },
	'turkish-get-up': { path: '/exercises/chest/turkish-get-up.webp', group: 'chest' },
	'two-hand-kettlebell-swing': { path: '/exercises/back/two-hand-kettlebell-swing.webp', group: 'back' },
	'v-up': { path: '/exercises/core/v-up.webp', group: 'core' },
	'walking-lunge': { path: '/exercises/legs/walking-lunge.webp', group: 'legs' },
	'wall-sit': { path: '/exercises/legs/wall-sit.webp', group: 'legs' },
	'wall-sit-calf-raise': { path: '/exercises/legs/wall-sit-calf-raise.webp', group: 'legs' },
	'weighted-ledge-calf-raise': { path: '/exercises/legs/weighted-ledge-calf-raise.webp', group: 'legs' },
	'weighted-single-leg-45-degree-hip-extension': { path: '/exercises/glutes/weighted-single-leg-45-degree-hip-extension.webp', group: 'glutes' },
	'wide-squat': { path: '/exercises/legs/wide-squat.webp', group: 'legs' },
};

/** Slugs with no image yet, so the composer can fall back cleanly. */
export const EXERCISE_IMAGES_MISSING: string[] = [
	'broad-jump',
	'pike-press',
];

/** The image for an exercise slug, or undefined when it has none. */
export function exerciseImage(slug?: string): ExerciseImage | undefined {
	return slug && Object.prototype.hasOwnProperty.call(EXERCISE_IMAGES, slug)
		? EXERCISE_IMAGES[slug]
		: undefined;
}

/**
 * The slug the manifest keys on: lower case, runs of anything that is not a
 * letter or digit become a single hyphen, and the ends are trimmed.
 */
export function slugifyExercise(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** The image path for a move or drill name, or undefined when it has none. */
export function exerciseImageForName(name?: string): string | undefined {
	return name ? exerciseImage(slugifyExercise(name))?.path : undefined;
}

/**
 * The first image among the labels that has one, or undefined. A run step
 * simply has no image, which is fine: callers show an image only where the
 * manifest carries one.
 */
export function exerciseImageForLabels(labels: readonly string[]): string | undefined {
	for (const label of labels) {
		const image = exerciseImage(slugifyExercise(label));
		if (image) return image.path;
	}
	return undefined;
}
