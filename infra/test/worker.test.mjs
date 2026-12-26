// node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, test } from 'node:test';
import { inspect } from 'node:util';
import worker from '../worker.js';

const ACCOUNT = 'exampleaccount';
const KEY = Buffer.alloc(64, 7).toString('base64');
const ENV = {
  AZ_STORAGE_ACCOUNT: ACCOUNT,
  AZ_STORAGE_ACCOUNT_KEY: KEY,
  AZ_SAS_TTL_SECONDS: '120',
  AZ_EDGE_TTL_SECONDS: '86400',
  AZ_BROWSER_TTL_SECONDS: '3600',
};
const HOST = 'https://cdn.example.com';

const realFetch = globalThis.fetch;
const realConsole = { ...console };
let calls;
let logs;

beforeEach(() => {
  calls = [];
  logs = [];
  // Every method, so a leak through console.log or console.table counts too.
  for (const name of Object.keys(realConsole)) {
    if (typeof realConsole[name] !== 'function') continue;
    console[name] = (...args) =>
      logs.push(args.map((a) => (typeof a === 'string' ? a : inspect(a, { depth: 9 }))).join(' '));
  }
});
afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(console, realConsole);
});

/** Send a request through the Worker with a fake Azure behind it. */
async function send(request, { origin = () => new Response('data'), env = ENV } = {}) {
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    return origin(new URL(url));
  };
  const response = await worker.fetch(request, env);
  const text = await response.clone().text();

  const signatures = calls.map((call) => call.url.searchParams.get('sig'));
  const seen = [response.statusText, inspect([...response.headers]), text, ...logs].join('\n');
  for (const secret of [ACCOUNT, KEY, 'windows.net', 'sig=', 'x-ms-', '/blob/', ...signatures]) {
    assert.ok(!seen.includes(secret), `response or logs leak "${secret}"`);
  }
  for (const call of calls) {
    assert.equal(call.redirect, 'manual');
    assert.ok(call.signal instanceof AbortSignal, 'the request to Azure has no timeout');
  }
  return { status: response.status, headers: response.headers, text };
}

function get(path, { origin, env, ...init } = {}) {
  return send(new Request(HOST + path, init), { origin, env });
}

/** An error as Azure sends it: it names the account and shows what was signed. */
function azureError(status, code, extraHeaders = {}) {
  return (url) => {
    const q = url.searchParams;
    const signed = [q.get('sp'), q.get('st'), q.get('se'), `/blob/${ACCOUNT}${url.pathname}`].join('\n');
    return new Response(
      `<?xml version="1.0"?><Error><Code>${code}</Code><Message>${url.href}</Message>` +
        `<AuthenticationErrorDetail>Signature did not match. String to sign used was ${signed}` +
        '</AuthenticationErrorDetail></Error>',
      {
        status,
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=86400',
          Location: url.href,
          Server: 'Windows-Azure-Blob/1.0',
          'x-ms-error-code': code,
          'x-ms-copy-source': url.href,
          ...extraHeaders,
        },
      },
    );
  };
}

/** Every error with a page: our HTML, nosniff and the cache policy given. */
function assertErrorPage(r, status, cacheControl = 'no-store') {
  assert.equal(r.status, status);
  assert.equal(r.headers.get('Cache-Control'), cacheControl);
  assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(r.headers.get('Content-Type'), 'text/html; charset=utf-8');
  assert.equal(r.headers.get('Location'), null);
  assert.match(r.text, /<!doctype html>/i);
}

test('serves a blob with our cache policy and only allowlisted headers', async () => {
  const r = await get('/public/img/a.png', {
    origin: () =>
      new Response('png', {
        headers: {
          'Content-Type': 'image/png',
          ETag: '"1"',
          'Cache-Control': 'no-cache',
          Server: 'Blob',
          'x-ms-request-id': 'x',
        },
      }),
  });
  assert.equal(r.status, 200);
  assert.equal(r.text, 'png');
  assert.deepEqual(Object.fromEntries(r.headers), {
    'cache-control': 'public, max-age=3600, s-maxage=86400',
    'content-type': 'image/png',
    etag: '"1"',
    'x-content-type-options': 'nosniff',
  });
  assert.equal(calls[0].url.origin, `https://${ACCOUNT}.blob.core.windows.net`);
  assert.equal(calls[0].url.pathname, '/public/img/a.png');
});

test('signs the decoded path and sends it encoded once', async () => {
  await get('/public/my%20photo%20%C3%B1.png');
  const { url } = calls[0];
  assert.equal(url.pathname, '/public/my%20photo%20%C3%B1.png');
  const q = url.searchParams;
  const expected = createHmac('sha256', Buffer.from(KEY, 'base64'))
    .update(
      [q.get('sp'), q.get('st'), q.get('se'), `/blob/${ACCOUNT}/public/my photo ñ.png`, '', '',
        q.get('spr'), q.get('sv'), q.get('sr'), '', '', '', '', '', '', ''].join('\n'),
    )
    .digest('base64');
  assert.equal(q.get('sig'), expected);
});

test('the SAS is read-only, for one blob, over HTTPS and short-lived', async () => {
  const before = Date.now();
  await get('/public/a.png');
  const after = Date.now();
  const q = calls[0].url.searchParams;
  assert.deepEqual([...q.keys()].sort(), ['se', 'sig', 'sp', 'spr', 'sr', 'st', 'sv']);
  assert.equal(q.get('sp'), 'r');
  assert.equal(q.get('sr'), 'b');
  assert.equal(q.get('spr'), 'https');

  const st = Date.parse(q.get('st'));
  const se = Date.parse(q.get('se'));
  assert.equal(se - st, (120 + 120) * 1000, 'the TTL plus two minutes of clock skew');
  // Azure times have no milliseconds, so allow for the rounding.
  assert.ok(se > before + 118_000 && se <= after + 120_000, 'expires when the TTL ends');
});

test('Azure gets the range and validator headers and nothing else from the client', async () => {
  const forwarded = {
    'if-modified-since': 'Wed, 21 Oct 2026 07:28:00 GMT',
    'if-none-match': '"1"',
    'if-range': '"1"',
    range: 'bytes=0-1',
  };
  const request = new Request(`${HOST}/public/a.png`, {
    headers: {
      ...forwarded,
      Authorization: 'Bearer client-token',
      Cookie: 'session=client-cookie',
      Origin: 'https://other.example.com',
      'User-Agent': 'client',
      'X-Forwarded-For': '192.0.2.1',
      'x-ms-version': '2015-02-21',
    },
  });
  // Without this the test would pass if Node dropped them by itself.
  assert.equal(request.headers.get('Authorization'), 'Bearer client-token');
  assert.equal(request.headers.get('Cookie'), 'session=client-cookie');

  await send(request);
  assert.deepEqual(Object.fromEntries(new Headers(calls[0].headers)), forwarded);
  assert.deepEqual(Object.keys(calls[0]).sort(), ['headers', 'method', 'redirect', 'signal', 'url']);

  await get('/public/a.png');
  assert.deepEqual([...new Headers(calls[1].headers)], []);
});

test('passes a 304 through without a body', async () => {
  const r = await get('/public/a.png', {
    headers: { 'If-None-Match': '"1"' },
    origin: () => new Response(null, { status: 304, headers: { ETag: '"1"' } }),
  });
  assert.equal(r.status, 304);
  assert.equal(r.headers.get('ETag'), '"1"');
});

test('passes ranges through', async () => {
  const r = await get('/public/v.mp4', {
    headers: { Range: 'bytes=0-1' },
    origin: () => new Response('ab', { status: 206, headers: { 'Content-Range': 'bytes 0-1/9' } }),
  });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 0-1/9');
});

test('a range outside the blob is an uncached 416 that gives the size', async () => {
  const r = await get('/public/v.mp4', {
    headers: { Range: 'bytes=99-' },
    origin: azureError(416, 'InvalidRange', { 'Content-Range': 'bytes */9' }),
  });
  assert.equal(r.status, 416);
  assert.equal(r.text, '');
  assert.deepEqual(Object.fromEntries(r.headers), {
    'cache-control': 'no-store',
    'content-range': 'bytes */9',
  });
});

test('a missing blob is a short-lived 404', async () => {
  const r = await get('/public/nope', { origin: azureError(404, 'BlobNotFound') });
  assertErrorPage(r, 404, 'public, max-age=60');
  assert.match(r.text, /404/);
});

test('an origin 400 is the fault of the request, not a 502', async () => {
  const r = await get('/public/a', { origin: azureError(400, 'InvalidUri') });
  assertErrorPage(r, 400);
});

for (const status of [302, 401, 403, 409, 429, 500, 503]) {
  test(`an origin ${status} becomes an uncached 502`, async () => {
    const r = await get('/public/a', { origin: azureError(status, 'SomeErrorCode') });
    assertErrorPage(r, 502);
    // Enough to find the fault: the status and the code Azure gave.
    assert.deepEqual(logs, [`Origin answered ${status} SomeErrorCode`]);
  });
}

test('a network error does not expose or log the signed URL', async () => {
  const r = await get('/public/a', {
    origin: (url) => {
      throw new TypeError(`failed: ${url.href}`);
    },
  });
  assertErrorPage(r, 502);
  assert.deepEqual(logs, ['Origin unreachable: TypeError']);
});

for (const [path, status] of [
  ['/', 400],
  ['/public', 400],
  ['/public/%E0%A4%A', 400],
  ['/public/..%2Fdata-x%2Ff', 400],
  ['/public/a%5Cb', 400],
  ['/public/a%00b', 400],
  ['/public/a%1Fb', 400],
  ['/public/a%C2%81b', 400],
  ['/public/a%0D%0ASet-Cookie:x', 400],
  ['/public?v=1', 400],
  ['/public/a%2Fb?v=1', 400],
  ['/public/%2e%2e/data-x/f', 403],
  ['/data-x/f', 403],
  ['/data-x/f?v=1', 403],
  ['//data-x//f', 403],
  ['/$logs/f', 403],
  ['/Public/f', 403],
]) {
  test(`${path} is refused with ${status} and never reaches Azure`, async () => {
    const r = await get(path);
    assertErrorPage(r, status);
    assert.equal(calls.length, 0);
  });
}

test('a name that no blob can have is a short-lived 404 that never reaches Azure', async () => {
  const long = 'x'.repeat(1024);
  for (const path of [
    '/public/a.png.', '/public/a...', '/public/...', '/public/a%2E', '/public/a%2e%2E', '/public/img./a.png',
    '/public/x/.../a.png', '/public/a./', '//public//a.', '/public/a.?v=1', `/public/${long}x`,
    `/public/${'%C3%B1'.repeat(1025)}`, `/public/${'a/'.repeat(254)}a`,
  ]) {
    for (const request of [rawRequest(HOST + path), new Request(HOST + path)]) {
      assertErrorPage(await send(request), 404, 'public, max-age=60');
    }
  }
  assert.deepEqual([calls, logs], [[], []]);

  for (const path of ['/public/.a', '/public/a..b/c.d', '/public/a.%20', '/public/a%252E', `/public/${long}`, `/public/${'a/'.repeat(253)}a`]) {
    assert.equal((await send(rawRequest(HOST + path))).status, 200, path);
  }
});

// -----------------------------------------------------------------------------
// One URL per blob
// -----------------------------------------------------------------------------

/** The Workers runtime gives request.url as it was sent; Node cleans it first. */
function rawRequest(url) {
  return { method: 'GET', url, headers: new Headers() };
}

for (const [path, canonical] of [
  ['/public/a.png?comp=list&v=2', '/public/a.png'],
  ['/public/a.png?', '/public/a.png'],
  ['//public///img//a.png', '/public/img/a.png'],
  ['/public/a.png/', '/public/a.png'],
  ['/public/./x/../a.png', '/public/a.png'],
  ['/%70ublic/%61.png', '/public/a.png'],
  ['/public/%c3%b1.png', '/public/%C3%B1.png'],
  ['/public/ñ.png', '/public/%C3%B1.png'],
  ['/public/a b"c<d>.png', '/public/a%20b%22c%3Cd%3E.png'],
  ['/public/a|b^c{d}`.png', '/public/a%7Cb%5Ec%7Bd%7D%60.png'],
  // encodeURIComponent leaves these alone
  ["/public/-_.!~*'().png", null],
  ['/public/%2D%5F%2E%21%7E%2A%27%28%29.png', "/public/-_.!~*'().png"],
  // and encodes these, which a URL parser leaves alone
  ['/public/@:+,;=&$.png', '/public/%40%3A%2B%2C%3B%3D%26%24.png'],
  ['/public/%40%3A%2B%2C%3B%3D%26%24.png', null],
  ['/public/50%25.png', null],
  ['/public/%2541.png', null],
  ['/public/a%3Fv=1%23x', '/public/a%3Fv%3D1%23x'],
]) {
  test(`${path} settles on one URL`, async () => {
    let r = await send(rawRequest(HOST + path));
    if (canonical) {
      assert.equal(r.status, 301);
      assert.equal(r.headers.get('Location'), HOST + canonical);
      assert.equal(r.headers.get('Cache-Control'), 'private, max-age=3600');
      assert.equal(calls.length, 0);
      r = await send(rawRequest(r.headers.get('Location')));
    }
    assert.equal(r.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.pathname, canonical ?? path);
  });
}

test('the way the host is written never causes a redirect', async () => {
  for (const host of ['https://cdn.example.com:443', 'http://cdn.example.com:80', 'https://CDN.Example.com']) {
    assert.equal((await send(rawRequest(`${host}/public/a.png`))).status, 200);
  }
});

test('HEAD has no body and other methods are refused', async () => {
  assert.equal((await get('/public/a', { method: 'HEAD' })).text, '');
  assert.equal(calls[0].method, 'HEAD');
  assert.equal((await get('/data-x/f', { method: 'HEAD' })).text, '');
  const post = await get('/public/a', { method: 'POST', body: 'x' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('Allow'), 'GET, HEAD');
  assert.equal(post.headers.get('Cache-Control'), 'no-store');
  assert.equal(calls.length, 1);
});

test('missing or broken bindings give a generic 500', async () => {
  assertErrorPage(await get('/public/a', { env: {} }), 500);
  assertErrorPage(await get('/public/a', { env: { ...ENV, AZ_STORAGE_ACCOUNT_KEY: '%' } }), 500);
  assert.equal(calls.length, 0);
});
