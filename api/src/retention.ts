import { databaseCode, type Deps } from './contact.ts';

// Nobody is waiting, so the database has plenty of time to wake up.
const PURGE_MS = 15_000;

/** Deletes the messages that are too old. How old is decided in db/migrations/0002_retention.sql. */
export async function purgeOldMessages({ database, timeout, log }: Pick<Deps, 'database' | 'timeout' | 'log'>) {
  let deleted: number;
  try {
    deleted = await database.purgeOld(timeout(PURGE_MS));
  } catch (error) {
    // Azure logs what is thrown here, and the original error may carry the connection string.
    throw new Error(`Purge failed: ${databaseCode(error)}`);
  }
  log(null, `purged:${deleted}`);
}
