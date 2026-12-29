// The whole Worker, with fake services behind it.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import worker from '../src/worker.js';

const ORIGIN = 'https://www.example.com';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const NEON = 'https://api.us-east-1.aws.neon.tech/sql';
const RESEND = 'https://api.resend.com/emails';
const ENV = {
  DATABASE_URL: 'postgresql://app_writer:database-password@ep-private-name.us-east-1.aws.neon.tech/neondb',
  RESEND_API_KEY: 're_private_key',
  CONTACT_FROM: 'Web <web@example.com>',
  CONTACT_TO: 'owner@private.test',
  TURNSTILE_SECRET: 'turnstile-secret-value',
  ALLOWED_ORIGIN: ORIGIN,
};

const FORM = {
  name: 'Ada Visitor',
  email: 'ada@visitor.test',
  message: 'A private message.',
  lang: 'es',
  website: '',
  token: 'one-time-token',
};
const HEADERS = {
  Origin: ORIGIN,
  'Content-Type': 'application/json',
  'CF-Connecting-IP': '203.0.113.7',
  'CF-Ray': 'ray-0001',
  'User-Agent': 'VisitorBrowser/1.0',
  'Accept-Language': 'es-CO',
  Referer: `${ORIGIN}/contact-page`,
};
const CF = {
  country: 'CO',
  region: 'Region Name',
  city: 'City Name',
  timezone: 'America/Bogota',
  asn: 64500,
  asOrganization: 'Visitor Telecom',
  tlsVersion: 'TLSv1.3',
  httpProtocol: 'HTTP/3',
};

// None of this may appear in a response or in a log.
const PRIVATE = [
  ...[ENV.DATABASE_URL, 'database-password', 'ep-private-name', 'neon.tech'],
  ...[ENV.RESEND_API_KEY, ENV.CONTACT_TO, ENV.TURNSTILE_SECRET],
  ...[FORM.name, FORM.email, FORM.message, FORM.token],
  ...['203.0.113.7', 'VisitorBrowser', 'es-CO', 'contact-page', 'Region Name', 'City Name', 'Visitor Telecom'],
];
// Worst case for what the other services can say back: everything above.
const LEAK = PRIVATE.join(' ');

const TARGETS = { [SITEVERIFY]: 'verify', [NEON]: 'query', [RESEND]: 'mail' };
const SERVICES = Object.values(TARGETS);
const PASSED = { success: true, action: 'contact', hostname: 'www.example.com', 'error-codes': [] };

const realFetch = globalThis.fetch;
const consoleMethods = Object.keys(console).filter((name) => typeof console[name] === 'function');
let logs;

beforeEach(() => {
  logs = [];
  for (const name of consoleMethods) {
    mock.method(console, name, (...args) => logs.push(args.map(readable).join(' ')));
  }
});
afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
});

/** An Error prints its message, stack and cause in a real log, unlike String(error). */
function readable(value) {
  if (value instanceof Error) return `${value.message} ${value.stack} ${readable(value.cause)}`;
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

const rows = (fromIp, total) => () => Response.json({ rows: [[String(fromIp), String(total)]], leak: LEAK });

/** Send a request with fake services behind the Worker, and look for leaks. */
async function send({
  method = 'POST',
  path = '/contact',
  form = FORM,
  body = JSON.stringify(form),
  headers = {},
  cf = CF,
  allowed = true,
  verify = () => Response.json(PASSED),
  query = rows(0, 0),
  mail = () => Response.json({ id: 'email-1', leak: LEAK }),
  uncounted = true,
} = {}) {
  const calls = { verify: [], query: [], mail: [], limit: [], uncounted: [], waited: [] };
  globalThis.fetch = async (url, options) => {
    const target = TARGETS[url] ?? assert.fail(`unexpected request to ${url}`);
    calls[target].push({ ...options, json: JSON.parse(options.body) });
    return { verify, query, mail }[target]();
  };
  const limiter = (name, success) => ({
    async limit(options) {
      calls[name].push(options);
      return { success };
    },
  });
  const env = { ...ENV, RATE_LIMITER: limiter('limit', allowed), UNCOUNTED_LIMITER: limiter('uncounted', uncounted) };

  const present = Object.entries({ ...HEADERS, ...headers }).filter(([, value]) => value !== null);
  const request = new Request(`https://api.example.com${path}`, {
    method,
    headers: Object.fromEntries(present),
    ...(method === 'POST' && { body, duplex: 'half' }),
  });
  if (cf) Object.defineProperty(request, 'cf', { value: cf });

  const response = await worker.fetch(request, env, { waitUntil: (promise) => calls.waited.push(promise) });
  const text = await response.text();
  const seen = JSON.stringify([...response.headers]) + text + logs.join('\n');
  for (const secret of PRIVATE) {
    assert.ok(!seen.includes(secret), `response or logs leak "${secret}": ${seen}`);
  }
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  return { status: response.status, headers: response.headers, json: text && JSON.parse(text), calls };
}

function assertAnswer(response, status, json) {
  assert.deepEqual([response.status, response.json], [status, json]);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), ORIGIN);
}

function assertNoCalls({ calls }, names = SERVICES) {
  for (const name of names) assert.equal(calls[name].length, 0, `${name} was called`);
}

// --- Accepted ---------------------------------------------------------------

test('202: verifies the token, stores the message and sends it', async () => {
  const form = { ...FORM, name: `  ${FORM.name} `, email: ` ${FORM.email}\n`, message: `\n${FORM.message} `, extra: 'x' };
  const r = await send({ form });
  assertAnswer(r, 202, { ok: true });

  assert.deepEqual(r.calls.limit, [{ key: '203.0.113.7' }]);
  assert.deepEqual(r.calls.uncounted, []);

  assert.equal(r.calls.verify.length, 1);
  assert.equal(r.calls.verify[0].method, 'POST');
  assert.deepEqual(r.calls.verify[0].json, {
    secret: ENV.TURNSTILE_SECRET,
    response: FORM.token,
    remoteip: '203.0.113.7',
  });

  const [count, message, event] = r.calls.query.map(({ json }) => json);
  const [id, ...stored] = message.params;
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(count.params, [id, '203.0.113.7', id]);
  assert.deepEqual(stored, [
    FORM.name, FORM.email, FORM.message, 'es', '203.0.113.7', 'VisitorBrowser/1.0', CF.country, CF.region, CF.city,
    CF.timezone, '64500', CF.asOrganization, 'es-CO', `${ORIGIN}/contact-page`, 'ray-0001', CF.tlsVersion, CF.httpProtocol,
  ]);
  assert.deepEqual(event.params, [id, 'sent', 'email-1', null]);

  assert.equal(r.calls.mail.length, 1);
  const [mail] = r.calls.mail;
  assert.equal(mail.headers.Authorization, `Bearer ${ENV.RESEND_API_KEY}`);
  assert.deepEqual([mail.json.from, mail.json.to, mail.json.reply_to], [ENV.CONTACT_FROM, ENV.CONTACT_TO, FORM.email]);
  assert.ok(mail.json.text.includes(id));

  for (const call of [...r.calls.query, mail]) assert.equal(call.redirect, 'manual');
  assert.deepEqual(logs, [JSON.stringify({ id, outcome: 'sent' })], 'the id is logged, to find the message later');
});

test('each message gets its own id', async () => {
  const ids = [await send(), await send()].map((r) => r.calls.query[1].json.params[0]);
  assert.notEqual(ids[0], ids[1]);
});

test('202: a filled honeypot looks accepted, but nothing is verified or sent', async () => {
  for (const website of ['https://spam.test', ' ']) {
    // The rest of the form can be wrong: a bot should not learn that either.
    const r = await send({ form: { ...FORM, website, email: 'nope' } });
    assertAnswer(r, 202, { ok: true });
    assertNoCalls(r);
  }
});

// --- Method, path and origin ------------------------------------------------

test('the preflight allows only what the form needs', async () => {
  const r = await send({ method: 'OPTIONS' });
  assert.equal(r.status, 204);
  assert.equal(r.json, '');
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.equal(r.headers.get('Access-Control-Allow-Methods'), 'POST');
  assert.equal(r.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  assert.equal(r.headers.get('Access-Control-Allow-Credentials'), null);
  assertNoCalls(r, ['limit', ...SERVICES]);
});

for (const [name, origin] of [
  ['foreign', 'https://evil.test'],
  ['missing', null],
  ['opaque', 'null'],
  ['http', 'http://www.example.com'],
  ['look-alike', 'https://www.example.com.evil.test'],
]) {
  for (const method of ['POST', 'OPTIONS']) {
    test(`${method} with a wrong origin is refused: ${name}`, async () => {
      const r = await send({ method, headers: { Origin: origin } });
      assert.equal(r.status, 403);
      assert.deepEqual(r.json, { error: 'origin' });
      const cors = [...r.headers.keys()].filter((key) => key.startsWith('access-control-'));
      assert.deepEqual(cors, []);
      assertNoCalls(r, ['limit', ...SERVICES]);
    });
  }
}

test('other paths are 404 and other methods are 405', async () => {
  for (const path of ['/', '/contact/', '/api/contact', '/Contact']) {
    const r = await send({ path });
    assertAnswer(r, 404, { error: 'not_found' });
    assertNoCalls(r, ['limit', ...SERVICES]);
  }
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const r = await send({ method });
    assertAnswer(r, 405, { error: 'method' });
    assert.equal(r.headers.get('Allow'), 'OPTIONS, POST');
    assertNoCalls(r, ['limit', ...SERVICES]);
  }
});

// --- Size -------------------------------------------------------------------

/** A JSON body of exactly this many bytes. "ñ" is two bytes but one character. */
function bodyOf(bytes) {
  const empty = JSON.stringify({ ...FORM, extra: '' });
  const missing = bytes - Buffer.byteLength(empty);
  return JSON.stringify({ ...FORM, extra: 'ñ'.repeat(missing >> 1) + 'x'.repeat(missing % 2) });
}

function streamOf(text, onCancel = () => {}) {
  const bytes = Buffer.from(text);
  let at = 0;
  return new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close();
      controller.enqueue(new Uint8Array(bytes.subarray(at, (at += 1000))));
    },
    cancel: onCancel,
  });
}

test('413: over 16 KB with a Content-Length', async () => {
  const body = bodyOf(16 * 1024 + 1);
  const r = await send({ body, headers: { 'Content-Length': String(Buffer.byteLength(body)) } });
  assertAnswer(r, 413, { error: 'too_large' });
  assertNoCalls(r, ['limit', ...SERVICES]);
});

test('413: over 16 KB without a Content-Length, or with a false one', async () => {
  for (const claimed of [null, '10']) {
    let cancelled = false;
    const body = streamOf(bodyOf(200_000), () => (cancelled = true));
    const r = await send({ body, headers: { 'Content-Length': claimed } });
    assertAnswer(r, 413, { error: 'too_large' });
    assert.ok(cancelled, 'the rest of the body is not read');
    assertNoCalls(r, ['limit', ...SERVICES]);
  }
});

test('exactly 16 KB is accepted, also in chunks that split a character', async () => {
  const body = bodyOf(16 * 1024);
  assert.equal(Buffer.byteLength(body), 16 * 1024);
  assertAnswer(await send({ body }), 202, { ok: true });
  assertAnswer(await send({ body: streamOf(body) }), 202, { ok: true });
});

// --- Rate limit -------------------------------------------------------------

test('429: over the rate limit', async () => {
  const r = await send({ allowed: false });
  assertAnswer(r, 429, { error: 'rate' });
  assertNoCalls(r);
});

test('the rate limit counts a whole IPv6 /64 as one visitor, and the audit gets the full address', async () => {
  for (const [ip, key, address] of [
    ['2001:0DB8:1:2:a:b:c:d', '2001:db8:1:2::/64', '2001:db8:1:2:a:b:c:d'],
    ['::ffff:203.0.113.7', '203.0.113.7', '203.0.113.7'],
    ['::1%eth0', 'unknown', null],
    [null, 'unknown', null],
  ]) {
    const r = await send({ headers: { 'CF-Connecting-IP': ip } });
    assert.deepEqual(r.calls.limit, [{ key }], ip);
    assert.equal(r.calls.query[1].json.params[5], address);
    assert.equal(r.calls.verify[0].json.remoteip, ip);
  }
});

test('a malformed request also counts for the rate limit', async () => {
  const r = await send({ body: 'not json', allowed: false });
  assertAnswer(r, 429, { error: 'rate' });
});

// --- Validation -------------------------------------------------------------

test('400: not a JSON object', async () => {
  const badUtf8 = Buffer.concat([Buffer.from('{"name":"'), Buffer.from([0xff]), Buffer.from('"}')]);
  for (const body of ['', '{', FORM.message, 'null', '[]', '"text"', '7', badUtf8]) {
    const r = await send({ body });
    assertAnswer(r, 400, { error: 'invalid', fields: [] });
    assertNoCalls(r);
  }
});

test('400: every field must be a string', async () => {
  for (const field of Object.keys(FORM)) {
    for (const value of [undefined, null, 7, true, [FORM[field]], { toString: 'x' }]) {
      const r = await send({ form: { ...FORM, [field]: value } });
      assertAnswer(r, 400, { error: 'invalid', fields: [field] });
      assertNoCalls(r);
    }
  }
  const all = await send({ form: {} });
  assertAnswer(all, 400, { error: 'invalid', fields: Object.keys(FORM) });
});

for (const [field, wrong, right] of [
  ['name', ['', '   ', 'n'.repeat(101)], ['n', 'n'.repeat(100), ` ${'n'.repeat(100)} `]],
  [
    'email',
    ['', 'a', 'a@b', '@b.test', 'a@.', 'a b@c.test', 'a@b@c.test', 'a@b.test\nBcc: x@y.test', `${'a'.repeat(248)}@b.test`],
    ['a@b.test', 'first.last+tag@sub.domain.test'],
  ],
  ['message', ['', 'too short', '         1         ', 'm'.repeat(5001)], ['ten chars!', 'm'.repeat(5000)]],
  ['lang', ['', 'fr', 'EN', 'constructor'], ['en', 'es']],
]) {
  test(`400: ${field} is checked before the token is used`, async () => {
    for (const value of wrong) {
      const r = await send({ form: { ...FORM, [field]: value } });
      assertAnswer(r, 400, { error: 'invalid', fields: [field] });
      assertNoCalls(r);
    }
    for (const value of right) {
      assertAnswer(await send({ form: { ...FORM, [field]: value } }), 202, { ok: true });
    }
  });
}

test('400: lists every wrong field', async () => {
  const r = await send({ form: { ...FORM, name: '', email: 'x', message: '', lang: 'xx' } });
  assertAnswer(r, 400, { error: 'invalid', fields: ['name', 'email', 'message', 'lang'] });
});

// --- Turnstile --------------------------------------------------------------

for (const [name, result] of [
  ['refused', { success: false, 'error-codes': ['invalid-input-response'] }],
  ['expired or used', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
  ['refused without a reason', { success: false }],
  ['for another action', { ...PASSED, action: 'login' }],
  ['without an action', { ...PASSED, action: undefined }],
  ['for another hostname', { ...PASSED, hostname: 'evil.test' }],
  ['without a hostname', { ...PASSED, hostname: undefined }],
]) {
  test(`403: the token is ${name}`, async () => {
    const r = await send({ verify: () => Response.json({ ...result, detail: LEAK }) });
    assertAnswer(r, 403, { error: 'challenge' });
    assertNoCalls(r, ['query', 'mail']);
  });
}

test('403: an empty or oversized token is refused without asking Turnstile', async () => {
  for (const token of ['', 't'.repeat(2049)]) {
    const r = await send({ form: { ...FORM, token } });
    assertAnswer(r, 403, { error: 'challenge' });
    assertNoCalls(r);
  }
  assertAnswer(await send({ form: { ...FORM, token: 't'.repeat(2048) } }), 202, { ok: true });
});

const down = {
  'is unreachable': () => {
    throw new TypeError(`fetch failed: ${LEAK}`, { cause: new Error(LEAK) });
  },
  'times out': () => {
    throw new DOMException(LEAK, 'TimeoutError');
  },
};

for (const [name, verify] of Object.entries({
  ...down,
  'answers with an error page': () => new Response(`<h1>${LEAK}</h1>`, { status: 503 }),
  'answers null': () => Response.json(null, { status: 500 }),
  'answers without a verdict': () => Response.json({ ...PASSED, success: LEAK }),
  'has an internal error': () =>
    Response.json({ success: false, 'error-codes': ['internal-error'], detail: LEAK }),
  'does not know our secret': () =>
    Response.json({ success: false, 'error-codes': ['invalid-input-secret', LEAK] }),
})) {
  test(`502: Turnstile ${name}`, async () => {
    const r = await send({ verify });
    assertAnswer(r, 502, { error: 'unavailable' });
    assertNoCalls(r, ['query', 'mail']);
    assert.ok(logs.length > 0, 'the failure is logged');
  });
}

// --- Database and email -----------------------------------------------------

test('429: the database has too many messages of this visitor, or of the day', async () => {
  for (const query of [rows(5, 5), rows(0, 500)]) {
    const r = await send({ query });
    assertAnswer(r, 429, { error: 'rate' });
    assert.equal(r.calls.query.length, 1);
    assertNoCalls(r, ['mail']);
  }
});

test('202: after 50 messages in a day it is only stored', async () => {
  const r = await send({ query: rows(0, 50) });
  assertAnswer(r, 202, { ok: true });
  assertNoCalls(r, ['mail']);
  assert.equal(r.calls.query[2].json.params[1], 'held');
});

const broken = {
  ...down,
  'answers with an error page': () => new Response(`<h1>${LEAK}</h1>`, { status: 503 }),
  'refuses with a reason': () => Response.json({ message: LEAK, name: LEAK, code: LEAK }, { status: 400 }),
  redirects: () => new Response(LEAK, { status: 307, headers: { Location: 'https://evil.test/' } }),
};

for (const [name, answer] of Object.entries(broken)) {
  test(`202: the database ${name}, and the email is sent`, async () => {
    const r = await send({ query: answer });
    assertAnswer(r, 202, { ok: true });
    assert.equal(r.calls.mail.length, 1);
    assert.deepEqual(r.calls.uncounted, [{ key: 'email' }]);
    assert.equal(logs.length, 4, 'each failure is logged');
  });

  test(`502: the email service ${name}, and the message stays in the audit`, async () => {
    const r = await send({ mail: answer });
    assertAnswer(r, 502, { error: 'unavailable' });
    assert.equal(r.calls.mail.length, 1, 'no retry');
    assert.equal(r.calls.query[2].json.params[1], 'failed');
    assert.equal(logs.length, 1);
  });
}

test('502: the database is down and the other limit is used up', async () => {
  const r = await send({ query: down['is unreachable'], uncounted: false });
  assertAnswer(r, 502, { error: 'unavailable' });
  assertNoCalls(r, ['mail']);
});

// --- Time -------------------------------------------------------------------

test('the work goes on if the visitor leaves', async () => {
  const r = await send();
  assert.equal(r.calls.waited.length, 1);
  assert.equal((await r.calls.waited[0]).status, 202, 'it waits for the whole answer');
});

test('all the waits together are under 30 seconds', async () => {
  const waits = [];
  mock.method(AbortSignal, 'timeout', (ms) => {
    waits.push(ms);
    return `signal ${ms}`;
  });
  // Turnstile answers in the last moment, and nothing else does.
  const r = await send({ query: down['times out'], mail: down['times out'] });
  assertAnswer(r, 502, { error: 'unavailable' });
  const requests = [...r.calls.verify, ...r.calls.query, ...r.calls.mail];
  assert.deepEqual(requests.map(({ signal }) => signal).sort(), waits.map((ms) => `signal ${ms}`).sort());
  assert.equal(waits.length, 5);
  const total = waits.reduce((sum, ms) => sum + ms);
  assert.ok(total < 30_000, `${total} ms`);
});

// --- Purge ------------------------------------------------------------------

test('the daily run deletes the old messages', async () => {
  globalThis.fetch = async () => Response.json({ rows: [['4']] });
  await worker.scheduled({}, ENV);
  assert.deepEqual(logs, ['{"id":null,"outcome":"purged:4"}']);
});

test('a daily run that fails says so, without the original error', async () => {
  for (const answer of Object.values(broken)) {
    logs = [];
    globalThis.fetch = async () => answer();
    const error = await worker.scheduled({}, ENV).then(() => assert.fail('it did not fail'), (thrown) => thrown);
    assert.deepEqual(logs, ['{"id":null,"outcome":"purge_failed:unreachable"}']);
    const seen = readable(error) + logs.join();
    for (const secret of PRIVATE) assert.ok(!seen.includes(secret), `the failure leaks "${secret}"`);
  }
});

// --- Our own faults ---------------------------------------------------------

test('502: a broken binding is not explained to the visitor', async () => {
  const fails = {
    limit() {
      throw new Error(LEAK);
    },
  };
  for (const RATE_LIMITER of [undefined, fails]) {
    const request = new Request('https://api.example.com/contact', {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(FORM),
    });
    const response = await worker.fetch(request, { ...ENV, RATE_LIMITER }, { waitUntil() {} });
    const text = await response.text();
    assert.equal(response.status, 502);
    assert.equal(text, '{"error":"unavailable"}');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(logs.length, 1);
    for (const secret of PRIVATE) assert.ok(!logs.join().includes(secret));
    logs.length = 0;
  }
});

test('without ALLOWED_ORIGIN nobody gets in', async () => {
  const request = new Request('https://api.example.com/contact', { method: 'POST', body: '{}' });
  const response = await worker.fetch(request, { ...ENV, ALLOWED_ORIGIN: undefined }, { waitUntil() {} });
  assert.equal(response.status, 403);
});
