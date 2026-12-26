import { neon } from '@neondatabase/serverless';
import type { Database } from './contact.ts';

export function neonDatabase(url: string): Database {
  // Neon over HTTP keeps no connection open. It is called inside each async method because it
  // throws on a bad URL, and that has to be a database that is down, not a crash.
  const connect = (signal: AbortSignal) => neon(url, { fetchOptions: { signal } });

  return {
    async countRecent({ id, client }, signal) {
      // One visitor usually has a whole /64 of IPv6 addresses, so all of it counts as one.
      const visitor = client.ip?.includes(':') ? `${client.ip}/64` : client.ip;
      const [row] = await connect(signal)`
        with this as (
          select coalesce(max(received_at), now()) as arrived from contact_message where id = ${id}::uuid
        )
        select
          (count(*) filter (where ip <<= ${visitor}::inet and received_at > arrived - interval '1 hour'))::int as "fromIp",
          (count(*) filter (where received_at >= date_trunc('day', arrived, 'UTC')))::int as total
        from contact_message, this
        where received_at > arrived - interval '1 day' and received_at <= arrived and id <> ${id}::uuid`;
      return row as { fromIp: number; total: number };
    },

    async saveMessage({ id, name, email, message, lang, client }, signal) {
      await connect(signal)`
        insert into contact_message (
          id, name, email, message, lang, ip, user_agent, country, region, city, timezone,
          asn, as_organization, accept_language, referer, ray_id, tls_version, http_protocol
        ) values (
          ${id}, ${name}, ${email}, ${message}, ${lang}, ${client.ip}, ${client.userAgent},
          ${client.country}, ${client.region}, ${client.city}, ${client.timezone}, ${client.asn},
          ${client.asOrganization}, ${client.acceptLanguage}, ${client.referer}, ${client.rayId},
          ${client.tlsVersion}, ${client.httpProtocol}
        )
        on conflict (id) do nothing`;
    },

    async saveEvent(id, { kind, providerId, detail }, signal) {
      await connect(signal)`
        insert into contact_event (message_id, kind, provider_id, detail)
        values (${id}, ${kind}, ${providerId}, ${detail})`;
    },

    async purgeOld(signal) {
      const [row] = await connect(signal)`select purge_old_contacts() as deleted`;
      return (row as { deleted: number }).deleted;
    },
  };
}
