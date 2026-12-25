// Both values are public: they travel in every page that sends a message.

/** The gateway that checks a message and passes it on. */
export const ENDPOINT: string =
  (import.meta.env.DEV && import.meta.env.PUBLIC_CONTACT_ENDPOINT) || 'https://api.mapineda48.com/contact';

// TODO: put the real Turnstile site key in SITE_KEY before going live. This is Cloudflare's test
// key: it always passes here, and the real gateway rejects its token.
export const SITE_KEY = '1x00000000000000000000AA';
