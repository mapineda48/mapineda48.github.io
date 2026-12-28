# Contact API

The Azure Function behind the contact form. The gateway in Cloudflare calls it with a shared secret. Anyone who learns its hostname can reach it too, but a request without the secret only gets an empty 404. For each message it:

1. validates everything again,
2. applies the limits below,
3. stores the message in Neon, as an audit,
4. sends it by email with Resend, in plain text,
5. records whether the email was sent, failed, or was held because of the limits.

| Messages stored | What happens to the next one |
| --- | --- |
| 5 from one visitor in an hour | It is refused with 429 |
| 50 in a day | It is stored but not sent (`held`), and the answer is still 202. The last email of the day says so |
| 500 in a day | It is refused with 429, so that storage has a ceiling |

A visitor is an IPv4 address or an IPv6 /64, because one connection usually has all of it. The audit keeps the full address. Days start at midnight UTC.

Messages are deleted from the database after 3 months. A second function, `purge`, runs every day and calls `purge_old_contacts()`, where that limit is set. The emails, in the inbox and in Resend, are not affected.

If the database is down the email is still sent, but at most 20 a day, counted in memory by each instance. After that the answer is 502. If the email fails the answer is 502 and the message stays in the audit. Logs only have the message id and the outcome.

`src/contact.ts` has the whole flow. `src/index.ts` only connects it to Azure, Neon and Resend.

## Development

Node 26 and pnpm. This folder has its own lock file and version of pnpm: installing in `web/` does not install it, and the reverse.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

To run it locally, copy `local.settings.json.example` to `local.settings.json`, which git ignores, and use `func start` from Azure Functions Core Tools. The daily `purge` is off there, because timers need a storage account.

`FUNCTIONS_REQUEST_BODY_SIZE_LIMIT` has to be an app setting in Azure too: `host.json` has no option for it. The code refuses anything over 64 KB either way.

## Deployment

A push to `main` that touches this folder runs [`api.yml`](../.github/workflows/api.yml). It needs an environment called `contact-api`, limited to `main`, with the secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and `FUNCTION_APP_NAME`. Migrations are not part of it: apply them first.

The package is a zip with the production dependencies. The links that pnpm normally makes in `node_modules` would break there, so `pnpm-workspace.yaml` asks for real files (`nodeLinker: hoisted`), and the workflow checks that the package loads on its own before it can be deployed.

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

Messages that never reached the inbox, the held ones included:

```sql
select m.id, m.received_at, m.name, m.email, m.message
from contact_message m
where not exists (select from contact_event e where e.message_id = m.id and e.kind = 'sent')
order by m.received_at desc;
```
