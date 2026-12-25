-- Audit of the contact form. The function writes here as app_writer, which can
-- add rows but not change, delete or read them back.

create table if not exists contact_message (
  id              uuid primary key,
  received_at     timestamptz not null default now(),
  name            text not null,
  email           text not null,
  message         text not null,
  lang            text not null check (lang in ('en', 'es')),
  ip              inet,
  user_agent      text,
  country         text,
  region          text,
  city            text,
  timezone        text,
  asn             integer,
  as_organization text,
  accept_language text,
  referer         text,
  ray_id          text,
  tls_version     text,
  http_protocol   text
);

-- Both limits look at the last day only, at most some 50 rows, so one index is enough.
create index if not exists contact_message_received_at_idx on contact_message (received_at);

-- No foreign key: the event has to survive when the message could not be saved.
create table if not exists contact_event (
  id          bigint generated always as identity primary key,
  message_id  uuid not null,
  at          timestamptz not null default now(),
  kind        text not null check (kind in ('sent', 'failed')),
  provider_id text,
  detail      text
);

create index if not exists contact_event_message_id_idx on contact_event (message_id);

comment on table contact_message is 'Messages from the contact form. Contains personal data.';
comment on column contact_message.name is 'Personal data: name given by the visitor.';
comment on column contact_message.email is 'Personal data: address given by the visitor.';
comment on column contact_message.message is 'Personal data: free text, it can contain anything.';
comment on column contact_message.ip is 'Personal data: IP address of the visitor.';
comment on column contact_message.user_agent is 'Personal data: helps to identify a device.';
comment on column contact_message.region is 'Personal data: approximate location, from the IP address.';
comment on column contact_message.city is 'Personal data: approximate location, from the IP address.';
comment on column contact_message.timezone is 'Personal data: approximate location, from the IP address.';
comment on column contact_message.accept_language is 'Personal data: helps to identify a device.';
comment on column contact_message.referer is 'Personal data: page the visitor came from.';
comment on table contact_event is 'What happened to each message. Append-only, no personal data.';
comment on column contact_event.detail is 'Short error code, never the raw error of the provider.';

-- Created in SQL, not through Neon's API, so that it does not join neon_superuser. It cannot log
-- in. The password is random and nobody ever sees it: it is only there because Neon refuses to
-- reset the password of a role that has none. README.md explains how to set the real one.
do $$
begin
  if not exists (select from pg_roles where rolname = 'app_writer') then
    execute format('create role app_writer nologin password %L', gen_random_uuid()::text || gen_random_uuid()::text);
  end if;
end
$$;

revoke all on contact_message, contact_event from app_writer;
grant usage on schema public to app_writer;
grant insert on contact_message, contact_event to app_writer;
-- What the limits and "on conflict (id)" need, and nothing else.
grant select (id, ip, received_at) on contact_message to app_writer;
