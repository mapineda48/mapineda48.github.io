// node --test infra/test/contact-gateway.test.mjs
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import gateway from '../contact-gateway.js';

const ORIGIN = 'https://www.example.com';
const FUNCTION_HOST = 'func-private-name.azurewebsites.net';
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ENV = {
  FUNCTION_URL: `https://${FUNCTION_HOST}`,
  GATEWAY_SECRET: 'gateway-secret-value',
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
  FUNCTION_HOST,
  'azurewebsites',
  ENV.GATEWAY_SECRET,
  ENV.TURNSTILE_SECRET,
  ...[FORM.name, FORM.email, FORM.message, FORM.token],
  ...['203.0.113.7', 'VisitorBrowser', 'es-CO', 'contact-page', 'Region Name', 'City Name', 'Visitor Telecom'],
];
// Worst case for what the other services can say back: everything above.
const LEAK = PRIVATE.join(' ');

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

/** Send a request with fake services behind the gateway, and look for leaks. */
async function send({
  method = 'POST',
  path = '/contact',
  form = FORM,
  body = JSON.stringify(form),
  headers = {},
  cf = CF,
  allowed = true,
  verify = () => Response.json(PASSED),
  receive = () => new Response(LEAK, { status: 202, headers: { Server: LEAK } }),
} = {}) {
  const calls = { verify: [], receive: [], limit: [] };
  globalThis.fetch = async (url, options) => {
    const target = String(url) === SITEVERIFY ? 'verify' : 'receive';
    calls[target].push({ url: String(url), ...options, json: JSON.parse(options.body) });
    return target === 'verify' ? verify() : receive();
  };
  const env = {
    ...ENV,
    RATE_LIMITER: {
      async limit(options) {
        calls.limit.push(options);
        return { success: allowed };
      },
    },
  };

  const present = Object.entries({ ...HEADERS, ...headers }).filter(([, value]) => value !== null);
  const request = new Request(`https://api.example.com${path}`, {
    method,
    headers: Object.fromEntries(present),
    ...(method === 'POST' && { body, duplex: 'half' }),
  });
  if (cf) Object.defineProperty(request, 'cf', { value: cf });

  const response = await gateway.fetch(request, env);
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

function assertNoCalls({ calls }, names = ['verify', 'receive']) {
  for (const name of names) assert.equal(calls[name].length, 0, `${name} was called`);
}

// --- Accepted ---------------------------------------------------------------

test('202: verifies the token and forwards the message with the contract body', async () => {
  const form = { ...FORM, name: `  ${FORM.name} `, email: ` ${FORM.email}\n`, message: `\n${FORM.message} `, extra: 'x' };
  const r = await send({ form });
  assertAnswer(r, 202, { ok: true });

  assert.deepEqual(r.calls.limit, [{ key: '203.0.113.7' }]);

  assert.equal(r.calls.verify.length, 1);
  assert.equal(r.calls.verify[0].method, 'POST');
  assert.deepEqual(r.calls.verify[0].json, {
    secret: ENV.TURNSTILE_SECRET,
    response: FORM.token,
    remoteip: '203.0.113.7',
  });

  assert.equal(r.calls.receive.length, 1);
  const [sent] = r.calls.receive;
  assert.equal(sent.url, `https://${FUNCTION_HOST}/api/contact`);
  assert.equal(sent.method, 'POST');
  assert.equal(sent.redirect, 'manual');
  assert.equal(sent.headers['x-gateway-secret'], ENV.GATEWAY_SECRET);
  assert.equal(sent.headers['Content-Type'], 'application/json');
  const { id, ...rest } = sent.json;
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(rest, {
    name: FORM.name,
    email: FORM.email,
    message: FORM.message,
    lang: 'es',
    client: {
      ip: '203.0.113.7',
      userAgent: 'VisitorBrowser/1.0',
      ...CF,
      acceptLanguage: 'es-CO',
      referer: `${ORIGIN}/contact-page`,
      rayId: 'ray-0001',
    },
  });
  assert.ok(logs.some((line) => line.includes(id)), 'the id is logged, to find the message later');
});

test('each message gets its own id', async () => {
  const ids = [await send(), await send()].map((r) => r.calls.receive[0].json.id);
  assert.notEqual(ids[0], ids[1]);
});

test('missing client details are null and long headers are cut', async () => {
  const absent = { 'User-Agent': null, 'Accept-Language': null, Referer: null, 'CF-Ray': null };
  const bare = await send({ cf: null, headers: absent });
  const { ip, ...others } = bare.calls.receive[0].json.client;
  assert.equal(ip, '203.0.113.7');
  assert.deepEqual(Object.keys(others).sort(), [
    'acceptLanguage', 'asOrganization', 'asn', 'city', 'country', 'httpProtocol',
    'rayId', 'referer', 'region', 'timezone', 'tlsVersion', 'userAgent',
  ]);
  assert.ok(Object.values(others).every((value) => value === null));

  const long = await send({ headers: { 'User-Agent': 'u'.repeat(20_000) } });
  assert.equal(long.calls.receive[0].json.client.userAgent.length, 512);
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
  assertNoCalls(r, ['limit', 'verify', 'receive']);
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
      assertNoCalls(r, ['limit', 'verify', 'receive']);
    });
  }
}

test('other paths are 404 and other methods are 405', async () => {
  for (const path of ['/', '/contact/', '/api/contact', '/Contact']) {
    const r = await send({ path });
    assertAnswer(r, 404, { error: 'not_found' });
    assertNoCalls(r, ['limit', 'verify', 'receive']);
  }
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const r = await send({ method });
    assertAnswer(r, 405, { error: 'method' });
    assert.equal(r.headers.get('Allow'), 'OPTIONS, POST');
    assertNoCalls(r, ['limit', 'verify', 'receive']);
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
  assertNoCalls(r, ['limit', 'verify', 'receive']);
});

test('413: over 16 KB without a Content-Length, or with a false one', async () => {
  for (const claimed of [null, '10']) {
    let cancelled = false;
    const body = streamOf(bodyOf(200_000), () => (cancelled = true));
    const r = await send({ body, headers: { 'Content-Length': claimed } });
    assertAnswer(r, 413, { error: 'too_large' });
    assert.ok(cancelled, 'the rest of the body is not read');
    assertNoCalls(r, ['limit', 'verify', 'receive']);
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

test('the rate limit counts a whole IPv6 /64 as one visitor, and the Function gets the full address', async () => {
  for (const [key, ...addresses] of [
    ['203.0.113.7', '203.0.113.7', '::ffff:203.0.113.7', '::FFFF:cb00:7107', '0:0:0:0:0:ffff:cb00:7107'],
    ['203.0.0.0', '::ffff:203.0.0.0'],
    ['0.0.0.7', '::ffff:0:7'],
    ['2001:db8:1:2::/64', '2001:db8:1:2:a:b:c:d', '2001:db8:1:2::', '2001:0DB8:0001:0002::1', '2001:db8:1:2:0:0:203.0.113.7'],
    ['2001:db8:1:3::/64', '2001:db8:1:3::1'],
    ['2001:db8:0:0::/64', '2001:db8::1', '2001:db8:0:0:1::'],
    ['2001:0:0:1::/64', '2001::1:0:0:0:1', '2001:0:0:1::1'],
    ['0:0:0:0::/64', '::1', '::', '::203.0.113.7'],
    ['0:0:0:1::/64', '::1:0:0:0:0'],
    ['unknown', null, '', 'null', 'x', '203.0.113', '2001:db8', '1:2:3:4:5:6:7:8:9', '::1%eth0', '::1]/[', '::ffff:999.0.113.7'],
  ]) {
    for (const ip of addresses) {
      const r = await send({ headers: { 'CF-Connecting-IP': ip } });
      assert.deepEqual(r.calls.limit, [{ key }], ip);
      assert.equal(r.calls.receive[0].json.client.ip, ip);
      assert.equal(r.calls.verify[0].json.remoteip, ip);
    }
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
    ['a@b.test', 'first.last+tag@sub.domain.test', `${'a'.repeat(247)}@b.test`],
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
    assertNoCalls(r, ['receive']);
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
    assertNoCalls(r, ['receive']);
    assert.ok(logs.length > 0, 'the failure is logged');
  });
}

// --- Function ---------------------------------------------------------------

test('400 from the Function passes through with known fields only', async () => {
  for (const [body, fields] of [
    [JSON.stringify({ error: LEAK, fields: ['email', LEAK, 'name'] }), ['name', 'email']],
    [JSON.stringify({ error: 'invalid' }), []],
    [JSON.stringify({ fields: 7 }), []],
    ['null', []],
    [LEAK, []],
  ]) {
    const r = await send({ receive: () => new Response(body, { status: 400 }) });
    assertAnswer(r, 400, { error: 'invalid', fields });
  }
});

test('429 from the Function passes through', async () => {
  const receive = () => new Response(LEAK, { status: 429, headers: { 'Retry-After': LEAK } });
  assertAnswer(await send({ receive }), 429, { error: 'rate' });
});

for (const status of [200, 204, 301, 307, 401, 403, 404, 413, 500, 502, 503]) {
  test(`502: the Function answers ${status}`, async () => {
    const body = status === 204 ? null : LEAK;
    const headers = { Location: `https://${FUNCTION_HOST}/`, 'Set-Cookie': LEAK };
    const r = await send({ receive: () => new Response(body, { status, headers }) });
    assertAnswer(r, 502, { error: 'unavailable' });
    assert.equal(r.calls.receive.length, 1, 'no retry');
    assert.ok(logs.some((line) => line.includes(String(status))), 'the status is logged');
  });
}

for (const [name, receive] of Object.entries(down)) {
  test(`502: the Function ${name}`, async () => {
    const r = await send({ receive });
    assertAnswer(r, 502, { error: 'unavailable' });
    const { id } = r.calls.receive[0].json;
    assert.ok(logs.some((line) => line.includes(id)), 'the id is logged');
  });
}

test('waits 10 seconds for Turnstile and 25 for the Function', async () => {
  const timeouts = [];
  mock.method(AbortSignal, 'timeout', (ms) => {
    timeouts.push(ms);
    return `signal ${ms}`;
  });
  const r = await send();
  assert.deepEqual(timeouts, [10_000, 25_000]);
  assert.equal(r.calls.verify[0].signal, 'signal 10000');
  assert.equal(r.calls.receive[0].signal, 'signal 25000');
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
    const response = await gateway.fetch(request, { ...ENV, RATE_LIMITER });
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
  const response = await gateway.fetch(request, { ...ENV, ALLOWED_ORIGIN: undefined });
  assert.equal(response.status, 403);
});
