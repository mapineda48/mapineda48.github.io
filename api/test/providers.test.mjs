// The real Neon and Resend clients against a local server, to check what goes over the wire.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { neonConfig } from '@neondatabase/serverless';
import { neonDatabase } from '../src/database.ts';
import { resendMailer } from '../src/mailer.ts';

const contact = {
  id: '3f0c7b0e-5d0a-4c57-9a43-0d7a4f1f6c11', name: 'Ana', email: 'ana@example.com', message: 'Hello, how are you?', lang: 'en',
  client: { ip: '203.0.113.7', asn: 1234 },
};
const never = new AbortController().signal;
let server, requests, answer, database, mailer;

before(async () => {
  server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push({ url: request.url, headers: request.headers, body: JSON.parse(body) });
    if (!answer) return; // Never responds.
    response.statusCode = answer.status;
    response.end(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  process.env.RESEND_BASE_URL = url;
  neonConfig.fetchEndpoint = `${url}/sql`;
  database = neonDatabase('postgresql://app_writer:password@db.example.com/neondb');
  mailer = resendMailer({ apiKey: 're_test', from: 'Web <web@example.com>', to: 'owner@example.com' });
});
beforeEach(() => { requests = []; });
after(() => { server.closeAllConnections(); server.close(); });

test('Resend gets a plain text email that can be retried and answered', async () => {
  answer = { status: 200, body: { id: 'email-1' } };
  assert.deepEqual(await mailer.send(contact, true, never), { kind: 'sent', providerId: 'email-1', detail: null });
  const [{ url, headers, body }] = requests;
  assert.equal(url, '/emails');
  assert.equal(headers['idempotency-key'], `contact/${contact.id}`);
  assert.deepEqual(Object.keys(body).sort(), ['from', 'reply_to', 'subject', 'tags', 'text', 'to']);
  assert.deepEqual([body.from, body.to, body.reply_to], ['Web <web@example.com>', 'owner@example.com', 'ana@example.com']);
  assert.deepEqual(body.tags, [{ name: 'source', value: 'contact' }]);
  assert.match(body.text, /^This is the last email of the day/);
});

test('a Resend error becomes a short code', async () => {
  const cases = [
    [422, { name: 'validation_error', message: 'Invalid `to`: owner@example.com', statusCode: 422 }, 'validation_error'],
    [500, { name: 'Bad thing for ana@example.com' }, 'unknown'],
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
  assert.deepEqual(await mailer.send(contact, false, AbortSignal.timeout(100)), { kind: 'failed', providerId: null, detail: 'timeout' });
  await assert.rejects(database.countRecent(contact, AbortSignal.timeout(100)));
});

test('Neon gets the values as parameters, never inside the SQL', async () => {
  answer = {
    status: 200,
    body: {
      command: 'SELECT', rowCount: 1, rowAsArray: true, rows: [['2', '7']],
      fields: [{ name: 'fromIp', dataTypeID: 23 }, { name: 'total', dataTypeID: 23 }],
    },
  };
  assert.deepEqual({ ...(await database.countRecent(contact, never)) }, { fromIp: 2, total: 7 });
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
  answer = {
    status: 200,
    body: { command: 'SELECT', rowCount: 1, rowAsArray: true, rows: [['4']], fields: [{ name: 'deleted', dataTypeID: 23 }] },
  };
  assert.equal(await database.purgeOld(never), 4);
  const [{ body }] = requests;
  assert.equal(body.query, 'select purge_old_contacts() as deleted');
  assert.deepEqual(body.params, []);
});

test('a missing setting is a failure of that provider, not a crash', async () => {
  await assert.rejects(neonDatabase('').countRecent(contact, never));
  await assert.rejects(resendMailer({ apiKey: '', from: '', to: '' }).send(contact, false, never));
});
