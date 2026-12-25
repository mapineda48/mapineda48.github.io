// Both values are public: they travel in every page that sends a message.

/** The gateway that checks a message and passes it on. */
export const ENDPOINT: string =
  (import.meta.env.DEV && import.meta.env.PUBLIC_CONTACT_ENDPOINT) || 'https://api.mapineda48.com/contact';

/** Turnstile widget, from `terraform output contact_turnstile_site_key`. */
export const SITE_KEY = '0x4AAAAAAHBvRCVVE8RJv0A6';
