/**
 * Contact form on https://api.<domain>/contact: checks each message, stores it
 * in Neon and sends it by email with Resend. Once a day it deletes the old ones.
 *
 * The cheap checks come first, so abuse is refused before it costs anything.
 * Every answer has a constant body: nothing the visitor sent, and nothing that
 * another service said, is repeated in a response or in a log.
 *
 * Bindings (infra/contact_gateway.tf): DATABASE_URL, RESEND_API_KEY,
 * CONTACT_FROM, CONTACT_TO, TURNSTILE_SECRET, ALLOWED_ORIGIN, RATE_LIMITER,
 * UNCOUNTED_LIMITER.
 */
import { visitorOf } from './address.js';
import { deliver } from './contact.js';
import { neonDatabase } from './database.js';
import { resendMailer } from './mailer.js';
import { purgeOldMessages } from './retention.js';
import { describeClient, parseForm } from './validation.js';

const PATH = '/contact';

const MAX_BODY_BYTES = 16 * 1024;

const FIELDS = ['name', 'email', 'message', 'lang', 'website', 'token'];

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SITEVERIFY_TIMEOUT_MS = 10_000;
const TURNSTILE_ACTION = 'contact';
const MAX_TOKEN_LENGTH = 2048;

// Turnstile errors that a new token cannot fix, so the visitor is not to blame.
const SITEVERIFY_FAULTS = [
  'missing-input-secret',
  'invalid-input-secret',
  'bad-request',
  'internal-error',
];

export default {
  async fetch(request, env, ctx) {
    // When a visitor closes the page the runtime stops everything that is not
    // here, and a message could be stored and never sent.
    const response = respond(request, env);
    ctx.waitUntil(response);
    return response;
  },

  async scheduled(controller, env) {
    await purgeOldMessages({ database: neonDatabase(env.DATABASE_URL), log });
  },
};

/** It never throws: the runtime would log the original error. */
async function respond(request, env) {
  let response;
  try {
    response = await handle(request, env);
  } catch (error) {
    // Only the name, here and below: a message can include a URL or the input.
    console.error('Unexpected failure:', error.name);
    response = unavailable();
  }

  // Without this header the page could not read the errors either.
  if (isAllowedOrigin(request, env)) {
    response.headers.set('Access-Control-Allow-Origin', env.ALLOWED_ORIGIN);
  }
  return response;
}

async function handle(request, env) {
  if (new URL(request.url).pathname !== PATH) {
    return answer(404, { error: 'not_found' });
  }
  if (request.method !== 'POST' && request.method !== 'OPTIONS') {
    return answer(405, { error: 'method' }, { Allow: 'OPTIONS, POST' });
  }
  if (!isAllowedOrigin(request, env)) {
    return answer(403, { error: 'origin' });
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '7200',
        'Cache-Control': 'no-store',
      },
    });
  }

  const body = await readBody(request);
  if (!body) return answer(413, { error: 'too_large' });

  const client = describeClient(request);
  const { success: withinLimit } = await env.RATE_LIMITER.limit({ key: visitorOf(client.ip) });
  if (!withinLimit) return tooMany();

  const input = parseObject(body);
  if (!input) return invalid([]);
  const wrongType = FIELDS.filter((field) => typeof input[field] !== 'string');
  if (wrongType.length > 0) return invalid(wrongType);

  // Only a bot fills this field. It gets the usual answer, so it learns nothing.
  if (input.website !== '') {
    console.log('Honeypot filled');
    return accepted();
  }

  // Before the token, which is valid only once: a typo does not use it up.
  const { form, invalid: wrongValue } = parseForm(input);
  if (wrongValue.length > 0) return invalid(wrongValue);

  const refusal = await checkChallenge(input.token, request.headers.get('CF-Connecting-IP'), env);
  if (refusal) return refusal;

  // The id is random and finds the message in the audit without naming anyone.
  const outcome = await deliver({ id: crypto.randomUUID(), ...form, client }, {
    database: neonDatabase(env.DATABASE_URL),
    mailer: resendMailer({ apiKey: env.RESEND_API_KEY, from: env.CONTACT_FROM, to: env.CONTACT_TO }),
    takeUncounted: async () => (await env.UNCOUNTED_LIMITER.limit({ key: 'email' })).success,
    log,
  });
  if (outcome === 'accepted') return accepted();
  return outcome === 'rate' ? tooMany() : unavailable();
}

function log(id, outcome) {
  console.log(JSON.stringify({ id, outcome }));
}

function isAllowedOrigin(request, env) {
  return request.headers.get('Origin') === env.ALLOWED_ORIGIN;
}

/**
 * Read the body, or return null as soon as it goes over the limit. The bytes are
 * counted because Content-Length is optional and is only what the client claims.
 */
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null; // leaving the loop cancels the rest
    chunks.push(chunk);
  }
  return new Blob(chunks).arrayBuffer();
}

/** Parse a JSON object, or return null if it is anything else. */
function parseObject(bytes) {
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Ask Turnstile about the token. Returns the response that refuses the request,
 * or null if the visitor passed.
 */
async function checkChallenge(token, ip, env) {
  if (token === '' || token.length > MAX_TOKEN_LENGTH) return challengeFailed('token');

  let result;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
    result = await response.json();
    if (typeof result.success !== 'boolean') throw new TypeError('Not a verdict');
  } catch (error) {
    console.error('Turnstile failed:', error.name);
    return unavailable();
  }

  if (!result.success) {
    const fault = SITEVERIFY_FAULTS.find((code) => result['error-codes']?.includes(code));
    if (fault) {
      console.error('Turnstile fault:', fault);
      return unavailable();
    }
    return challengeFailed('token');
  }

  // A token from another form or another site is genuine, but not for this one.
  if (result.action !== TURNSTILE_ACTION) return challengeFailed('action');
  if (result.hostname !== new URL(env.ALLOWED_ORIGIN).hostname) return challengeFailed('hostname');
  return null;
}

function challengeFailed(reason) {
  console.warn('Challenge failed:', reason);
  return answer(403, { error: 'challenge' });
}

function accepted() {
  return answer(202, { ok: true });
}

function invalid(fields) {
  return answer(400, { error: 'invalid', fields });
}

function tooMany() {
  return answer(429, { error: 'rate' });
}

function unavailable() {
  return answer(502, { error: 'unavailable' });
}

function answer(status, body, headers) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}
