import { databaseCode } from './contact.js';

// Nobody is waiting, so the database has plenty of time to wake up.
const PURGE_MS = 15_000;

/** Deletes the messages that are too old. How old is decided in db/migrations/0002_retention.sql. */
export async function purgeOldMessages({ database, log }) {
  let deleted;
  try {
    deleted = await database.purgeOld(AbortSignal.timeout(PURGE_MS));
  } catch (error) {
    const code = databaseCode(error);
    log(null, `purge_failed:${code}`);
    // It marks the run as failed. The original error may carry the connection string.
    throw new Error(`Purge failed: ${code}`);
  }
  log(null, `purged:${deleted}`);
}
