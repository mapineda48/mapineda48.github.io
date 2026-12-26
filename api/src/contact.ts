import { createHash, timingSafeEqual } from 'node:crypto';
import { parseContact, type Contact } from './validation.ts';

const MAX_PER_IP_AND_HOUR = 5;
// After 50 messages, the rest of the day is only stored: a flood does not close the form to others.
const MAX_EMAILS_PER_DAY = 50;
const MAX_STORED_PER_DAY = 500;
// Emails sent while the database cannot count them.
const MAX_UNCOUNTED_PER_DAY = 20;

// The gateway sends at most 16 KB from the browser plus the client data.
const MAX_BODY_BYTES = 64 * 1024;

// At worst three database calls and one email: 17 seconds. The gateway gives up
// after 25, and a cold start has to fit in there too.
const DATABASE_MS = 3_000;
const MAIL_MS = 8_000;

export interface DeliveryEvent {
  /** `held` is a message that was only stored: the day already had all its emails. */
  kind: 'sent' | 'failed' | 'held';
  /** The id Resend gave to the email. */
  providerId: string | null;
  /** Why it failed: a short code, never the provider's own message. */
  detail: string | null;
}

export interface Database {
  /**
   * Messages stored before this one: from the same visitor in an hour, and from everybody since
   * midnight UTC. A retry gets the numbers of the first time, so it is not blocked by itself.
   */
  countRecent(contact: Contact, signal: AbortSignal): Promise<{ fromIp: number; total: number }>;
  saveMessage(contact: Contact, signal: AbortSignal): Promise<void>;
  saveEvent(id: string, event: DeliveryEvent, signal: AbortSignal): Promise<void>;
  /** Deletes what is past its retention, and says how many messages that was. */
  purgeOld(signal: AbortSignal): Promise<number>;
}

export interface Mailer {
  /** `last` says that it is the last email of the day. */
  send(contact: Contact, last: boolean, signal: AbortSignal): Promise<DeliveryEvent>;
}

export interface Deps {
  gatewaySecret: string;
  database: Database;
  mailer: Mailer;
  /** Takes one of the emails allowed while the database cannot count. False when none is left. */
  takeUncounted(): boolean;
  /** The clock: a signal that aborts after `ms`. */
  timeout(ms: number): AbortSignal;
  /** Only the id and the outcome. Personal data never goes to the logs. */
  log(id: string | null, outcome: string): void;
}

export async function handleContact(request: Pick<Request, 'headers' | 'text'>, deps: Deps) {
  const { database, mailer, takeUncounted, timeout, log } = deps;

  if (!isGateway(request.headers.get('x-gateway-secret'), deps.gatewaySecret)) {
    return { status: 404 };
  }

  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
    log(null, 'too_large');
    return { status: 413, jsonBody: { error: 'too_large' } };
  }

  const parsed = parseContact(body);
  if ('invalid' in parsed) {
    log(null, 'invalid');
    return { status: 400, jsonBody: { error: 'invalid', fields: parsed.invalid } };
  }
  const { contact } = parsed;
  const { id } = contact;

  // The database is the audit, not the delivery: when it fails, the email is still sent.
  const recent = await database.countRecent(contact, timeout(DATABASE_MS)).catch((error) => {
    log(id, `limits_unavailable:${databaseCode(error)}`);
    return null;
  });
  if (recent && (recent.fromIp >= MAX_PER_IP_AND_HOUR || recent.total >= MAX_STORED_PER_DAY)) {
    log(id, 'rate');
    return { status: 429, jsonBody: { error: 'rate' } };
  }

  let stored = false;
  try {
    await database.saveMessage(contact, timeout(DATABASE_MS));
    stored = true;
  } catch (error) {
    log(id, `message_not_saved:${databaseCode(error)}`);
  }

  // A message that is not stored does not count for the day, so that limit would never be reached.
  const total = recent && stored ? recent.total : null;
  if (total === null && !takeUncounted()) {
    log(id, 'uncounted_limit');
    return { status: 502, jsonBody: { error: 'unavailable' } };
  }

  const event: DeliveryEvent =
    total !== null && total >= MAX_EMAILS_PER_DAY
      ? { kind: 'held', providerId: null, detail: null }
      : await mailer
          .send(contact, total === MAX_EMAILS_PER_DAY - 1, timeout(MAIL_MS))
          .catch(() => ({ kind: 'failed', providerId: null, detail: 'unexpected' }));
  log(id, event.detail ? `${event.kind}:${event.detail}` : event.kind);

  try {
    await database.saveEvent(id, event, timeout(DATABASE_MS));
  } catch (error) {
    log(id, `event_not_saved:${databaseCode(error)}`);
  }

  return event.kind === 'failed'
    ? { status: 502, jsonBody: { error: 'unavailable' } }
    : { status: 202, jsonBody: { ok: true } };
}

/** Makes a `takeUncounted`. The count is in memory: each instance has its own, and loses it when it stops. */
export function uncountedEmails(today = () => new Date().toISOString().slice(0, 10)): () => boolean {
  let day = '';
  let taken = 0;
  return () => {
    const now = today();
    if (now !== day) [day, taken] = [now, 0];
    return taken++ < MAX_UNCOUNTED_PER_DAY;
  };
}

/** Compares hashes, so that neither the time nor the length says anything. No secret, no entry. */
function isGateway(given: string | null, expected: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return expected !== '' && given !== null && timingSafeEqual(hash(given), hash(expected));
}

/** The SQLSTATE is safe to log. The rest of the error may carry data or the connection string. */
export function databaseCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code) ? code : 'unreachable';
}
