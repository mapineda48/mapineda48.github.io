# Contact API

The Azure Function behind the contact form. The gateway in Cloudflare is the only one that can call it, with a shared secret. For each message it:

1. validates everything again,
2. applies the limits: 5 messages per IP and hour, 50 per day,
3. stores the message in Neon, as an audit,
4. sends it by email with Resend, in plain text,
5. records whether the email was sent or failed.

Messages are deleted from the database after 3 months. A second function, `purge`, runs every day and calls `purge_old_contacts()`, where that limit is set. The emails, in the inbox and in Resend, are not affected.

If the database is down the email is still sent. If the email fails the answer is 502 and the message stays in the audit. Logs only have the message id and the outcome.

`src/contact.ts` has the whole flow. `src/index.ts` only connects it to Azure, Neon and Resend.

## Development

Node 26 and pnpm. This folder has its own lock file and version of pnpm: installing at the root does not install it, and the reverse.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

To run it locally, copy `local.settings.json.example` to `local.settings.json`, which git ignores, and use `func start` from Azure Functions Core Tools. The daily `purge` is off there, because timers need a storage account.

`FUNCTIONS_REQUEST_BODY_SIZE_LIMIT` has to be an app setting in Azure too: `host.json` has no option for it. The code refuses anything over 64 KB either way.

## Deployment

A push to `main` that touches this folder runs [`api.yml`](../.github/workflows/api.yml). It needs an environment called `contact-api`, limited to `main`, with the secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and `FUNCTION_APP_NAME`. Migrations are not part of it: apply them first.

The package is a zip with the production dependencies. The links that pnpm normally makes in `node_modules` would break there, so `.npmrc` asks for real files (`node-linker=hoisted`), and the workflow checks that the package loads on its own before it can be deployed.

## Migrations

Files in `db/migrations/` are applied in order, once each. Never edit one that was already applied: add another.

```bash
DATABASE_URL_OWNER='<direct URI of the owner role, not the pooled one>' pnpm migrate
```

## The password of `app_writer`

The function connects as `app_writer`, which can add rows but not read messages, change them or delete them. The only exception is `purge_old_contacts()`, which it can run but not aim at anything. The migration creates it without permission to log in and with a random password that nobody sees. The real one never goes through git or SQL:

1. `neon roles reset-password app_writer` creates and prints it.
2. Save the connection string with that password in Key Vault, as the secret behind `DATABASE_URL`.
3. As the same owner role that ran the migration: `ALTER ROLE app_writer LOGIN;`

To change the password later, repeat steps 1 and 2 and restart the app, which keeps the old value for a while.

## Reading the audit

As the owner role. The last messages and what happened to them:

```sql
select m.received_at, m.name, m.email, m.message, e.kind, e.detail
from contact_message m
left join contact_event e on e.message_id = m.id
order by m.received_at desc
limit 20;
```

Messages that never reached the inbox:

```sql
select m.id, m.received_at, m.name, m.email, m.message
from contact_message m
where not exists (select from contact_event e where e.message_id = m.id and e.kind = 'sent')
order by m.received_at desc;
```
