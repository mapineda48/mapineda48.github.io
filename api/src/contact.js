const MAX_PER_IP_AND_HOUR = 5;
// After 50 messages, the rest of the day is only stored: a flood does not close the form to others.
const MAX_EMAILS_PER_DAY = 50;
const MAX_STORED_PER_DAY = 500;

// At worst three database calls and one email: 17 seconds. With the 10 of
// Turnstile (worker.js) that is 27. It has to stay under 30: the runtime allows
// no more after a visitor leaves, and the page stops waiting then.
const DATABASE_MS = 3_000;
const MAIL_MS = 8_000;

/**
 * Stores a message and sends it. Returns 'accepted', 'rate' or 'unavailable'.
 *
 * `takeUncounted` asks for one of the emails allowed while the database cannot
 * count. `log` gets only the id and the outcome: personal data never goes there.
 */
export async function deliver(contact, { database, mailer, takeUncounted, log }) {
  const { id } = contact;

  // The database is the audit, not the delivery: when it fails, the email is still sent.
  const recent = await database.countRecent(contact, AbortSignal.timeout(DATABASE_MS)).catch((error) => {
    log(id, `limits_unavailable:${databaseCode(error)}`);
    return null;
  });
  if (recent && (recent.fromIp >= MAX_PER_IP_AND_HOUR || recent.total >= MAX_STORED_PER_DAY)) {
    log(id, 'rate');
    return 'rate';
  }

  let stored = false;
  try {
    await database.saveMessage(contact, AbortSignal.timeout(DATABASE_MS));
    stored = true;
  } catch (error) {
    log(id, `message_not_saved:${databaseCode(error)}`);
  }

  // A message that is not stored does not count for the day, so that limit would never be reached.
  const total = recent && stored ? recent.total : null;
  if (total === null && !(await takeUncounted())) {
    log(id, 'uncounted_limit');
    return 'unavailable';
  }

  // `held` is a message that was only stored: the day already had all its emails.
  const event =
    total !== null && total >= MAX_EMAILS_PER_DAY
      ? { kind: 'held', providerId: null, detail: null }
      : await mailer
          .send(contact, total === MAX_EMAILS_PER_DAY - 1, AbortSignal.timeout(MAIL_MS))
          .catch(() => ({ kind: 'failed', providerId: null, detail: 'unexpected' }));
  log(id, event.detail ? `${event.kind}:${event.detail}` : event.kind);

  try {
    await database.saveEvent(id, event, AbortSignal.timeout(DATABASE_MS));
  } catch (error) {
    log(id, `event_not_saved:${databaseCode(error)}`);
  }

  return event.kind === 'failed' ? 'unavailable' : 'accepted';
}

/** The SQLSTATE is safe to log. The rest of the error may carry data or the connection string. */
export function databaseCode(error) {
  return /^[0-9A-Z]{5}$/.test(error?.code) ? error.code : 'unreachable';
}
