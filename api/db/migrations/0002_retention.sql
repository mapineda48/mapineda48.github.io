-- Messages are personal data, so they are deleted after 3 months. app_writer still cannot delete
-- rows on its own: it can only run this function, which has the rights of the owner, takes no
-- input and never touches anything newer.

create or replace function purge_old_contacts() returns integer
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  deleted integer;
begin
  delete from public.contact_message where received_at < now() - interval '3 months';
  get diagnostics deleted = row_count;
  delete from public.contact_event where at < now() - interval '3 months';
  return deleted;
end
$$;

comment on function purge_old_contacts() is 'Deletes messages and events older than 3 months. Returns how many messages.';

revoke all on function purge_old_contacts() from public;
grant execute on function purge_old_contacts() to app_writer;
