import { composeEmail } from './email.js';

export function resendMailer({ apiKey, from, to }) {
  return {
    /** `last` says that it is the last email of the day. */
    async send(contact, last, signal) {
      let result;
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `contact/${contact.id}`,
            'User-Agent': 'contact-form', // Resend answers 403 without one, and Workers does not add it
          },
          body: JSON.stringify({
            from,
            to,
            reply_to: contact.email,
            tags: [{ name: 'source', value: 'contact' }],
            ...composeEmail(contact, last),
          }),
          redirect: 'manual', // following one could send the message somewhere else
          signal,
        });
        result = await response.json();
        if (response.ok && result.id) return { kind: 'sent', providerId: result.id, detail: null };
      } catch {
        return { kind: 'failed', providerId: null, detail: signal.aborted ? 'timeout' : 'application_error' };
      }

      // Only the error's code: its message can quote addresses.
      const code = /^[a-z_]{1,64}$/.test(result?.name ?? '') ? result.name : 'unknown';
      return { kind: 'failed', providerId: null, detail: code };
    },
  };
}
