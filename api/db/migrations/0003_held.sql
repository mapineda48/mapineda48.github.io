-- When a day has had all its emails, the function only stores the next messages and records
-- them as "held". app_writer needs no new permission: it could already insert these rows.

alter table contact_event
  drop constraint contact_event_kind_check,
  add constraint contact_event_kind_check check (kind in ('sent', 'failed', 'held'));

comment on column contact_event.kind is 'sent, failed, or held: stored without an email, because the day already had all of them.';
