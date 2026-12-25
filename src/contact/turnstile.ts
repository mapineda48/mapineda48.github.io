import { SITE_KEY } from './config';

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const PATIENCE = 15_000;

interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string | undefined;
  reset(id: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** `blocked`: Turnstile never loaded. `cancelled`: nobody is waiting any more. */
export type Pass = { token: string } | { failure: 'blocked' | 'challenge' | 'cancelled' };

export interface Challenge {
  /** Gets a token ready. False if Turnstile cannot load. */
  prepare(): Promise<boolean>;
  /** Hands out a token, waiting for it if needed. */
  take(): Promise<Pass>;
  cancel(): void;
  reset(): void;
}

let loading: Promise<Turnstile | null> | null = null;

/** Loads the script once. After a failure, the next call tries again. */
const load = () =>
  (loading ??= new Promise((resolve) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement('script');
    const end = () => {
      clearTimeout(timer);
      const api = window.turnstile ?? null;
      if (!api) {
        loading = null;
        script.remove();
      }
      resolve(api);
    };
    const timer = setTimeout(end, PATIENCE);
    script.onload = script.onerror = end;
    script.src = SRC;
    document.head.append(script);
  }));

export function createChallenge(box: HTMLElement, onAsk: () => void): Challenge {
  let api: Turnstile | null = null;
  let id: string | undefined;
  let token = '';
  /** The last token was handed out, and each one works only once. */
  let spent = false;
  let asking = false;
  let waiting: ((pass: Pass) => void) | null = null;
  let timer = 0;

  const settle = (pass: Pass) => {
    clearTimeout(timer);
    waiting?.(pass);
    waiting = null;
  };

  const hand = (value: string) => {
    token = '';
    spent = true;
    settle({ token: value });
  };

  const ask = (on: boolean) => {
    asking = on;
    box.classList.toggle('is-asking', on);
    if (!on || !waiting) return;
    // A person is solving it: no hurry now.
    clearTimeout(timer);
    onAsk();
  };

  const reset = () => {
    token = '';
    spent = false;
    ask(false);
    if (id !== undefined) api?.reset(id);
  };

  const fail = () => {
    settle({ failure: 'challenge' });
    return true; // Handled: nothing to log.
  };

  const prepare = async () => {
    api = await load();
    if (!api) return false;
    if (spent) reset();
    // Without a width the dialog was closed in the meantime; the next opening does it.
    if (id !== undefined || !box.clientWidth) return true;
    id = api.render(box, {
      sitekey: SITE_KEY,
      action: 'contact',
      language: document.documentElement.lang,
      theme: 'light',
      appearance: 'interaction-only',
      size: box.clientWidth < 300 ? 'compact' : 'flexible',
      'response-field': false,
      callback: (value: string) => {
        if (waiting) hand(value);
        else token = value;
      },
      'expired-callback': () => {
        token = '';
      },
      'before-interactive-callback': () => ask(true),
      'after-interactive-callback': () => ask(false),
      'error-callback': fail,
      'unsupported-callback': fail,
    });
    return true;
  };

  const take = () =>
    new Promise<Pass>((resolve) => {
      waiting = resolve;
      void prepare().then((ready) => {
        if (!waiting) return;
        if (!ready) return settle({ failure: 'blocked' });
        if (token) return hand(token);
        clearTimeout(timer);
        timer = window.setTimeout(fail, PATIENCE);
        if (asking) ask(true);
      });
    });

  return { prepare, take, reset, cancel: () => settle({ failure: 'cancelled' }) };
}
