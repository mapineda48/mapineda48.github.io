// What goes over the wire to Neon and Resend.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { neon } from '@neondatabase/serverless';
import { connect, neonDatabase } from '../src/database.js';
import { resendMailer } from '../src/mailer.js';

const contact = {
  id: '3f0c7b0e-5d0a-4c57-9a43-0d7a4f1f6c11', name: 'Ana', email: 'ana@example.com', message: 'Hello, how are you?', lang: 'en',
  client: { ip: '203.0.113.7', asn: 1234 },
};
const never = new AbortController().signal;
const database = neonDatabase('postgresql://app_writer:password@ep-name-123456-pooler.us-east-1.aws.neon.tech/neondb');
const mailer = resendMailer({ apiKey: 're_test', from: 'Web <web@example.com>', to: 'owner@example.com' });

const realFetch = globalThis.fetch;
let requests, answer;

beforeEach(() => {
  requests = [];
  globalThis.fetch = async (url, { body, headers, ...options }) => {
    requests.push({ url: String(url), headers, body: JSON.parse(body), ...options });
    // Without an answer, it never responds.
    if (!answer) return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason)));
    return new Response(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body), { status: answer.status });
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

test('Resend gets a plain text email that can be answered', async () => {
  answer = { status: 200, body: { id: 'email-1' } };
  assert.deepEqual(await mailer.send(contact, true, never), { kind: 'sent', providerId: 'email-1', detail: null });
  const [{ url, method, headers, body }] = requests;
  assert.deepEqual([method, url], ['POST', 'https://api.resend.com/emails']);
  assert.equal(headers.Authorization, 'Bearer re_test');
  assert.equal(headers['Idempotency-Key'], `contact/${contact.id}`);
  assert.ok(headers['User-Agent'], 'Resend refuses a request without it');
  assert.deepEqual(Object.keys(body).sort(), ['from', 'reply_to', 'subject', 'tags', 'text', 'to']);
  assert.deepEqual([body.from, body.to, body.reply_to], ['Web <web@example.com>', 'owner@example.com', 'ana@example.com']);
  assert.deepEqual(body.tags, [{ name: 'source', value: 'contact' }]);
  assert.match(body.text, /^This is the last email of the day/);
});

test('a Resend error becomes a short code', async () => {
  const cases = [
    [422, { name: 'validation_error', message: 'Invalid `to`: owner@example.com', statusCode: 422 }, 'validation_error'],
    [500, { name: 'Bad thing for ana@example.com' }, 'unknown'],
    [500, {}, 'unknown'],
    [500, 'null', 'unknown'],
    [502, '<html>', 'application_error'],
    [200, {}, 'unknown'],
  ];
  for (const [status, body, detail] of cases) {
    answer = { status, body };
    assert.deepEqual(await mailer.send(contact, false, never), { kind: 'failed', providerId: null, detail });
  }
});

test('both stop waiting when the signal says so', async () => {
  answer = null;
  assert.deepEqual(await mailer.send(contact, false, AbortSignal.timeout(10)), { kind: 'failed', providerId: null, detail: 'timeout' });
  await assert.rejects(database.countRecent(contact, AbortSignal.timeout(10)));
});

test('our request to Neon is the one of its own driver', async () => {
  answer = { status: 200, body: { command: 'SELECT', rowCount: 1, rowAsArray: true, rows: [['1', null]], fields: [{ name: 'a', dataTypeID: 23 }, { name: 'b', dataTypeID: 25 }] } };
  for (const url of [
    'postgresql://app_writer:pa%24s@ep-name-123456-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
    'postgresql://app_writer:password@ep-name-123456.eu-central-1.aws.neon.tech/neondb',
  ]) {
    requests = [];
    for (const sql of [neon(url), connect(url, never)]) await sql`select ${1234}::int as a, ${null} as b, ${'ñ'} as c`;
    const [theirs, ours] = requests;
    // The driver adds its name to the connection string.
    const uri = new URL(theirs.headers['Neon-Connection-String']);
    uri.searchParams.delete('application_name');
    theirs.headers['Neon-Connection-String'] = uri.href;
    assert.deepEqual([ours.url, ours.method, ours.headers, ours.body], [theirs.url, theirs.method, theirs.headers, theirs.body]);
  }
});

test('Neon gets the values as parameters, never inside the SQL', async () => {
  answer = { status: 200, body: { rows: [['2', '7']] } };
  assert.deepEqual(await database.countRecent(contact, never), { fromIp: 2, total: 7 });
  // One IPv6 visitor has a whole /64, and a visitor without an address is not anybody else.
  for (const ip of ['2001:db8:1:2::7', null]) await database.countRecent({ ...contact, client: { ip } }, never);
  await database.saveMessage(contact, never);
  await database.saveEvent(contact.id, { kind: 'sent', providerId: 'email-1', detail: null }, never);
  const [count, ipv6, unknown, message, event] = requests.map(({ body }) => body);
  assert.deepEqual(count.params, [contact.id, contact.client.ip, contact.id]);
  assert.deepEqual([ipv6.params[1], unknown.params[1]], ['2001:db8:1:2::7/64', null]);
  assert.equal(message.params.length, 18);
  assert.deepEqual(event.params, [contact.id, 'sent', 'email-1', null]);
  assert.doesNotMatch(message.query, /Ana|example\.com|203\.0/);
});

test('the purge asks the database to apply its own rule', async () => {
  answer = { status: 200, body: { rows: [['4']] } };
  assert.equal(await database.purgeOld(never), 4);
  const [{ body }] = requests;
  assert.deepEqual(body, { query: 'select purge_old_contacts() as deleted', params: [] });
});

test('a SQL error keeps only its code, and any other answer is an error too', async () => {
  answer = { status: 400, body: { message: 'permission denied for ana@example.com', code: '42501' } };
  await assert.rejects(database.purgeOld(never), { message: 'Query refused', code: '42501' });
  answer = { status: 502, body: 'gateway text' };
  await assert.rejects(database.purgeOld(never));
  await assert.rejects(neonDatabase(undefined).purgeOld(never));
});
