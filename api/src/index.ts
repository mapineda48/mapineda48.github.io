import { app } from '@azure/functions';
import { handleContact } from './contact.ts';
import { neonDatabase } from './database.ts';
import { resendMailer } from './mailer.ts';

const env = process.env;
const database = neonDatabase(env.DATABASE_URL ?? '');
const mailer = resendMailer({
  apiKey: env.RESEND_API_KEY ?? '',
  from: env.CONTACT_FROM ?? '',
  to: env.CONTACT_TO ?? '',
});

app.http('contact', {
  methods: ['POST'],
  route: 'contact',
  authLevel: 'anonymous',
  handler: (request, context) =>
    handleContact(request, {
      gatewaySecret: env.GATEWAY_SECRET ?? '',
      database,
      mailer,
      timeout: AbortSignal.timeout,
      log: (id, outcome) => context.log(JSON.stringify({ id, outcome })),
    }),
});
