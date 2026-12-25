// Applies db/migrations/*.sql in order, each one in its own transaction.
// Usage: DATABASE_URL_OWNER=<direct URI of the owner role> npm run migrate
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { Client } from '@neondatabase/serverless';

const folder = new URL('./migrations/', import.meta.url);

const migrations = readdirSync(folder)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => {
    // Git may check the file out with CRLF on Windows: that is not a change.
    const sql = readFileSync(new URL(name, folder), 'utf8').replaceAll('\r\n', '\n');
    return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
  });

class Refused extends Error {}

async function migrate(client) {
  await client.query(`
    create table if not exists schema_migration (
      name       text primary key,
      checksum   text not null,
      applied_at timestamptz not null default now()
    )`);
  const { rows: applied } = await client.query('select name, checksum from schema_migration');

  for (const { name, checksum } of applied) {
    if (migrations.find((migration) => migration.name === name)?.checksum !== checksum) {
      throw new Refused(`${name} was already applied, and now it is different or missing. Restore it and add a new migration.`);
    }
  }

  for (const { name, sql, checksum } of migrations) {
    if (applied.some((migration) => migration.name === name)) continue;
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into schema_migration (name, checksum) values ($1, $2)', [name, checksum]);
      await client.query('commit');
    } catch (error) {
      await client.query('rollback').catch(() => {});
      throw error;
    }
    console.log(`applied ${name}`);
  }
  console.log('up to date');
}

// Errors from the driver can carry the URI, so only these parts of them are ever printed.
function explain(error) {
  if (error instanceof Refused) return error.message;
  if (/^[0-9A-Z]{5}$/.test(error?.code ?? '')) return `PostgreSQL error ${error.code}: ${error.message}`;
  return 'could not connect. Check DATABASE_URL_OWNER.';
}

try {
  if (!process.env.DATABASE_URL_OWNER) throw new Refused('DATABASE_URL_OWNER is not set.');
  const client = new Client(process.env.DATABASE_URL_OWNER);
  client.on('error', () => {}); // The query in progress rejects too, and that one is reported.
  await client.connect();
  try {
    await migrate(client);
  } finally {
    await client.end();
  }
} catch (error) {
  console.error(`migrate: ${explain(error)}`);
  process.exitCode = 1;
}
