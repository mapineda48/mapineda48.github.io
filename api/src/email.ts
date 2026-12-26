import type { Contact } from './validation.ts';

/**
 * Plain text: first who wrote it, then the message, which can say anything but
 * cannot pass for what is above the line. There is no time in it on purpose:
 * Resend rejects a retry whose content differs from the first one.
 */
export function composeEmail({ id, name, email, message, lang, client }: Contact, last: boolean) {
  const place = join(', ', client.city, client.region, client.country);
  const network = join(' ', client.asOrganization, client.asn !== null && `(AS${client.asn})`);

  const details = [
    ['From', `${name} <${email}>`],
    ['Language', join(' | ', lang, client.acceptLanguage)],
    ['Place', join(' | ', place, client.timezone)],
    ['Network', join(' | ', client.ip, network)],
    ['Browser', client.userAgent],
    ['Referer', client.referer],
    ['Id', join(' | ', id, client.rayId && `ray ${client.rayId}`)],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`);

  const notice = last
    ? ['This is the last email of the day: until midnight UTC, new messages are only stored in the database.', '']
    : [];

  return {
    subject: `[mapineda48.com] Message from ${name}`,
    text: [...notice, ...details, '', '---', '', message, ''].join('\n'),
  };
}

function join(separator: string, ...parts: (string | null | false)[]): string {
  return parts.filter(Boolean).join(separator);
}
