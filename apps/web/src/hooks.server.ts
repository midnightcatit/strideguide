import type { Handle } from '@sveltejs/kit';

/**
 * The web Worker serves the app; the API is a separate Worker. In production a
 * zone route sends /api, /auth, /connections and /webhooks to the API Worker, so
 * this Worker never sees those paths. A version preview URL (on workers.dev) has
 * no zone route, so the same paths are proxied here through the API service
 * binding, which makes a pull request preview fully functional. On the production
 * route the binding is present but those paths never arrive, so this is a no-op
 * there.
 */
const PROXIED = ['/api', '/auth', '/connections', '/webhooks'];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	if (PROXIED.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
		const api = event.platform?.env?.API;
		if (api) return api.fetch(event.request);
	}
	return resolve(event);
};
