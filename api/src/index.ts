import { app } from '@azure/functions';
import { handleContact, uncountedEmails } from './contact.ts';
import { neonDatabase } from './database.ts';
import { resendMailer } from './mailer.ts';
import { purgeOldMessages } from './retention.ts';

const env = process.env;
const database = neonDatabase(env.DATABASE_URL ?? '');
const mailer = resendMailer({
  apiKey: env.RESEND_API_KEY ?? '',
  from: env.CONTACT_FROM ?? '',
  to: env.CONTACT_TO ?? '',
});
const takeUncounted = uncountedEmails();

app.http('contact', {
  methods: ['POST'],
  route: 'contact',
  authLevel: 'anonymous',
  handler: (request, context) =>
    handleContact(request, {
      gatewaySecret: env.GATEWAY_SECRET ?? '',
      database,
      mailer,
      takeUncounted,
      timeout: AbortSignal.timeout,
      log: (id, outcome) => context.log(JSON.stringify({ id, outcome })),
    }),
});

// Every day at 08:00 UTC, when it is night in Colombia.
app.timer('purge', {
  schedule: '0 0 8 * * *',
  handler: (_timer, context) =>
    purgeOldMessages({
      database,
      timeout: AbortSignal.timeout,
      log: (id, outcome) => context.log(JSON.stringify({ id, outcome })),
    }),
});
