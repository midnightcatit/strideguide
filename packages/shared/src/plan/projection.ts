import { plausibleVolumeCeilingKm } from './recommend';
import type { PlanDraft, PlanInput } from './types';

/** The phases that build the plan, where its peak lives. */
const BUILD_PHASES = new Set(['base', 'build', 'peak']);

/**
 * The plan's peak, read off a generated draft: the heaviest build week's volume,
 * the longest long run, and the week number the peak lands on. When the runner
 * reported a weekly distance inconsistent with their stated experience (above the
 * next tier's suggestion), so the engine treated it as implausible and started
 * from the experience figure instead, `cappedFrom` carries that reported figure,
 * so a screen can say plainly why the plan opened lower than the number the
 * runner typed.
 */
export interface PlanProjection {
	/** The heaviest build week's training volume, in km. */
	peakWeeklyKm: number;
	/** The longest long run the build reaches, in km. */
	peakLongKm: number;
	/** The week number the peak weekly volume lands on. */
	peakWeek: number;
	/** The reported weekly distance when an implausible report was capped. */
	cappedFrom?: number;
}

/**
 * The peak a generated plan reaches, as a small, pure summary. It reads the
 * draft and never changes it, so it can run on any engine output. When the input
 * is given, it also reports the reported volume a guard overrode, so the preview
 * can explain the lower start.
 */
export function planProjection(draft: PlanDraft, input?: PlanInput): PlanProjection {
	let peakWeeklyKm = 0;
	let peakLongKm = 0;
	let peakWeek = draft.weeks[0]?.weekNumber ?? 0;
	for (const week of draft.weeks) {
		if (!BUILD_PHASES.has(week.phase)) continue;
		if (week.targetVolumeKm > peakWeeklyKm) {
			peakWeeklyKm = week.targetVolumeKm;
			peakWeek = week.weekNumber;
		}
		for (const session of week.sessions) {
			if (session.type !== 'long') continue;
			peakLongKm = Math.max(peakLongKm, session.prescription.targetDistanceKm ?? 0);
		}
	}

	let cappedFrom: number | undefined;
	const reported = input?.baseline.weeklyKm;
	if (input && typeof reported === 'number' && reported > 0) {
		const ceiling = plausibleVolumeCeilingKm(
			input.baseline.experience,
			input.profile.slug,
			input.baseline.age,
		);
		if (ceiling !== undefined && reported > ceiling) cappedFrom = reported;
	}

	return {
		peakWeeklyKm: Math.round(peakWeeklyKm * 10) / 10,
		peakLongKm: Math.round(peakLongKm * 10) / 10,
		peakWeek,
		...(cappedFrom !== undefined ? { cappedFrom } : {}),
	};
}
