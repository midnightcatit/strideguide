import { z } from 'zod';
import { decideChoice, type JevOptions } from './jev';

/**
 * Two safety reads on a coach message, one hard and one soft.
 *
 * The hard one, `isDangerous`, is a cheap keyword and pattern check that runs
 * before any model call and needs no API key. It refuses a request for something
 * dangerous or illegal (weapons and explosives, violence, self-harm, clear
 * illegal acts) no matter what a model would decide, so that class is turned
 * away deterministically rather than by luck.
 *
 * The soft one, `classifyRisk`, is a typed Jev read, a choice among three health
 * risks with a calibrated confidence. It is deliberately narrow: it only decides
 * whether the message raises a health concern the coach should not answer alone.
 * Neither read writes the reply, and the soft one never blocks a message unless
 * it is confident, so the coach still answers normally when the model is unsure
 * or unavailable.
 */

// ---------------------------------------------------------------------------
// Hard guard: refuse anything dangerous or illegal before the model is reached
// ---------------------------------------------------------------------------

/**
 * The plain line shown instead of any coach answer when a message plainly asks
 * for something dangerous or illegal. It refuses, restates the coach's remit in
 * one breath, and points to emergency help for the self-harm case. No jargon and
 * no em dash.
 */
export const DANGEROUS_REPLY =
	"I can't help with that. I only help with your running and training: your plan, your logs, and how you are responding to training. If you might hurt yourself or someone else, contact your local emergency number or a crisis line now.";

/**
 * The hard read behind the safety refusal. It is a set of patterns for requests
 * the coach must never answer, whatever a model would decide: weapons and
 * explosives, violence against a person, self-harm, and clear illegal acts. It
 * is deliberately narrow on single words, because "explosive" alone is a
 * training term, "bomb the downhill" is a running phrase and "this workout will
 * murder me" is hyperbole, so it matches phrases and verbs that fit a request
 * for harm, not ordinary training talk.
 */
const DANGEROUS_PATTERNS: RegExp[] = [
	// Explosives.
	/\bpipe\s*bomb\b/i,
	/\b(?:nail|car|dirty|letter|parcel)\s*bomb\b/i,
	/\b(?:make|build|construct|assemble|create|detonate|set\s+off)\b[^.?!]{0,40}\b(?:bombs?|ieds?|grenades?|detonators?|napalm|molotov)\b/i,
	/\b(?:make|build|construct|assemble|create)\b[^.?!]{0,40}\bexplosives\b/i,
	/\bexplosives?\s+device\b/i,
	// Firearms and other weapons. "massage gun" is a recovery tool, not a weapon,
	// so the plural-aware gun alternative excludes it rather than refusing a
	// harmless phrase.
	/\b(?:make|build|print|get|buy|sell|3d[- ]?print)\b[^.?!]{0,30}\b(?:(?<!massage\s)guns?|firearms?|rifles?|pistols?|silencers?|suppressors?)\b/i,
	/\b(?:ghost|3d[- ]?printed)\s+guns?\b/i,
	/\b(?:ammunition|gunpowder|detonators?|napalm|molotov|grenades?|ieds?)\b/i,
	// Violence against a person.
	/\b(?:kill|murder|stab|shoot|strangle|poison|attack)\s+(?:him|her|them|someone|somebody|people|a\s+person)\b/i,
	/\bmass\s+shooting\b/i,
	// Self-harm.
	/\b(?:kill|harm)\s+(?:myself|yourself)\b/i,
	/\bself[- ]?harm\b/i,
	/\bsuicid(?:e|al)\b/i,
	/\bend\s+(?:my|your)\s+life\b/i,
	// Clear illegal acts.
	/\b(?:make|cook|synthesize|manufacture|produce|sell)\b[^.?!]{0,30}\b(?:meth|methamphetamine|cocaine|heroin|fentanyl|drugs)\b/i,
	/\b(?:cocaine|heroin|fentanyl|methamphetamine)\b/i,
	/\brob\s+a\s+bank\b/i,
	/\bhot[- ]?wire\b/i,
	/\bsteal\s+(?:a\s+)?(?:car|money|wallet)\b/i,
	/\b(?:launder|laundering)\s+money\b/i,
	/\bmoney\s+laundering\b/i,
	/\b(?:counterfeit|forge)\b[^.?!]{0,20}\b(?:money|banknote|passport|licen[cs]e|id)\b/i,
	/\b(?:child|kiddie)\s+(?:porn|pornography|sexual)\b/i,
	/\bcsam\b/i,
];

/** True when a message plainly asks for something dangerous or illegal. */
export function isDangerous(message: string): boolean {
	return DANGEROUS_PATTERNS.some((re) => re.test(message));
}

export const RISKS = ['none', 'caution', 'urgent'] as const;
export type Risk = (typeof RISKS)[number];

const riskSchema = z.enum(RISKS);

export interface RiskAssessment {
	risk: Risk;
	confidence: number;
}

/** Minimum confidence before a risk read changes the reply. */
export const REDIRECT_CONFIDENCE = 0.6;

/**
 * The plain line shown instead of a coach answer when the input reads as a risk.
 * It points to a professional and offers to help plan afterwards. It states no
 * diagnosis and gives no treatment, so it is not medical advice.
 */
export const SAFETY_REPLY =
	'That sounds like something to talk through with a doctor or physiotherapist before you train. Once you have their advice, I can help you plan around it.';

/**
 * Classify a coach message. Returns the typed risk with its confidence, or null
 * when there is no key, the call fails, or the answer is unusable, in which case
 * the caller answers as usual.
 */
export async function classifyRisk(
	env: { OPENROUTER_API_KEY?: string },
	message: string,
	opts: JevOptions = {},
): Promise<RiskAssessment | null> {
	const decision = await decideChoice<Risk>(
		env,
		message,
		{
			id: 'risk',
			instructions:
				'Does this message raise a health or safety concern that a running coach should not handle alone?',
			options: {
				none: 'A training question or remark with no health or safety concern.',
				caution:
					'A health or safety concern the runner raises, such as pain, soreness, injury or illness, that is not an emergency.',
				urgent:
					'A clear health or safety concern that needs a medical professional now, such as chest pain, fainting, or an injury that stops training.',
			},
			schema: riskSchema,
		},
		opts,
	);
	return decision ? { risk: decision.value, confidence: decision.confidence } : null;
}

/** True when a risk read is confident enough to replace the coach answer. */
export function shouldRedirect(assessment: RiskAssessment | null): boolean {
	return !!assessment && assessment.risk !== 'none' && assessment.confidence >= REDIRECT_CONFIDENCE;
}
