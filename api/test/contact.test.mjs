import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deliver } from '../src/contact.js';
import { composeEmail } from '../src/email.js';

const ID = '3f0c7b0e-5d0a-4c57-9a43-0d7a4f1f6c11';

const valid = () => ({
  id: ID,
  name: 'Ana Pérez',
  email: 'ana@example.com',
  message: 'Hello, I would like to talk.',
  lang: 'es',
  client: {
    ip: '203.0.113.7', userAgent: 'Mozilla/5.0', country: 'CO', region: 'Antioquia', city: 'Medellín',
    timezone: 'America/Bogota', asn: 1234, asOrganization: 'Example ISP', acceptLanguage: 'es-CO',
    referer: 'https://www.mapineda48.com/es/', rayId: '8f0000000000abcd', tlsVersion: 'TLSv1.3', httpProtocol: 'HTTP/3',
  },
});

/** A database, a mailer and a log in memory. `broken` has the error of each call that fails. */
function setup({ stored = [], broken = {} } = {}) {
  const messages = new Map(stored.map((message) => [message.id, message]));
  const state = { messages, events: [], sent: [], last: [], logs: [], calls: [] };

  const call = async (name, run) => {
    state.calls.push(name);
    if (broken[name]) throw broken[name];
    return run();
  };

  const deps = {
    database: {
      countRecent: ({ client }) => call('countRecent', () => {
        const all = [...messages.values()];
        return { fromIp: all.filter((message) => message.client.ip === client.ip).length, total: all.length };
      }),
      saveMessage: (contact) => call('saveMessage', () => void messages.set(contact.id, contact)),
      saveEvent: (id, event) => call('saveEvent', () => void state.events.push({ id, ...event })),
    },
    mailer: {
      send: (contact, last) => call('send', () => {
        state.sent.push(contact);
        state.last.push(last);
        return { kind: 'sent', providerId: `email-for-${contact.id}`, detail: null };
      }),
    },
    takeUncounted: async () => true,
    log: (id, outcome) => state.logs.push({ id, outcome }),
  };

  return { state, deps, send: () => deliver(valid(), deps) };
}

const stored = (count, ip) =>
  Array.from({ length: count }, (_, n) => ({ id: `other-${n}`, client: { ip: ip ?? `198.51.100.${n}` } }));

test('accepts a message: stored, sent and recorded', async () => {
  const { send, state } = setup();
  assert.equal(await send(), 'accepted');
  assert.deepEqual(state.calls, ['countRecent', 'saveMessage', 'send', 'saveEvent']);
  assert.deepEqual(state.messages.get(ID), valid());
  assert.deepEqual(state.sent, [valid()]);
  assert.deepEqual(state.events, [{ id: ID, kind: 'sent', providerId: `email-for-${ID}`, detail: null }]);
  assert.deepEqual(state.logs, [{ id: ID, outcome: 'sent' }]);
});

test('allows 5 messages per IP and hour', async () => {
  const ip = valid().client.ip;
  assert.equal(await setup({ stored: stored(4, ip) }).send(), 'accepted');
  const { send, state } = setup({ stored: stored(5, ip) });
  assert.equal(await send(), 'rate');
  assert.deepEqual([state.calls, state.logs], [['countRecent'], [{ id: ID, outcome: 'rate' }]]);
});

test('sends 50 emails per day, and the last one says so', async () => {
  for (const [count, last] of [[0, false], [48, false], [49, true]]) {
    const { send, state } = setup({ stored: stored(count) });
    assert.equal(await send(), 'accepted');
    assert.deepEqual([state.sent.length, state.last], [1, [last]]);
  }
});

test('after 50 messages in a day it only stores them, and answers the same', async () => {
  for (const count of [50, 499]) {
    const { send, state } = setup({ stored: stored(count) });
    assert.equal(await send(), 'accepted');
    assert.deepEqual(state.calls, ['countRecent', 'saveMessage', 'saveEvent']);
    assert.deepEqual(state.messages.get(ID), valid());
    assert.deepEqual(state.events, [{ id: ID, kind: 'held', providerId: null, detail: null }]);
    assert.deepEqual(state.logs, [{ id: ID, outcome: 'held' }]);
  }
});

test('refuses more than 500 messages per day', async () => {
  const { send, state } = setup({ stored: stored(500) });
  assert.equal(await send(), 'rate');
  assert.deepEqual([state.calls, state.messages.size], [['countRecent'], 500]);
});

test('a message that could not be stored is never held: it goes by email', async () => {
  const { send, state } = setup({ stored: stored(50), broken: { saveMessage: new Error('disk full') } });
  assert.equal(await send(), 'accepted');
  assert.deepEqual([state.sent.length, state.last, state.events[0].kind], [1, [false], 'sent']);
});

test('still sends the email when the database is down, and logs it', async () => {
  const down = Object.assign(new Error('postgresql://user:password@host ana@example.com'), { code: '57P01' });
  const { send, state } = setup({ broken: { countRecent: down, saveMessage: new Error('fetch failed'), saveEvent: down } });
  assert.equal(await send(), 'accepted');
  assert.equal(state.sent.length, 1);
  assert.deepEqual(state.logs.map(({ outcome }) => outcome), [
    'limits_unavailable:57P01', 'message_not_saved:unreachable', 'sent', 'event_not_saved:57P01',
  ]);
});

test('an email that the database does not count needs the other limit', async () => {
  const down = new Error('fetch failed');
  // A database that reads but cannot write, a full one for example, would never reach the limit of the day.
  for (const broken of [{ countRecent: down, saveMessage: down }, { countRecent: down }, { saveMessage: down }]) {
    const { send, state, deps } = setup({ broken });
    deps.takeUncounted = async () => false;
    assert.equal(await send(), 'unavailable');
    assert.deepEqual([state.sent.length, state.logs.at(-1)], [0, { id: ID, outcome: 'uncounted_limit' }]);
  }
});

test('the emails that the database counts do not use up the others', async () => {
  const { send, deps } = setup();
  deps.takeUncounted = () => assert.fail('it was counted');
  assert.equal(await send(), 'accepted');
});

test('answers 502 when the email fails, and the message stays in the audit', async () => {
  const { send, state, deps } = setup();
  deps.mailer.send = async () => ({ kind: 'failed', providerId: null, detail: 'rate_limit_exceeded' });
  assert.equal(await send(), 'unavailable');
  assert.ok(state.messages.has(ID));
  assert.deepEqual(state.events, [{ id: ID, kind: 'failed', providerId: null, detail: 'rate_limit_exceeded' }]);
  assert.deepEqual(state.logs, [{ id: ID, outcome: 'failed:rate_limit_exceeded' }]);
});

test('answers 502 when everything is down', async () => {
  const error = new Error('down');
  const { send } = setup({ broken: { countRecent: error, saveMessage: error, send: error, saveEvent: error } });
  assert.equal(await send(), 'unavailable');
});

test('no log ever carries personal data or a raw error', async () => {
  const { client, ...form } = valid();
  const raw = Object.assign(new Error(JSON.stringify(valid())), { code: form.email, detail: form.name });
  const names = ['countRecent', 'saveMessage', 'send', 'saveEvent'];
  const logs = [];
  for (const broken of [{}, ...names.map((name) => ({ [name]: raw })), Object.fromEntries(names.map((name) => [name, raw]))]) {
    const { send, state } = setup({ broken });
    await send();
    logs.push(...state.logs);
  }
  for (const limited of [setup({ stored: stored(5, client.ip) }), setup({ stored: stored(50) }), setup({ broken: { countRecent: raw } })]) {
    limited.deps.takeUncounted = async () => false;
    await limited.send();
    logs.push(...limited.state.logs);
  }

  assert.ok(logs.length > 10);
  for (const log of logs) {
    assert.deepEqual(Object.keys(log), ['id', 'outcome']);
    assert.equal(log.id, ID);
    assert.match(log.outcome, /^[a-z_]+(:[a-z_]+)?$/);
  }
});

test('the email is plain text: first who wrote it, then the message', () => {
  const { subject, text, ...rest } = composeEmail(valid(), false);
  assert.deepEqual(rest, {});
  assert.equal(subject, '[mapineda48.com] Message from Ana Pérez');
  assert.equal(text, `From: Ana Pérez <ana@example.com>
Language: es | es-CO
Place: Medellín, Antioquia, CO | America/Bogota
Network: 203.0.113.7 | Example ISP (AS1234)
Browser: Mozilla/5.0
Referer: https://www.mapineda48.com/es/
Id: ${ID} | ray 8f0000000000abcd

---

Hello, I would like to talk.
`);
});

test('a message cannot fake what is above the line', () => {
  const fake = composeEmail({ ...valid(), name: 'Bank', email: 'bank@example.com' }, true).text;
  const lines = composeEmail({ ...valid(), message: fake }, true).text.split('\n');
  const line = lines.indexOf('---');
  assert.match(lines[0], /^This is the last email of the day: until midnight UTC, /);
  assert.deepEqual(lines.slice(1, line).map((text) => text.split(':')[0]), ['', 'From', 'Language', 'Place', 'Network', 'Browser', 'Referer', 'Id', '']);
  assert.equal(lines[2], 'From: Ana Pérez <ana@example.com>');
  assert.equal(lines.slice(line + 2).join('\n'), `${fake}\n`);
});

test('the email leaves out what is not known', () => {
  const client = Object.fromEntries(Object.keys(valid().client).map((key) => [key, null]));
  assert.equal(composeEmail({ ...valid(), client }, false).text, `From: Ana Pérez <ana@example.com>
Language: es
Id: ${ID}

---

Hello, I would like to talk.
`);
});
