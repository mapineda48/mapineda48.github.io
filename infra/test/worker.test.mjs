// node --test --import ./infra/test/html-modules.mjs infra/test/worker.test.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, test } from 'node:test';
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

const realFetch = globalThis.fetch;
const realError = console.error;
let calls;
let logs;

beforeEach(() => {
  calls = [];
  logs = [];
  console.error = (...args) => logs.push(args.join(' '));
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

/** Send a request through the Worker with a fake Azure behind it. */
async function get(path, { origin = () => new Response('data'), env = ENV, ...init } = {}) {
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    return origin();
  };
  const response = await worker.fetch(new Request(`https://cdn.example.com${path}`, init), env);
  const text = await response.clone().text();
  const seen = JSON.stringify([...response.headers]) + text + logs.join('\n');
  for (const secret of [ACCOUNT, KEY, 'windows.net', 'sig=', 'x-ms-']) {
    assert.ok(!seen.includes(secret), `response or logs leak "${secret}"`);
  }
  return { status: response.status, headers: response.headers, text };
}

test('serves a blob with our cache policy and only allowlisted headers', async () => {
  const r = await get('/public/img/a.png', {
    origin: () =>
      new Response('png', {
        headers: { 'Content-Type': 'image/png', ETag: '"1"', Server: 'Blob', 'x-ms-request-id': 'x' },
      }),
  });
  assert.equal(r.status, 200);
  assert.equal(r.text, 'png');
  assert.equal(r.headers.get('Content-Type'), 'image/png');
  assert.equal(r.headers.get('Cache-Control'), 'public, max-age=3600, s-maxage=86400');
  assert.equal(r.headers.get('Server'), null);
  assert.equal(calls[0].url.pathname, '/public/img/a.png');
});

test('signs the decoded path and sends it encoded once', async () => {
  await get('/public/mi%20foto%20%C3%B1.png');
  const { url } = calls[0];
  assert.equal(url.pathname, '/public/mi%20foto%20%C3%B1.png');
  const q = url.searchParams;
  const expected = createHmac('sha256', Buffer.from(KEY, 'base64'))
    .update(
      [q.get('sp'), q.get('st'), q.get('se'), `/blob/${ACCOUNT}/public/mi foto ñ.png`, '', '',
        q.get('spr'), q.get('sv'), q.get('sr'), '', '', '', '', '', '', ''].join('\n'),
    )
    .digest('base64');
  assert.equal(q.get('sig'), expected);
  assert.equal(q.get('sp'), 'r');
});

test('passes a 304 through without a body', async () => {
  const r = await get('/public/a.png', {
    headers: { 'If-None-Match': '"1"' },
    origin: () => new Response(null, { status: 304, headers: { ETag: '"1"' } }),
  });
  assert.equal(r.status, 304);
  assert.equal(r.headers.get('ETag'), '"1"');
  assert.equal(calls[0].headers.get('If-None-Match'), '"1"');
});

test('passes ranges through', async () => {
  const r = await get('/public/v.mp4', {
    headers: { Range: 'bytes=0-1' },
    origin: () => new Response('ab', { status: 206, headers: { 'Content-Range': 'bytes 0-1/9' } }),
  });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 0-1/9');
  assert.equal(calls[0].headers.get('Range'), 'bytes=0-1');
});

test('a missing blob is a short-lived 404', async () => {
  const r = await get('/public/nope', { origin: () => new Response('BlobNotFound', { status: 404 }) });
  assert.equal(r.status, 404);
  assert.equal(r.headers.get('Cache-Control'), 'public, max-age=60');
  assert.match(r.text, /404/);
});

for (const status of [302, 403, 409, 500, 503]) {
  test(`an origin ${status} becomes an uncached 502`, async () => {
    const r = await get('/public/a', {
      origin: () =>
        new Response(null, { status, headers: { Location: `https://${ACCOUNT}.blob.core.windows.net/` } }),
    });
    assert.equal(r.status, 502);
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal(r.headers.get('Location'), null);
  });
}

test('a network error does not expose or log the signed URL', async () => {
  const r = await get('/public/a', {
    origin: () => {
      throw new TypeError(`failed: https://${ACCOUNT}.blob.core.windows.net/public/a?sig=abc`);
    },
  });
  assert.equal(r.status, 502);
  assert.equal(logs.length, 1);
});

for (const [path, status] of [
  ['/', 400],
  ['/public', 400],
  ['/public/%E0%A4%A', 400],
  ['/public/..%2Fdata-x%2Ff', 400],
  ['/public/a%5Cb', 400],
  ['/public/%2e%2e/data-x/f', 403],
  ['/data-x/f', 403],
  ['/$logs/f', 403],
  ['/Public/f', 403],
]) {
  test(`${path} is refused with ${status} and never reaches Azure`, async () => {
    const r = await get(path);
    assert.equal(r.status, status);
    assert.equal(calls.length, 0);
  });
}

test('query strings are dropped with a redirect', async () => {
  const r = await get('/public/a.png?comp=list&v=2');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('Location'), 'https://cdn.example.com/public/a.png');
  assert.equal(calls.length, 0);
});

test('HEAD has no body and other methods are refused', async () => {
  assert.equal((await get('/public/a', { method: 'HEAD' })).text, '');
  assert.equal(calls[0].method, 'HEAD');
  const post = await get('/public/a', { method: 'POST', body: 'x' });
  assert.equal(post.status, 405);
  assert.equal(calls.length, 1);
});

test('missing bindings give a generic 500', async () => {
  const r = await get('/public/a', { env: {} });
  assert.equal(r.status, 500);
  assert.equal(calls.length, 0);
});
