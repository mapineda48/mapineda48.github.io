import assert from 'node:assert/strict';
import { test } from 'node:test';
import { visitorOf } from '../src/address.js';
import { describeClient, parseForm } from '../src/validation.js';

const valid = () => ({ name: 'Ana Pérez', email: 'ana@example.com', message: 'Hello, I would like to talk.', lang: 'es' });

const HEADERS = {
  'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-CO',
  Referer: 'https://www.mapineda48.com/es/', 'CF-Ray': '8f0000000000abcd',
};
const CF = {
  country: 'CO', region: 'Antioquia', city: 'Medellín', timezone: 'America/Bogota',
  asn: 1234, asOrganization: 'Example ISP', tlsVersion: 'TLSv1.3', httpProtocol: 'HTTP/3',
};
const clientOf = (headers, cf) => describeClient({ headers: { get: (name) => headers[name] ?? null }, cf });

const emailOf = (length) => 'a@'.concat(`${'x'.repeat(60)}.`.repeat(4)).padEnd(length, 'x');

test('names each field that fails', () => {
  const cases = [
    ['name', ''], ['name', '   '], ['name', 'x'.repeat(101)],
    ['email', ''], ['email', 'ana'], ['email', 'ana@localhost'], ['email', 'a b@example.com'], ['email', emailOf(255)],
    ['message', ''], ['message', ' too short '], ['message', 'x'.repeat(5001)],
    ['lang', ''], ['lang', 'fr'], ['lang', 'EN'],
  ];
  for (const [field, value] of cases) assert.deepEqual(parseForm({ ...valid(), [field]: value }).invalid, [field]);
  const all = { name: '', email: 'x', message: '', lang: 'xx' };
  assert.deepEqual(parseForm(all).invalid, ['name', 'email', 'message', 'lang']);
});

test('accepts the limits of each field, and trims', () => {
  const { form, invalid } = parseForm({
    name: ` ${'x'.repeat(100)} `, email: ` ${emailOf(254)} `, message: ` ${'x'.repeat(5000)}\n`, lang: 'es',
  });
  assert.deepEqual(invalid, []);
  assert.deepEqual([form.name.length, form.email.length, form.message.length], [100, 254, 5000]);
  assert.deepEqual(parseForm({ ...valid(), name: 'x', message: 'x'.repeat(10), lang: 'en' }).invalid, []);
});

test('rejects header injection in the name and in the email', () => {
  for (const separator of ['\r\n', '\n', '\r', '\0', '\t', '\u0085', '\u2028', '\u2029']) {
    assert.deepEqual(parseForm({ ...valid(), name: `Ana${separator}Bcc: victim@example.com` }).invalid, ['name']);
    assert.deepEqual(parseForm({ ...valid(), email: `ana@example.com${separator}Bcc: victim@example.com` }).invalid, ['email']);
  }
  for (const email of ['Ana <ana@example.com>', 'ana@example.com,victim@example.com', 'ana@example.com;x@example.com']) {
    assert.deepEqual(parseForm({ ...valid(), email }).invalid, ['email']);
  }
});

test('cleans what PostgreSQL would refuse, so that no message skips the audit', () => {
  const { form, invalid } = parseForm({ ...valid(), name: 'Ana \ud800', message: 'one\0 two\r\nthree\tfour\u0007 \udfff' });
  assert.deepEqual([form.name, form.message, invalid], ['Ana \ufffd', 'one two\nthree\tfour \ufffd', []]);
});

test('removes the characters that show a line in another order, and keeps the ones that names use', () => {
  const bidi = '\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069';
  const joined = 'نیم\u200cفاصله क्\u200dष'; // ZWNJ and ZWJ are part of the spelling
  const { form } = parseForm({ ...valid(), name: ` ${bidi} ${joined}${bidi} `, message: `${bidi} Hello there` });
  assert.equal(form.name, joined);
  assert.equal(form.message, `${bidi} Hello there`, 'below the line the visitor can write anything');
  assert.deepEqual(parseForm({ ...valid(), name: bidi }).invalid, ['name']);
  const client = clientOf({ 'User-Agent': bidi }, { city: `${bidi}Mede${bidi}llín` });
  assert.deepEqual([client.city, client.userAgent], ['Medellín', null]);
});

test('describes the client, in one line each and cut to a length', () => {
  assert.deepEqual(clientOf(HEADERS, CF), {
    ip: '203.0.113.7', userAgent: 'Mozilla/5.0', acceptLanguage: 'es-CO', referer: HEADERS.Referer, rayId: '8f0000000000abcd', ...CF,
  });
  const long = clientOf(
    { 'User-Agent': 'x'.repeat(9000), Referer: 'y'.repeat(9000) },
    { city: 'Me\r\nFrom: x', region: `${'z'.repeat(127)}😀` },
  );
  assert.deepEqual([long.userAgent.length, long.referer.length, long.city], [512, 512, 'Me From: x']);
  assert.equal(long.region, `${'z'.repeat(127)}\ufffd`);
});

test('turns client values it cannot use into null', () => {
  for (const [headers, cf] of [[{}, undefined], [{}, null], [{}, {}], [{ 'CF-Connecting-IP': '' }, { city: '  ', country: 57, asn: '1234' }]]) {
    assert.deepEqual([...new Set(Object.values(clientOf(headers, cf)))], [null]);
  }
  for (const [asn, expected] of [[2147483647, 2147483647], [2147483648, null], [-1, null], [1.5, null]]) {
    assert.equal(clientOf({}, { asn }).asn, expected);
  }
});

test('an address has one spelling, and an IPv6 /64 is one visitor', () => {
  for (const [visitor, ...addresses] of [
    ['203.0.113.7', ['203.0.113.7'], ['::ffff:203.0.113.7', '203.0.113.7'], ['::FFFF:cb00:7107', '203.0.113.7'], ['0:0:0:0:0:ffff:cb00:7107', '203.0.113.7']],
    ['203.0.0.0', ['::ffff:203.0.0.0', '203.0.0.0']],
    ['0.0.0.7', ['::ffff:0:7', '0.0.0.7']],
    ['2001:db8:1:2::/64', ['2001:db8:1:2:a:b:c:d'], ['2001:db8:1:2::'], ['2001:0DB8:0001:0002::1', '2001:db8:1:2::1'], ['2001:db8:1:2:0:0:203.0.113.7', '2001:db8:1:2::cb00:7107']],
    ['2001:db8:0:0::/64', ['2001:db8::1'], ['2001:db8:0:0:1::']],
    ['2001:0:0:1::/64', ['2001::1:0:0:0:1', '2001:0:0:1::1']],
    ['0:0:0:0::/64', ['::1'], ['::'], ['::203.0.113.7', '::cb00:7107']],
    ['0:0:0:1::/64', ['::1:0:0:0:0', '0:0:0:1::']],
    ['unknown', ...[
      null, '', 'null', 'x', 'cafe', '7', '203.0.113', '203.0.113.7.', '203.0.113.07', '999.1.1.1', '203.0.113.7/24', '2001:db8',
      '2001:db8::1/64', '1:2:3:4:5:6:7:8:9', 'fe80::1%eth0', '::1]/[', '::ffff:999.0.113.7', "1'; drop table x",
    ].map((garbage) => [garbage, null])],
  ]) {
    for (const [given, expected = given] of addresses) {
      const { ip } = clientOf({ 'CF-Connecting-IP': given });
      assert.deepEqual([ip, visitorOf(ip)], [expected, visitor], String(given));
    }
  }
});
