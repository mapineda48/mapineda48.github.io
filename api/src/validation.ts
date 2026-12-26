import { isIP, SocketAddress } from 'node:net';

export interface Client {
  ip: string | null;
  asn: number | null;
  userAgent: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  asOrganization: string | null;
  acceptLanguage: string | null;
  referer: string | null;
  rayId: string | null;
  tlsVersion: string | null;
  httpProtocol: string | null;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  message: string;
  lang: 'en' | 'es';
  client: Client;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The pattern browsers use for <input type="email">, but the domain needs a dot.
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;

// Control characters and the Unicode line and paragraph separators.
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/u;
const CONTROLS = /[\p{Cc}\p{Zl}\p{Zp}]+/gu;
const CONTROLS_BUT_TAB_AND_NEWLINE = /[^\P{Cc}\t\n]/gu;

// They show a line in another order than it has. The joiners that real names use are not here.
const BIDI = /\p{Bidi_Control}/gu;

const MAX_INT4 = 2_147_483_647;

/** Validates the body from the gateway. `invalid` has the names of the fields that failed. */
export function parseContact(body: string): { contact: Contact } | { invalid: string[] } {
  const input = parseObject(body);
  if (!input) return { invalid: [] };

  const id = string(input.id);
  const name = string(input.name).replace(BIDI, '').trim();
  const email = string(input.email);
  // PostgreSQL cannot store a NUL. Left in, it would keep the message out of the audit and the limits.
  const message = string(input.message).replace(CONTROLS_BUT_TAB_AND_NEWLINE, '').trim();
  const lang = input.lang;

  const invalid: string[] = [];
  if (!UUID.test(id)) invalid.push('id');
  if (name.length < 1 || name.length > 100 || CONTROL.test(name)) invalid.push('name');
  if (email.length > 254 || !EMAIL.test(email)) invalid.push('email');
  if (message.length < 10 || message.length > 5000) invalid.push('message');
  if (lang !== 'en' && lang !== 'es') invalid.push('lang');
  if (invalid.length > 0) return { invalid };

  const client = parseClient(isObject(input.client) ? input.client : {});
  return { contact: { id, name, email, message, lang: lang as Contact['lang'], client } };
}

/** Client data only helps to follow up: whatever is not usable becomes null, it never fails. */
function parseClient(input: Record<string, unknown>): Client {
  const { asn } = input;
  return {
    ip: address(input.ip),
    asn: Number.isInteger(asn) && Number(asn) >= 0 && Number(asn) <= MAX_INT4 ? Number(asn) : null,
    userAgent: line(input.userAgent, 512),
    country: line(input.country, 64),
    region: line(input.region, 128),
    city: line(input.city, 128),
    timezone: line(input.timezone, 64),
    asOrganization: line(input.asOrganization, 256),
    acceptLanguage: line(input.acceptLanguage, 256),
    referer: line(input.referer, 1024),
    rayId: line(input.rayId, 64),
    tlsVersion: line(input.tlsVersion, 32),
    httpProtocol: line(input.httpProtocol, 32),
  };
}

function parseObject(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function string(value: unknown): string {
  return typeof value === 'string' ? value.toWellFormed().trim() : '';
}

/** A valid IP address, or null. */
function address(value: unknown): string | null {
  // PostgreSQL has no IPv6 zones ("fe80::1%eth0"), although Node accepts them.
  if (typeof value !== 'string' || value.includes('%') || !isIP(value)) return null;
  if (isIP(value) === 4) return value;
  // An IPv4 address can be written as IPv6 (::ffff:203.0.113.7). For the limits it is still IPv4.
  return new SocketAddress({ address: value, family: 'ipv6' }).address.replace(/^::ffff:(?=\d+\.)/, '');
}

/** One line of at most `max` characters, or null when there is nothing left. */
function line(value: unknown, max: number): string | null {
  // Cutting can split a surrogate pair, so it comes before toWellFormed (inside string).
  return typeof value === 'string'
    ? string(value.replace(BIDI, '').replace(CONTROLS, ' ').trimStart().slice(0, max)) || null
    : null;
}
