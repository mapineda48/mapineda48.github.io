import { linkedin, type ContactCopy } from '../i18n';
import { ENDPOINT } from './config';
import { createChallenge } from './turnstile';

type Field = 'name' | 'email' | 'message';
type Input = HTMLInputElement | HTMLTextAreaElement;
type Failure = keyof ContactCopy['failures'];

/** After this long, say why it is taking so long: the server sleeps when nobody writes. */
const SLOW = 5_000;
const LIMIT = 30_000;
/** The send button opens right under the pointer: this tells a double click from a wish to send. */
const DOUBLE_CLICK = 500;

const FAILURES: Record<number, Failure> = { 400: 'invalid', 403: 'challenge', 413: 'too_large', 429: 'rate' };

export function startContact(dialog: HTMLDialogElement, opener: HTMLElement, copy: ContactCopy) {
  const find = <T extends Element>(name: string) => dialog.querySelector<T>(`[data-${name}]`)!;
  const title = find<HTMLElement>('title');
  const form = find<HTMLFormElement>('form');
  const button = find<HTMLButtonElement>('send');
  const status = find<HTMLElement>('status');
  const reply = find<HTMLElement>('reply');
  const inputs = [...form.querySelectorAll<Input>('[data-field]')];
  const about = find<HTMLElement>('about');
  const info = find<HTMLButtonElement>('info');
  const privacy = find<HTMLElement>('privacy');

  let sending = false;
  /** True while the message is on its way, when closing no longer stops it. */
  let away = false;
  let opened = 0;

  const say = (text: string) => {
    const [before, after] = text.split('{linkedin}');
    status.classList.toggle('is-quiet', text === copy.sending);
    status.replaceChildren(before);
    if (after !== undefined) {
      const link = document.createElement('a');
      link.href = linkedin.href;
      link.textContent = linkedin.label;
      // Another tab, so that the draft stays in this one.
      link.target = '_blank';
      link.rel = 'noopener';
      status.append(link, after);
    }
    if (text) status.scrollIntoView({ block: 'nearest' });
  };

  const challenge = createChallenge(find('challenge'), () => say(copy.ask));

  // --- fields ----------------------------------------------------------------
  const mark = (input: Input, problem: '' | 'missing' | 'wrong') => {
    const text = problem && copy.fields[input.name as Field][problem];
    const note = document.getElementById(input.getAttribute('aria-describedby')!)!;
    note.textContent = text.replace('{count}', String(input.value.trim().length));
    if (problem) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };

  // The browser does not trim, and it checks a length only after typing.
  const check = (input: Input) => {
    const { length } = input.value.trim();
    if (!length) return 'missing';
    const fits = length >= Number(input.dataset.min) && length <= Number(input.dataset.max);
    return fits && input.validity.valid ? '' : 'wrong';
  };

  const focusWrong = () => inputs.find((i) => i.hasAttribute('aria-invalid'))?.focus();

  for (const input of inputs) {
    // A mark goes away as soon as it is right, and none appears before sending.
    input.addEventListener('input', () => input.hasAttribute('aria-invalid') && mark(input, check(input)));
  }

  // --- what is stored --------------------------------------------------------
  // The mouse and the keyboard only have to reach the icon. A finger cannot hover, so it taps.
  let over = false;
  const explain = (on: boolean) => (privacy.hidden = !on);

  about.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    over = true;
    explain(true);
  });
  about.addEventListener('pointerleave', () => {
    if (!over) return;
    over = false;
    explain(info.matches(':focus-visible'));
  });
  info.addEventListener('focus', () => info.matches(':focus-visible') && explain(true));
  info.addEventListener('blur', (event) => {
    // A tap on the text gives the focus to the dialog, and that is no reason to close it.
    const next = event.relatedTarget as Node | null;
    if (next && !next.contains(info) && !over) explain(false);
  });
  info.addEventListener('click', () => explain(over || Boolean(privacy.hidden)));
  dialog.addEventListener('pointerdown', (event) => about.contains(event.target as Node) || explain(false));

  // Escape closes only the text first. On the document, so that it works wherever the focus is.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || privacy.hidden) return;
    event.preventDefault();
    explain(false);
  });

  // --- sending ---------------------------------------------------------------
  const deliver = async (): Promise<Failure | 'cancelled' | null> => {
    const pass = await challenge.take();
    if ('failure' in pass) return pass.failure;
    away = true;
    say(copy.sending);
    const slow = setTimeout(() => say(copy.slow), SLOW);
    try {
      const data = new FormData(form);
      const text = (name: string) => String(data.get(name)).trim();
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        signal: AbortSignal.timeout(LIMIT),
        body: JSON.stringify({
          name: text('name'),
          email: text('email'),
          message: text('message'),
          lang: document.documentElement.lang,
          website: data.get('website'),
          token: pass.token,
        }),
      });
      if (response.status === 202) return null;
      if (response.status === 400) {
        const wrong: unknown = (await response.json().catch(() => null))?.fields;
        for (const input of inputs) if (Array.isArray(wrong) && wrong.includes(input.name)) mark(input, 'wrong');
      }
      return FAILURES[response.status] ?? 'unavailable';
    } catch (error) {
      return (error as Error).name === 'TimeoutError' ? 'timeout' : 'network';
    } finally {
      clearTimeout(slow);
    }
  };

  const busy = (on: boolean) => {
    sending = on;
    // Not `disabled`, which would drop the focus.
    button.setAttribute('aria-disabled', String(on));
    button.textContent = on ? copy.sending : copy.send;
    for (const input of inputs) input.readOnly = on;
  };

  const confirm = () => {
    title.textContent = copy.sent;
    reply.textContent = copy.reply.replace('{email}', () => String(new FormData(form).get('email')).trim());
    form.hidden = true;
    if (dialog.open) title.focus();
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending || event.timeStamp - opened < DOUBLE_CLICK) return;
    say('');
    for (const input of inputs) mark(input, check(input));
    if (inputs.some((i) => i.hasAttribute('aria-invalid'))) return focusWrong();

    busy(true);
    say(copy.sending);
    const failure = await deliver();
    busy(false);
    away = false;
    say('');
    if (!failure) return confirm();
    if (failure === 'cancelled') return;
    challenge.reset();
    say(copy.failures[failure]);
    if (failure === 'invalid' && dialog.open) focusWrong();
  });

  // --- opening and closing ---------------------------------------------------
  opener.addEventListener('click', async (event) => {
    opened = event.timeStamp;
    dialog.showModal();
    // On a touch screen the keyboard would cover the form before anyone has seen it.
    if (form.hidden || matchMedia('(hover: none)').matches) title.focus();
    else inputs[0].focus();
    const ready = form.hidden || (await challenge.prepare());
    if (!ready && dialog.open && !sending) say(copy.failures.blocked);
  });

  find('close').addEventListener('click', () => dialog.close());

  // Only a press that starts on the backdrop closes: selecting text may end there.
  let outside = false;
  dialog.addEventListener('pointerdown', (event) => (outside = event.target === dialog));
  dialog.addEventListener('click', (event) => outside && event.target === dialog && dialog.close());

  dialog.addEventListener('close', () => {
    over = false;
    explain(false);
    opener.focus();
    if (sending) {
      if (!away) challenge.cancel();
      return;
    }
    say('');
    if (!form.hidden) return;
    // It was delivered and seen: the next opening starts over.
    form.reset();
    form.hidden = false;
    reply.textContent = '';
    title.textContent = copy.title;
  });
}
