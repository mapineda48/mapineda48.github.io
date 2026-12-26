import { Resend } from 'resend';
import type { Mailer } from './contact.ts';
import { composeEmail } from './email.ts';

export function resendMailer(config: { apiKey: string; from: string; to: string }): Mailer {
  return {
    async send(contact, last, signal) {
      // Created here because it throws without a key, and that must be a failed email, not a crash.
      const { data, error } = await new Resend(config.apiKey).emails.send(
        {
          from: config.from,
          to: config.to,
          replyTo: contact.email,
          tags: [{ name: 'source', value: 'contact' }],
          ...composeEmail(contact, last),
        },
        { idempotencyKey: `contact/${contact.id}`, signal },
      );
      if (data?.id) return { kind: 'sent', providerId: data.id, detail: null };

      // Only the error's code: its message can quote addresses.
      const code = /^[a-z_]{1,64}$/.test(error?.name ?? '') ? error!.name : 'unknown';
      return { kind: 'failed', providerId: null, detail: signal.aborted ? 'timeout' : code };
    },
  };
}
