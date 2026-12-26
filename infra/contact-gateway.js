/**
 * Contact gateway: takes the contact form on https://api.<domain>/contact and
 * forwards it to the Azure Function that stores it and sends the email.
 *
 * The cheap checks come first, so abuse is refused before it costs anything.
 * Every answer has a constant body: nothing the visitor sent, and nothing that
 * Turnstile or the Function said, is repeated in a response or in a log. Error
 * messages can include the Function's hostname, which is private.
 *
 * Bindings (contact_gateway.tf): FUNCTION_URL, GATEWAY_SECRET,
 * TURNSTILE_SECRET, ALLOWED_ORIGIN, RATE_LIMITER.
 */
const PATH = '/contact';

const MAX_BODY_BYTES = 16 * 1024;

const FIELDS = ['name', 'email', 'message', 'lang', 'website', 'token'];
const LANGUAGES = ['en', 'es'];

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

// Long, because the Function and its database both start from zero.
const FUNCTION_TIMEOUT_MS = 25_000;

// Headers such as User-Agent can be many kilobytes long.
const MAX_CLIENT_VALUE_LENGTH = 512;

export default {
  async fetch(request, env) {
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
  },
};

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

  const ip = request.headers.get('CF-Connecting-IP');
  const { success: withinLimit } = await env.RATE_LIMITER.limit({ key: visitorOf(ip) });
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

  // The Function checks this again. Checking it here too means that a typo does
  // not use up the token, which is valid only once.
  const message = {
    name: input.name.trim(),
    email: input.email.trim(),
    message: input.message.trim(),
    lang: input.lang,
  };
  const wrongValue = findInvalid(message);
  if (wrongValue.length > 0) return invalid(wrongValue);

  const refusal = await checkChallenge(input.token, ip, env);
  if (refusal) return refusal;

  return forward({ id: crypto.randomUUID(), ...message, client: describeClient(request, ip) }, env);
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

/**
 * Who counts as one visitor for the rate limit: an IPv4 address, or the first
 * half (/64) of an IPv6 one, because the visitor can change the other half at
 * will. Anything else shares one key. The Function counts addresses the same way.
 */
function visitorOf(ip) {
  if (/^\d+(\.\d+){3}$/.test(ip)) return ip;
  if (!/^[\da-f:.]+$/i.test(ip) || !URL.canParse(`http://[${ip}]`)) return 'unknown';

  // The URL parser gives every IPv6 address its short form, such as 2001:db8::1.
  const [start, end] = new URL(`http://[${ip}]`).hostname.slice(1, -1).split('::');
  const left = start.split(':').filter(Boolean);
  const right = end?.split(':').filter(Boolean) ?? [];
  const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];

  // ::ffff:cb00:7107 is 203.0.113.7: an IPv4 address written as IPv6.
  if (groups.slice(0, 6).join(':') === '0:0:0:0:0:ffff') {
    return groups.slice(6).map((group) => parseInt(group, 16)).flatMap((n) => [n >> 8, n & 255]).join('.');
  }
  return `${groups.slice(0, 4).join(':')}::/64`;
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

function findInvalid({ name, email, message, lang }) {
  const valid = {
    name: name.length >= 1 && name.length <= 100,
    // Loose on purpose: only a delivery proves that an address works.
    email: email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    message: message.length >= 10 && message.length <= 5000,
    lang: LANGUAGES.includes(lang),
  };
  return Object.keys(valid).filter((field) => !valid[field]);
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

/** What Cloudflare knows about the visitor, for the audit. Any value can be null. */
function describeClient(request, ip) {
  const cf = request.cf ?? {};
  const header = (name) => request.headers.get(name)?.slice(0, MAX_CLIENT_VALUE_LENGTH) ?? null;
  return {
    ip,
    userAgent: header('User-Agent'),
    country: cf.country ?? null,
    region: cf.region ?? null,
    city: cf.city ?? null,
    timezone: cf.timezone ?? null,
    asn: cf.asn ?? null,
    asOrganization: cf.asOrganization ?? null,
    acceptLanguage: header('Accept-Language'),
    referer: header('Referer'),
    rayId: header('CF-Ray'),
    tlsVersion: cf.tlsVersion ?? null,
    httpProtocol: cf.httpProtocol ?? null,
  };
}

async function forward(payload, env) {
  const { id } = payload;
  let status;
  let reply;
  try {
    const response = await fetch(`${env.FUNCTION_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-gateway-secret': env.GATEWAY_SECRET },
      body: JSON.stringify(payload),
      redirect: 'manual', // following one could send the secret somewhere else
      signal: AbortSignal.timeout(FUNCTION_TIMEOUT_MS),
    });
    status = response.status;
    if (status === 400) reply = await response.json().catch(() => null);
  } catch (error) {
    console.error('Function failed:', error.name, id);
    return unavailable();
  }

  // The id is random and finds the message in the audit without naming anyone.
  console.log('Function answered', status, id);
  if (status === 202) return accepted();
  if (status === 400) return invalid(FIELDS.filter((field) => reply?.fields?.includes?.(field)));
  if (status === 429) return tooMany();
  return unavailable();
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
