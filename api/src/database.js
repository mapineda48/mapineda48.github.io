/**
 * Neon over HTTP: no connection to keep open, and nothing to install. Neon does
 * not document this endpoint, but it is the request that its own driver makes
 * (@neondatabase/serverless 1.2.2), so it is as stable as the driver. A test
 * compares the two.
 */
export function connect(url, signal) {
  return async (strings, ...values) => {
    const host = new URL(url).hostname.replace(/^[^.]+/, 'api');
    const response = await fetch(`https://${host}/sql`, {
      method: 'POST',
      headers: {
        'Neon-Connection-String': url,
        'Neon-Raw-Text-Output': 'true',
        'Neon-Array-Mode': 'true',
      },
      body: JSON.stringify({
        query: strings.reduce((query, part, n) => `${query}$${n}${part}`),
        params: values.map((value) => (value === null ? null : String(value))),
      }),
      redirect: 'manual', // following one could send the password somewhere else
      signal,
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error('Query refused'), { code: result.code });
    return result.rows; // each one an array of text
  };
}

export function neonDatabase(url) {
  return {
    /** Messages stored before this one: from the same visitor in an hour, and from everybody since midnight UTC. */
    async countRecent({ id, client }, signal) {
      // One visitor usually has a whole /64 of IPv6 addresses, so all of it counts as one.
      const visitor = client.ip?.includes(':') ? `${client.ip}/64` : client.ip;
      const [[fromIp, total]] = await connect(url, signal)`
        with this as (
          select coalesce(max(received_at), now()) as arrived from contact_message where id = ${id}::uuid
        )
        select
          (count(*) filter (where ip <<= ${visitor}::inet and received_at > arrived - interval '1 hour'))::int as "fromIp",
          (count(*) filter (where received_at >= date_trunc('day', arrived, 'UTC')))::int as total
        from contact_message, this
        where received_at > arrived - interval '1 day' and received_at <= arrived and id <> ${id}::uuid`;
      return { fromIp: Number(fromIp), total: Number(total) };
    },

    async saveMessage({ id, name, email, message, lang, client }, signal) {
      await connect(url, signal)`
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
      await connect(url, signal)`
        insert into contact_event (message_id, kind, provider_id, detail)
        values (${id}, ${kind}, ${providerId}, ${detail})`;
    },

    /** Deletes what is past its retention, and says how many messages that was. */
    async purgeOld(signal) {
      const [[deleted]] = await connect(url, signal)`select purge_old_contacts() as deleted`;
      return Number(deleted);
    },
  };
}
