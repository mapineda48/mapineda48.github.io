import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleContact, uncountedEmails } from '../src/contact.ts';
import { composeEmail } from '../src/email.ts';

const SECRET = 'a-secret-only-for-tests';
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

const emailOf = (length) => 'a@'.concat(`${'x'.repeat(60)}.`.repeat(4)).padEnd(length, 'x');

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
    gatewaySecret: SECRET,
    database: {
      countRecent: ({ id, client }) => call('countRecent', () => {
        const all = [...messages.values()];
        const before = messages.has(id) ? all.slice(0, all.findIndex((message) => message.id === id)) : all;
        return { fromIp: before.filter((message) => message.client.ip === client.ip).length, total: before.length };
      }),
      saveMessage: (contact) => call('saveMessage', () => {
        if (!messages.has(contact.id)) messages.set(contact.id, contact);
      }),
      saveEvent: (id, event) => call('saveEvent', () => void state.events.push({ id, ...event })),
    },
    mailer: {
      send: (contact, last) => call('send', () => {
        state.sent.push(contact);
        state.last.push(last);
        return { kind: 'sent', providerId: `email-for-${contact.id}`, detail: null };
      }),
    },
    takeUncounted: uncountedEmails(),
    timeout: () => new AbortController().signal,
    log: (id, outcome) => state.logs.push({ id, outcome }),
  };

  const post = (body = valid(), headers = { 'x-gateway-secret': SECRET }) =>
    handleContact(
      new Request('http://localhost/api/contact', {
        method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
      deps,
    );
  return { state, deps, post };
}

const stored = (count, ip) =>
  Array.from({ length: count }, (_, n) => ({ id: `other-${n}`, client: { ip: ip ?? `198.51.100.${n}` } }));

test('accepts a message: stored, sent and recorded', async () => {
  const { post, state } = setup();
  assert.deepEqual(await post(), { status: 202, jsonBody: { ok: true } });
  assert.deepEqual(state.calls, ['countRecent', 'saveMessage', 'send', 'saveEvent']);
  assert.deepEqual(state.messages.get(ID), valid());
  assert.deepEqual(state.sent, [valid()]);
  assert.deepEqual(state.events, [{ id: ID, kind: 'sent', providerId: `email-for-${ID}`, detail: null }]);
  assert.deepEqual(state.logs, [{ id: ID, outcome: 'sent' }]);
});

test('answers an empty 404 without the right secret, and touches nothing', async () => {
  for (const headers of [{}, { 'x-gateway-secret': '' }, { 'x-gateway-secret': 'wrong' }, { 'x-gateway-secret': `${SECRET} x` }]) {
    const { post, state } = setup();
    assert.deepEqual(await post(valid(), headers), { status: 404 });
    assert.deepEqual([state.calls, state.logs], [[], []]);
  }
});

test('answers 404 to everybody when the secret is not configured', async () => {
  const { post, deps } = setup();
  deps.gatewaySecret = '';
  assert.equal((await post(valid(), { 'x-gateway-secret': '' })).status, 404);
  assert.equal((await post(valid(), {})).status, 404);
});

test('names each field that fails', async () => {
  const cases = [
    ['id', undefined], ['id', 'not-a-uuid'], ['id', `${ID}0`],
    ['name', undefined], ['name', '   '], ['name', 'x'.repeat(101)], ['name', 7],
    ['email', undefined], ['email', 'ana'], ['email', 'ana@localhost'], ['email', 'a b@example.com'],
    ['email', emailOf(255)],
    ['message', undefined], ['message', ' too short '], ['message', 'x'.repeat(5001)],
    ['lang', undefined], ['lang', 'fr'],
  ];
  for (const [field, value] of cases) {
    const { post, state } = setup();
    assert.deepEqual(await post({ ...valid(), [field]: value }), { status: 400, jsonBody: { error: 'invalid', fields: [field] } });
    assert.deepEqual(state.calls, []);
    assert.deepEqual(state.logs, [{ id: null, outcome: 'invalid' }]);
  }
});

test('reports several fields together, and a body that is not an object', async () => {
  const { post } = setup();
  assert.deepEqual((await post({ client: null })).jsonBody.fields, ['id', 'name', 'email', 'message', 'lang']);
  for (const body of ['', '{', 'null', '[]', '"text"']) assert.equal((await post(body)).status, 400);
});

test('accepts the limits of each field, and trims', async () => {
  const { post, state } = setup();
  const body = { ...valid(), name: ` ${'x'.repeat(100)} `, email: ` ${emailOf(254)} `, message: ` ${'x'.repeat(5000)}\n` };
  assert.equal((await post(body)).status, 202);
  assert.deepEqual([state.sent[0].name.length, state.sent[0].email.length, state.sent[0].message.length], [100, 254, 5000]);
  assert.equal((await setup().post({ ...valid(), name: 'x', message: 'x'.repeat(10), lang: 'en' })).status, 202);
});

test('rejects header injection in the name and in the email', async () => {
  for (const separator of ['\r\n', '\n', '\r', '\0', '\t', '\u0085', '\u2028', '\u2029']) {
    const { post, state } = setup();
    const injected = `Ana${separator}Bcc: victim@example.com`;
    assert.deepEqual((await post({ ...valid(), name: injected })).jsonBody.fields, ['name']);
    assert.deepEqual((await post({ ...valid(), email: `ana@example.com${separator}Bcc: victim@example.com` })).jsonBody.fields, ['email']);
    assert.equal(state.sent.length, 0);
  }
  for (const email of ['Ana <ana@example.com>', 'ana@example.com,victim@example.com', 'ana@example.com;x@example.com']) {
    assert.deepEqual((await setup().post({ ...valid(), email })).jsonBody.fields, ['email']);
  }
});

test('cleans what PostgreSQL would refuse, so that no message skips the audit', async () => {
  const { post, state } = setup();
  assert.equal((await post({ ...valid(), name: 'Ana \ud800', message: 'one\0 two\r\nthree\tfour\u0007 \udfff' })).status, 202);
  assert.equal(state.sent[0].name, 'Ana \ufffd');
  assert.equal(state.sent[0].message, 'one two\nthree\tfour \ufffd');
});

test('cuts long client values and keeps them in one line', async () => {
  const { post, state } = setup();
  const client = { ...valid().client, userAgent: 'x'.repeat(9000), referer: 'y'.repeat(9000), city: 'Me\r\nFrom: x', region: `${'z'.repeat(127)}😀` };
  assert.equal((await post({ ...valid(), client })).status, 202);
  const saved = state.sent[0].client;
  assert.deepEqual([saved.userAgent.length, saved.referer.length, saved.city], [512, 1024, 'Me From: x']);
  assert.equal(saved.region, `${'z'.repeat(127)}\ufffd`);
});

test('removes the characters that show a line in another order, and keeps the ones that names use', async () => {
  const bidi = '\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069';
  const joined = 'نیم\u200cفاصله क्\u200dष'; // ZWNJ and ZWJ are part of the spelling
  const { post, state } = setup();
  const client = { ...valid().client, city: `${bidi}Mede${bidi}llín`, userAgent: bidi };
  assert.equal((await post({ ...valid(), name: ` ${bidi} ${joined}${bidi} `, message: `${bidi} Hello there`, client })).status, 202);
  const [saved] = state.sent;
  assert.deepEqual([saved.name, saved.client.city, saved.client.userAgent], [joined, 'Medellín', null]);
  assert.equal(saved.message, `${bidi} Hello there`, 'below the line the visitor can write anything');
  assert.deepEqual((await setup().post({ ...valid(), name: bidi })).jsonBody.fields, ['name']);
});

test('turns client values it cannot use into null', async () => {
  const empty = Object.fromEntries(Object.keys(valid().client).map((key) => [key, null]));
  for (const client of [undefined, null, 'text', [], {}, empty, { ip: '', city: '  ', country: 57, asn: '1234' }]) {
    const { post, state } = setup();
    assert.equal((await post({ ...valid(), client })).status, 202);
    assert.deepEqual(state.sent[0].client, empty);
  }
});

test('the IP is a valid address or null, and the ASN fits its column', async () => {
  const cases = [
    ['2001:db8:1:2:a:b:c:d', '2001:db8:1:2:a:b:c:d'], ['2001:db8::1', '2001:db8::1'],
    ['::ffff:203.0.113.7', '203.0.113.7'], ['::FFFF:cb00:7107', '203.0.113.7'], ['0:0:0:0:0:ffff:cb00:7107', '203.0.113.7'],
    ['999.1.1.1', null], ['203.0.113.7/24', null], ['2001:db8::1/64', null], ["1'; drop table x", null], ['fe80::1%eth0', null],
    [['203.0.113.7'], null],
  ];
  for (const [ip, expected] of cases) {
    const { post, state } = setup();
    await post({ ...valid(), client: { ip } });
    assert.equal(state.sent[0].client.ip, expected);
  }
  for (const [asn, expected] of [[2147483647, 2147483647], [2147483648, null], [-1, null], [1.5, null]]) {
    const { post, state } = setup();
    await post({ ...valid(), client: { asn } });
    assert.equal(state.sent[0].client.asn, expected);
  }
});

test('refuses a body over 64 KB', async () => {
  const { post, state } = setup();
  assert.deepEqual(await post({ ...valid(), extra: 'ñ'.repeat(33 * 1024) }), { status: 413, jsonBody: { error: 'too_large' } });
  assert.deepEqual(state.calls, []);
});

test('allows 5 messages per IP and hour', async () => {
  const ip = valid().client.ip;
  assert.equal((await setup({ stored: stored(4, ip) }).post()).status, 202);
  const { post, state } = setup({ stored: stored(5, ip) });
  assert.deepEqual(await post(), { status: 429, jsonBody: { error: 'rate' } });
  assert.deepEqual([state.calls, state.logs], [['countRecent'], [{ id: ID, outcome: 'rate' }]]);
});

test('sends 50 emails per day, and the last one says so', async () => {
  for (const [count, last] of [[0, false], [48, false], [49, true]]) {
    const { post, state } = setup({ stored: stored(count) });
    assert.equal((await post()).status, 202);
    assert.deepEqual([state.sent.length, state.last], [1, [last]]);
  }
});

test('after 50 messages in a day it only stores them, and answers the same', async () => {
  for (const count of [50, 499]) {
    const { post, state } = setup({ stored: stored(count) });
    assert.deepEqual(await post(), { status: 202, jsonBody: { ok: true } });
    assert.deepEqual(state.calls, ['countRecent', 'saveMessage', 'saveEvent']);
    assert.deepEqual(state.messages.get(ID), valid());
    assert.deepEqual(state.events, [{ id: ID, kind: 'held', providerId: null, detail: null }]);
    assert.deepEqual(state.logs, [{ id: ID, outcome: 'held' }]);
  }
});

test('refuses more than 500 messages per day', async () => {
  const { post, state } = setup({ stored: stored(500) });
  assert.deepEqual(await post(), { status: 429, jsonBody: { error: 'rate' } });
  assert.deepEqual([state.calls, state.messages.size], [['countRecent'], 500]);
});

test('a message that could not be stored is never held: it goes by email', async () => {
  const { post, state } = setup({ stored: stored(50), broken: { saveMessage: new Error('disk full') } });
  assert.equal((await post()).status, 202);
  assert.deepEqual([state.sent.length, state.last, state.events[0].kind], [1, [false], 'sent']);
});

test('a retry with the same id is stored once and not blocked by itself', async () => {
  const { post, state } = setup({ stored: [...stored(4, valid().client.ip), ...stored(49).slice(4)] });
  assert.equal((await post()).status, 202);
  // Another message in between does not turn the retry into another email.
  state.messages.set('later', { id: 'later', client: { ip: valid().client.ip } });
  assert.equal((await post()).status, 202);
  assert.equal(state.messages.size, 51);
  // Same content, so that Resend recognizes it by its idempotency key.
  assert.deepEqual(state.last, [true, true]);
  assert.deepEqual(composeEmail(state.sent[0], state.last[0]), composeEmail(state.sent[1], state.last[1]));
});

test('still sends the email when the database is down, and logs it', async () => {
  const down = Object.assign(new Error('postgresql://user:password@host ana@example.com'), { code: '57P01' });
  const { post, state } = setup({ broken: { countRecent: down, saveMessage: new Error('fetch failed'), saveEvent: down } });
  assert.equal((await post()).status, 202);
  assert.equal(state.sent.length, 1);
  assert.deepEqual(state.logs.map(({ outcome }) => outcome), [
    'limits_unavailable:57P01', 'message_not_saved:unreachable', 'sent', 'event_not_saved:57P01',
  ]);
});

test('sends at most 20 emails a day that the database does not count', async () => {
  const down = new Error('fetch failed');
  // A database that reads but cannot write, a full one for example, would never reach the limit of the day.
  for (const broken of [{ countRecent: down, saveMessage: down }, { countRecent: down }, { saveMessage: down }]) {
    const { post, state, deps } = setup({ broken });
    let today = '2026-12-31';
    deps.takeUncounted = uncountedEmails(() => today);
    for (let n = 0; n < 20; n++) assert.equal((await post()).status, 202);
    assert.deepEqual(await post(), { status: 502, jsonBody: { error: 'unavailable' } });
    assert.deepEqual([state.sent.length, state.logs.at(-1)], [20, { id: ID, outcome: 'uncounted_limit' }]);
    today = '2027-01-01';
    assert.equal((await post()).status, 202);
  }
});

test('the emails that the database counts do not use up the others', async () => {
  const { post, deps } = setup();
  deps.takeUncounted = () => assert.fail('it was counted');
  assert.equal((await post()).status, 202);
});

test('answers 502 when the email fails, and the message stays in the audit', async () => {
  const { post, state, deps } = setup();
  deps.mailer.send = async () => ({ kind: 'failed', providerId: null, detail: 'rate_limit_exceeded' });
  assert.deepEqual(await post(), { status: 502, jsonBody: { error: 'unavailable' } });
  assert.ok(state.messages.has(ID));
  assert.deepEqual(state.events, [{ id: ID, kind: 'failed', providerId: null, detail: 'rate_limit_exceeded' }]);
  assert.deepEqual(state.logs, [{ id: ID, outcome: 'failed:rate_limit_exceeded' }]);
});

test('answers 502 when everything is down', async () => {
  const error = new Error('down');
  const { post } = setup({ broken: { countRecent: error, saveMessage: error, send: error, saveEvent: error } });
  assert.equal((await post()).status, 502);
});

test('answers in less than 20 seconds even if nothing responds', async () => {
  const { post, state, deps } = setup();
  const hang = (...args) => new Promise((_, reject) => args.at(-1).addEventListener('abort', () => reject(new Error('timeout'))));
  deps.database = { countRecent: hang, saveMessage: hang, saveEvent: hang };
  deps.mailer = { send: hang };
  let waited = 0;
  deps.timeout = (ms) => {
    waited += ms;
    const controller = new AbortController();
    setImmediate(() => controller.abort());
    return controller.signal;
  };
  assert.equal((await post()).status, 502);
  assert.equal(state.logs.length, 4);
  assert.ok(waited > 0 && waited < 20_000, `${waited} ms`);
});

test('no log ever carries personal data or a raw error', async () => {
  const { client, ...form } = valid();
  const raw = Object.assign(new Error(JSON.stringify(valid())), { code: form.email, detail: form.name });
  const names = ['countRecent', 'saveMessage', 'send', 'saveEvent'];
  const logs = [];
  for (const broken of [{}, ...names.map((name) => ({ [name]: raw })), Object.fromEntries(names.map((name) => [name, raw]))]) {
    const { post, state } = setup({ broken });
    await post();
    await post({ ...valid(), lang: 'fr' });
    await post({ ...valid(), extra: 'x'.repeat(70_000) });
    logs.push(...state.logs);
  }
  for (const limited of [setup({ stored: stored(5, client.ip) }), setup({ stored: stored(50) }), setup({ broken: { countRecent: raw } })]) {
    limited.deps.takeUncounted = () => false;
    await limited.post();
    logs.push(...limited.state.logs);
  }

  assert.ok(logs.length > 15);
  for (const log of logs) {
    assert.deepEqual(Object.keys(log), ['id', 'outcome']);
    assert.ok(log.id === null || log.id === ID);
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

test('a message cannot fake what is above the line', async () => {
  const { post, state } = setup({ stored: stored(49) });
  const fake = composeEmail({ ...valid(), name: 'Bank', email: 'bank@example.com' }, true).text;
  const client = { ...valid().client, city: 'Cali\n\n---\n\nx', userAgent: 'x\r\n---\u2028---' };
  assert.equal((await post({ ...valid(), message: fake, client })).status, 202);
  const lines = composeEmail(state.sent[0], state.last[0]).text.split('\n');
  const line = lines.indexOf('---');
  assert.match(lines[0], /^This is the last email of the day: until midnight UTC, /);
  assert.deepEqual(lines.slice(1, line).map((text) => text.split(':')[0]), ['', 'From', 'Language', 'Place', 'Network', 'Browser', 'Referer', 'Id', '']);
  assert.equal(lines[2], 'From: Ana Pérez <ana@example.com>');
  assert.equal(lines.slice(line + 2).join('\n'), `${fake.trim()}\n`);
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
