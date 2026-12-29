# Contact form

The Cloudflare Worker behind the contact form, on `https://api.mapineda48.com/contact`, and its database. For each message it:

1. checks the origin, the size, the rate, the fields and the Turnstile token, in that order,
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

Messages are deleted from the database after 3 months. The Worker runs every day at 08:00 UTC and calls `purge_old_contacts()`, where that limit is set. The emails, in the inbox and in Resend, are not affected.

If the email fails the answer is 502 and the message stays in the audit. If the database is down the email is still sent, but only one a minute, and after that the answer is 502. That limit is weak: Cloudflare counts it approximately and in each of its locations on its own, so a flood from many places can send more. The final ceiling is the quota of the Resend account.

Answers are constant, and logs only have the message id and the outcome. The tests check that nothing private is in them.

`src/worker.js` answers the requests and `src/contact.js` stores and sends. It is plain JavaScript without dependencies or a build: what runs is what is in git.

## Development

Node 26 and pnpm. This folder has its own lock file and version of pnpm: installing in `web/` does not install it, and the reverse.

```bash
pnpm install --frozen-lockfile
pnpm test
```

## Deployment

**A push does not deploy this folder.** Terraform uploads `src/`, so a change goes live when a person runs `terraform apply` in [`infra/`](../infra/README.md#contact-form). If it needs a migration, apply that first.

## Migrations

Files in `db/migrations/` are applied in order, once each. Never edit one that was already applied: add another.

```bash
DATABASE_URL_OWNER='<direct URI of the owner role, not the pooled one>' pnpm migrate
```

## The password of `app_writer`

The Worker connects as `app_writer`, which can add rows but not read messages, change them or delete them. The only exception is `purge_old_contacts()`, which it can run but not aim at anything. The migration creates it without permission to log in and with a random password that nobody sees. The real one never goes through git or SQL:

1. `neon roles reset-password app_writer` creates and prints it.
2. [Load](../infra/README.md#the-two-secrets) the connection string with that password as `DATABASE_URL`.
3. As the same owner role that ran the migration: `ALTER ROLE app_writer LOGIN;`

To change the password later, repeat steps 1 and 2.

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
