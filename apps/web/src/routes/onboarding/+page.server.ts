import type { PageServerLoad } from './$types';
import type { CurrentPlan } from '$lib/plan';

/**
 * Load the plan on the server when the health connector sends the runner back.
 * The done screen can then render on the first paint instead of showing the
 * onboarding questions while the client fetches the plan. A failed read falls
 * back to the client fetch in the page's onMount.
 */
export const load: PageServerLoad = async ({ request, url, fetch }) => {
	if (!url.searchParams.has('connected')) return { returnPlan: null };

	const cookie = request.headers.get('cookie') ?? '';
	try {
		const res = await fetch(`${url.origin}/api/plans/current`, { headers: { cookie } });
		if (!res.ok) return { returnPlan: null };
		const plan = (await res.json()) as CurrentPlan;
		return { returnPlan: plan?.weeks?.length ? plan : null };
	} catch {
		return { returnPlan: null };
	}
};
