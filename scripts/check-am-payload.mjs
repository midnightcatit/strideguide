/**
 * Check an Agent Manager payload before it is sent.
 *
 * The tool has one schema for two operations: starting sessions (action null)
 * and every other action (a string). A start request must carry the brief
 * inside tasks[].prompt, and the top-level prompt is only read for
 * action "prompt". A call with the brief in the wrong field, an unknown key, or
 * a task that carries model/variant/provider/agent without a prompt is
 * rejected, and three invalid-argument calls in a row abort the turn. This
 * script catches that shape here, before the call is made.
 *
 * The workflow it guards: write the payload to a file, run this, and only then
 * send exactly what the file holds. See .kilo/command/dispatch-agent-manager.md.
 *
 * Usage:
 *   node scripts/check-am-payload.mjs payload.json
 *   cat payload.json | node scripts/check-am-payload.mjs
 *
 * Reads a file path argument or stdin, prints what is wrong in plain words,
 * and exits 1 on a bad shape or 0 when the shape is acceptable. Node built-ins
 * only.
 */
import { readFileSync } from 'node:fs';

const ALLOWED_ACTIONS = ['list', 'prompt', 'stop', 'move', 'answer'];
const PROMPT_ONLY_KEYS = ['model', 'variant', 'provider', 'agent'];

/** Every top-level field the tool schema defines. Anything else is a mistake. */
const TOP_LEVEL_KEYS = [
	'action',
	'mode',
	'versions',
	'tasks',
	'worktreeID',
	'filter',
	'sessionID',
	'prompt',
	'replyTo',
	'sectionID',
	'questionID',
	'answers',
];

/** Every field a task may carry. Anything else is a mistake. */
const TASK_KEYS = ['name', 'branchName', 'baseBranch', 'prompt', 'model', 'provider', 'variant', 'agent'];

/** Fields that only make sense on a non-start action, so a start leaves them null. */
const ACTION_ONLY_KEYS = ['sessionID', 'sectionID', 'filter', 'replyTo', 'questionID', 'answers'];

function readInput() {
	const path = process.argv[2];
	if (path && path !== '-') {
		return readFileSync(path, 'utf8');
	}
	return readFileSync(0, 'utf8');
}

function reject(errors) {
	for (const line of errors) {
		console.error(`- ${line}`);
	}
	console.error('Agent Manager payload rejected.');
	process.exit(1);
}

/** The keys on an object that are not in the allowed set, in order. */
function unknownKeys(obj, allowed) {
	return Object.keys(obj).filter((key) => !allowed.includes(key));
}

/** True when a field is present and not null. */
function isSet(value) {
	return value !== undefined && value !== null;
}

let raw;
try {
	raw = readInput();
} catch (error) {
	console.error(`Could not read the payload: ${error.message}`);
	process.exit(1);
}

let payload;
try {
	payload = JSON.parse(raw);
} catch (error) {
	console.error(`Payload is not valid JSON: ${error.message}`);
	process.exit(1);
}

if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
	console.error('Payload must be a JSON object.');
	process.exit(1);
}

const errors = [];
const action = payload.action;

const extraTopLevel = unknownKeys(payload, TOP_LEVEL_KEYS);
if (extraTopLevel.length > 0) {
	errors.push(
		`Unknown top-level ${extraTopLevel.length === 1 ? 'key' : 'keys'}: ${extraTopLevel.join(', ')}. ` +
			`Known keys: ${TOP_LEVEL_KEYS.join(', ')}.`,
	);
}

if (action !== null && action !== undefined && !ALLOWED_ACTIONS.includes(action)) {
	errors.push(
		`"action" must be null for a start request, or one of ${ALLOWED_ACTIONS.join(', ')} (got ${JSON.stringify(action)}).`,
	);
}

// A start request is action null. Treat a missing action as a start request
// too, so the task checks still run on the shape that usually fails.
const isStart = action === null || action === undefined;

if (action === undefined) {
	errors.push('"action" is missing. A start request sets it to null.');
}

if (isStart) {
	if (payload.mode !== 'worktree' && payload.mode !== 'local') {
		errors.push(`A start request needs "mode" of "worktree" or "local" (got ${JSON.stringify(payload.mode)}).`);
	}
	if (isSet(payload.versions) && typeof payload.versions !== 'boolean') {
		errors.push(`"versions" must be a boolean when set (got ${JSON.stringify(payload.versions)}).`);
	}
	for (const key of ACTION_ONLY_KEYS) {
		if (isSet(payload[key])) {
			errors.push(`"${key}" is for a non-start action, so a start request leaves it null (got ${JSON.stringify(payload[key])}).`);
		}
	}

	if (!Array.isArray(payload.tasks) || payload.tasks.length === 0) {
		errors.push('A start request needs a "tasks" array with at least one task.');
	} else {
		payload.tasks.forEach((task, index) => {
			const where = `tasks[${index}]`;
			if (task === null || typeof task !== 'object' || Array.isArray(task)) {
				errors.push(`${where} must be an object.`);
				return;
			}
			const unknown = unknownKeys(task, TASK_KEYS);
			if (unknown.length > 0) {
				errors.push(
					`${where} has unknown ${unknown.length === 1 ? 'key' : 'keys'}: ${unknown.join(', ')}. ` +
						`A task carries only: ${TASK_KEYS.join(', ')}.`,
				);
			}
			const hasPrompt = typeof task.prompt === 'string' && task.prompt.trim() !== '';
			if (!hasPrompt) {
				errors.push(
					`${where} needs a non-empty string "prompt". The brief goes in tasks[].prompt, not the top-level "prompt".`,
				);
			}
			const withoutPrompt = PROMPT_ONLY_KEYS.filter((key) => key in task);
			if (!hasPrompt && withoutPrompt.length > 0) {
				errors.push(
					`${where} carries ${withoutPrompt.join(', ')} without a prompt. Those keys are rejected unless a prompt is present.`,
				);
			}
		});
	}

	if (typeof payload.prompt === 'string' && payload.prompt.trim() !== '') {
		errors.push(
			'This is a start request, so the top-level "prompt" must be null or absent. Put the brief in tasks[].prompt.',
		);
	}
} else {
	// A non-start action names one session or section; it never starts work, so
	// the start-only fields must be left null.
	for (const key of ['tasks', 'mode', 'versions']) {
		if (isSet(payload[key])) {
			errors.push(`"${key}" is for a start request. A "${action}" action leaves it null (got ${JSON.stringify(payload[key])}).`);
		}
	}
}

if (errors.length > 0) {
	reject(errors);
}

if (isStart) {
	console.log(`Payload OK: start request with ${payload.tasks.length} task(s).`);
} else {
	console.log(`Payload OK: "${action}" request.`);
}
