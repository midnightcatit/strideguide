import { describe, expect, it } from 'vitest';
import { composeSessionWhy, composeWeekWhy, raceLine, sessionRole, stripRaceLine, weeksToRace } from './why';
import type { PlannedSession } from './types';
import type { SessionWeekContext } from '../types';

/** A minimal planned session, so the tests read as the plan's own shape. */
function session(
	partial: Omit<Partial<PlannedSession>, 'type'> & { type: string; day: number },
): PlannedSession {
	return {
		slot: 'AM',
		modality: 'running',
		title: partial.type,
		purpose: '',
		prescription: { summary: '' },
		durationMin: 45,
		...partial,
	} as PlannedSession;
}

const buildWeek: SessionWeekContext = {
	weekNumber: 5,
	totalWeeks: 12,
	phase: 'build',
	focus: 'Build: add quality',
	volumeKm: 50,
	prevVolumeKm: 46,
	longKm: 18,
	peakLongKm: 18,
};

describe('sessionRole', () => {
	it('reads the role from the session type', () => {
		expect(sessionRole('long')).toBe('long');
		expect(sessionRole('tempo')).toBe('quality');
		expect(sessionRole('race-pace')).toBe('quality');
		expect(sessionRole('easy')).toBe('easy');
		expect(sessionRole('recovery')).toBe('recovery');
		expect(sessionRole('machine-circuit')).toBe('strength');
		expect(sessionRole('mobility')).toBe('mobility');
		expect(sessionRole('cross-train')).toBe('cross');
		expect(sessionRole('race')).toBe('race');
		expect(sessionRole('mystery')).toBe('other');
	});
});

describe('composeSessionWhy', () => {
	it('a quality day explains the easy days around it', () => {
		const weekSessions = [
			session({ type: 'tempo', day: 2 }),
			session({ type: 'easy', day: 3 }),
			session({ type: 'race-pace', day: 5 }),
		];
		const why = composeSessionWhy({ session: weekSessions[0]!, weekSessions });
		expect(why?.role).toContain('hard session');
		expect(why?.dayReason).toBe('There are 2 easy days between this and your next hard session.');
	});

	it('a long run explains where the week sits on the arc', () => {
		const long = session({ type: 'long', day: 6 });
		const why = composeSessionWhy({ session: long, weekSessions: [long], week: buildWeek });
		expect(why?.planContext).toContain('Week 5 of 12');
		expect(why?.planContext).toContain('longest long run of the plan');
	});

	it('a long run that steps back says so, not that it is the peak', () => {
		const long = session({ type: 'long', day: 6 });
		const why = composeSessionWhy({
			session: long,
			weekSessions: [long],
			week: { ...buildWeek, longKm: 15, longRunDips: true },
		});
		expect(why?.planContext).toContain('eases back this week');
		expect(why?.planContext).not.toContain('longest long run');
	});

	it('a recovery day explains the day after a long run', () => {
		const long = session({ type: 'long', day: 4 });
		const recovery = session({ type: 'recovery', day: 5, modality: 'recovery' });
		const why = composeSessionWhy({ session: recovery, weekSessions: [long, recovery] });
		expect(why?.dayReason).toContain('the day after the long run');
	});

	it('a session with no context yields no invented reason', () => {
		const unknown = composeSessionWhy({ session: session({ type: 'mystery', day: 0 }) });
		expect(unknown).toBeUndefined();

		const plain = composeSessionWhy({ session: session({ type: 'easy', day: 3 }) });
		expect(plain?.role).toBeTruthy();
		expect(plain?.dayReason).toBeUndefined();
		expect(plain?.planContext).toBeUndefined();
	});

	it('leaves the race line to the live render, never the stored reason', () => {
		const easy = session({ type: 'easy', day: 1 });
		const why = composeSessionWhy({ session: easy, weekSessions: [easy], week: buildWeek });
		expect(why?.planContext).toContain('Week 5 of 12');
		expect(why?.planContext).not.toContain('weeks away');
	});

	it('says a start time came from the runner, when one was set', () => {
		const long = session({
			type: 'long',
			day: 6,
			prescription: { summary: '', timeStart: '08:00' },
		});
		const why = composeSessionWhy({ session: long, weekSessions: [long], week: buildWeek });
		expect(why?.dayReason).toContain('08:00');
		expect(why?.dayReason).toContain('window you saved');
		expect(why?.planContext).toContain('Week 5 of 12');
	});

	it('a mobility-only day is about the mobility work, not a run', () => {
		const mobility = session({
			type: 'mobility',
			day: 4,
			modality: 'mobility',
			title: 'Mobility',
			prescription: { summary: '', focus: 'Hips and glutes' },
		});
		const why = composeSessionWhy({ session: mobility, weekSessions: [mobility] });
		expect(why?.role).toContain('hips and glutes');
		expect(why?.dayReason).toContain('hips and glutes');
		// Neither line leans on a run the session does not have.
		expect(`${why?.role} ${why?.dayReason}`).not.toMatch(/\brun\b/i);
	});

	it('a mobility day paired with a run still names the run it shares with', () => {
		const easy = session({ type: 'easy', day: 2 });
		const mobility = session({
			type: 'mobility',
			day: 2,
			slot: 'PM',
			modality: 'mobility',
			title: 'Mobility',
			prescription: { summary: '', focus: 'Hamstrings and calves' },
		});
		const why = composeSessionWhy({ session: mobility, weekSessions: [easy, mobility] });
		expect(why?.role).toContain('hamstrings and calves');
		expect(why?.dayReason).toBe('It pairs with the easy run you already have that day.');
	});
});

describe('raceLine', () => {
	// The audit's own example: 2026-12-08 to 2027-04-04 is 117 days, and the
	// stored engine line used to read 17 while the week template read 16.
	it('phrases the weeks live from the goal name and target date', () => {
		expect(raceLine({ name: 'Half Marathon', targetDate: '2027-04-04' }, '2026-12-08')).toBe(
			'Your Half Marathon is 16 weeks away.',
		);
	});

	it('keeps the race-week and behind-you branches, phrased live', () => {
		expect(raceLine({ name: 'Half Marathon', targetDate: '2026-12-14' }, '2026-12-08')).toBe(
			'This is race week for your Half Marathon.',
		);
		expect(raceLine({ name: 'Half Marathon', targetDate: '2026-12-14' }, '2026-12-15')).toBe(
			'Your Half Marathon is behind you, so the week stays easy.',
		);
	});

	it('says nothing when the goal has no target date', () => {
		expect(raceLine({ name: 'Half Marathon' }, '2026-12-08')).toBeUndefined();
		expect(raceLine({ name: 'Half Marathon', targetDate: null }, '2026-12-08')).toBeUndefined();
	});

	it('counts completed weeks, the one rounding every race line uses', () => {
		expect(weeksToRace('2026-12-08', '2026-12-14')).toBe(0); // 6 days out, race week
		expect(weeksToRace('2026-12-08', '2026-12-15')).toBe(1); // 7 days out
		expect(weeksToRace('2026-12-08', '2026-12-21')).toBe(1); // 13 days out
		expect(weeksToRace('2026-12-08', '2026-12-22')).toBe(2); // 14 days out
		expect(weeksToRace('2026-12-08')).toBeUndefined(); // no target date
	});
});

describe('stripRaceLine', () => {
	it('drops a race sentence an older plan stored, and keeps the rest', () => {
		expect(
			stripRaceLine('Week 1 of 19. Base: build aerobic volume. Your Half Marathon is 17 weeks away.'),
		).toBe('Week 1 of 19. Base: build aerobic volume.');
		expect(
			stripRaceLine('This is a base week. This is race week for your Half Marathon. Keep it easy.'),
		).toBe('This is a base week. Keep it easy.');
		expect(
			stripRaceLine('The weeks after the race stay easy. Your Half Marathon is behind you, so the week stays easy.'),
		).toBe('The weeks after the race stay easy.');
	});

	it('touches nothing when there is no race sentence', () => {
		expect(stripRaceLine('Week 1 of 19. Base: build aerobic volume.')).toBe(
			'Week 1 of 19. Base: build aerobic volume.',
		);
	});
});

describe('composeWeekWhy', () => {
	it('a base week explains what the phase is for', () => {
		const why = composeWeekWhy({
			phase: 'base',
			volumeKm: 30,
			prevVolumeKm: 28,
			longKm: 8,
			peakLongKm: 19,
		});
		expect(why).toContain('Base weeks build your easy running');
		// A base week with a long run still building says where that run sits.
		expect(why).toContain('the long run is building toward its peak');
	});

	it('a peak week says what the phase sharpens', () => {
		const why = composeWeekWhy({ phase: 'peak', longKm: 0 });
		expect(why).toContain('Peak weeks sharpen you and rehearse your goal pace');
	});

	it('a taper week explains its shape, not a stepback', () => {
		const why = composeWeekWhy({
			phase: 'taper',
			volumeKm: 20,
			prevVolumeKm: 40,
			longKm: 12,
			peakLongKm: 19,
		})!.toLowerCase();
		expect(why).toContain('the taper cuts your volume');
		expect(why).toContain('the long run comes down with the taper');
		expect(why).not.toContain('stepback');
	});

	it('a stepback week explains the dip, not a climb', () => {
		const why = composeWeekWhy({
			phase: 'build',
			volumeKm: 40,
			prevVolumeKm: 46,
			longKm: 15,
			peakLongKm: 19,
			longRunDips: true,
		})!.toLowerCase();
		expect(why).toContain('this week is a deliberate stepback');
		expect(why).toContain('the long run eases back before building again');
		expect(why).not.toContain('builds on the last one');
	});

	it('announces the next phase on the week before it turns', () => {
		const why = composeWeekWhy({
			phase: 'build',
			volumeKm: 50,
			prevVolumeKm: 46,
			longKm: 18,
			peakLongKm: 18,
			nextPhase: 'taper',
		})!.toLowerCase();
		expect(why).toContain('your longest run of the plan is this week');
		expect(why).toContain('the taper block starts next week');
	});

	it('names the final week of the plan', () => {
		const why = composeWeekWhy({ phase: 'recovery', isLast: true })!.toLowerCase();
		expect(why).toContain('the weeks after the race stay easy');
		expect(why).toContain('this is the final week of the plan');
	});

	it('yields nothing invented when there is nothing true to say', () => {
		expect(composeWeekWhy({})).toBeUndefined();
		expect(composeWeekWhy({ phase: 'mystery' })).toBeUndefined();
		// A first week with no week to compare against, no long run and no next.
		expect(composeWeekWhy({ phase: 'mystery', longKm: 0, peakLongKm: 0 })).toBeUndefined();
	});

	it('never prints a distance', () => {
		const why = composeWeekWhy({
			phase: 'build',
			volumeKm: 50,
			prevVolumeKm: 40,
			longKm: 18,
			peakLongKm: 18,
		});
		expect(why).not.toMatch(/\d+\s*(km|mi|kilometres?|kilometers?|miles?)/i);
	});
});
