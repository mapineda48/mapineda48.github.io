import { parseAddress } from './address.js';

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

/** Cleans the fields, all of them strings, and says which ones are `invalid`. */
export function parseForm(input) {
  const form = {
    name: clean(input.name).replace(BIDI, '').trim(),
    email: clean(input.email),
    // PostgreSQL cannot store a NUL. Left in, it would keep the message out of the audit and the limits.
    message: clean(input.message).replace(CONTROLS_BUT_TAB_AND_NEWLINE, '').trim(),
    lang: input.lang,
  };
  const { name, email, message, lang } = form;

  const invalid = [];
  if (name.length < 1 || name.length > 100 || CONTROL.test(name)) invalid.push('name');
  if (email.length > 254 || !EMAIL.test(email)) invalid.push('email');
  if (message.length < 10 || message.length > 5000) invalid.push('message');
  if (lang !== 'en' && lang !== 'es') invalid.push('lang');
  return { form, invalid };
}

/**
 * What Cloudflare knows about the visitor, for the audit. It only helps to
 * follow up: whatever is not usable becomes null, it never fails.
 */
export function describeClient(request) {
  const { headers } = request;
  const cf = request.cf ?? {};
  const { asn } = cf;
  return {
    ip: parseAddress(headers.get('CF-Connecting-IP')),
    userAgent: line(headers.get('User-Agent'), 512),
    country: line(cf.country, 64),
    region: line(cf.region, 128),
    city: line(cf.city, 128),
    timezone: line(cf.timezone, 64),
    asn: Number.isInteger(asn) && asn >= 0 && asn <= MAX_INT4 ? asn : null,
    asOrganization: line(cf.asOrganization, 256),
    acceptLanguage: line(headers.get('Accept-Language'), 256),
    referer: line(headers.get('Referer'), 512),
    rayId: line(headers.get('CF-Ray'), 64),
    tlsVersion: line(cf.tlsVersion, 32),
    httpProtocol: line(cf.httpProtocol, 32),
  };
}

function clean(value) {
  return value.toWellFormed().trim();
}

/** One line of at most `max` characters, or null when there is nothing left. */
function line(value, max) {
  // Cutting can split a surrogate pair, so it comes before toWellFormed (inside clean).
  return typeof value === 'string'
    ? clean(value.replace(BIDI, '').replace(CONTROLS, ' ').trimStart().slice(0, max)) || null
    : null;
}
