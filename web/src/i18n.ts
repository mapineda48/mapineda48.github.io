export const github = { label: 'GitHub', href: 'https://github.com/mapineda48' };
export const linkedin = { label: 'LinkedIn', href: 'https://www.linkedin.com/in/apinedavegamiguel/' };

export const translations = {
  en: {
    path: '/',
    image: '/og.jpg',
    title: 'Miguel Pineda, full-stack software engineer',
    description:
      'Full-stack software engineer in Colombia. I build web applications with TypeScript, .NET and Azure, and answer for what ships.',
    role: 'Full-stack software engineer',
    pitch:
      'I build web applications with TypeScript, .NET and Azure. AI writes part of the code. I set the direction, review it and answer for what ships.',
    pause: 'Pause motion',
    play: 'Resume motion',
    other: { label: 'Español', lang: 'es', path: '/es/' },
    contact: {
      title: 'Write to me',
      close: 'Close',
      name: 'Name',
      email: 'Email',
      message: 'Message',
      about: 'What I store',
      privacy:
        'I store your message with your IP address, approximate location, network and browser, to follow up and prevent abuse. That record is deleted after 3 months. If you want it deleted sooner, just ask me.',
      send: 'Send',
      sending: 'Sending…',
      slow: 'The server may be starting up. Give it up to 30 seconds.',
      ask: 'Complete the check above and your message will be sent.',
      sent: 'Message sent',
      reply: 'I will reply to {email}.',
      fields: {
        name: { missing: 'Write your name.', wrong: 'Use 100 characters at most.' },
        email: { missing: 'Write your email.', wrong: 'This email looks incomplete or mistyped.' },
        message: { missing: 'Write your message.', wrong: 'Write between 10 and 5000 characters. This has {count}.' },
      },
      failures: {
        invalid: 'The server did not accept the message. Check the fields and send it again.',
        challenge: 'The spam check failed or expired. Send it again.',
        too_large: 'The message is too big. Shorten it and send it again.',
        rate: 'Too many messages for now. Try again later, or write to me on {linkedin}.',
        unavailable: 'It could not be sent. Try again later, or write to me on {linkedin}.',
        timeout: 'The server took too long, so your message may not have arrived. Try again in a minute.',
        network: 'The server cannot be reached. Check your connection and try again.',
        blocked:
          'The spam check did not load, and the form needs it. Allow challenges.cloudflare.com in your blocker, or write to me on {linkedin}.',
      },
    },
  },
  es: {
    path: '/es/',
    image: '/og-es.jpg',
    title: 'Miguel Pineda, desarrollador de software full-stack',
    description:
      'Desarrollador de software full-stack en Colombia. Construyo aplicaciones web con TypeScript, .NET y Azure, y respondo por lo que sale a producción.',
    role: 'Desarrollador de software full-stack',
    pitch:
      'Construyo aplicaciones web con TypeScript, .NET y Azure. La IA escribe parte del código. Yo marco la dirección, lo reviso y respondo por lo que sale a producción.',
    pause: 'Pausar movimiento',
    play: 'Reanudar movimiento',
    other: { label: 'English', lang: 'en', path: '/' },
    contact: {
      title: 'Escríbeme',
      close: 'Cerrar',
      name: 'Nombre',
      email: 'Correo',
      message: 'Mensaje',
      about: 'Qué guardo',
      privacy:
        'Guardo tu mensaje con tu dirección IP, tu ubicación aproximada, tu red y tu navegador, para darle seguimiento y evitar abusos. Ese registro se borra a los 3 meses. Si quieres que lo borre antes, pídemelo.',
      send: 'Enviar',
      sending: 'Enviando…',
      slow: 'Puede que el servidor esté arrancando. Dale hasta 30 segundos.',
      ask: 'Completa la verificación de arriba y tu mensaje saldrá.',
      sent: 'Mensaje enviado',
      reply: 'Te responderé a {email}.',
      fields: {
        name: { missing: 'Escribe tu nombre.', wrong: 'Usa 100 caracteres como máximo.' },
        email: { missing: 'Escribe tu correo.', wrong: 'Este correo parece incompleto o mal escrito.' },
        message: { missing: 'Escribe tu mensaje.', wrong: 'Escribe entre 10 y 5000 caracteres. Este tiene {count}.' },
      },
      failures: {
        invalid: 'El servidor no aceptó el mensaje. Revisa los campos y envíalo de nuevo.',
        challenge: 'La verificación contra spam falló o caducó. Envíalo de nuevo.',
        too_large: 'El mensaje es demasiado grande. Acórtalo y envíalo de nuevo.',
        rate: 'Hay demasiados mensajes por ahora. Inténtalo más tarde o escríbeme por {linkedin}.',
        unavailable: 'No se pudo enviar. Inténtalo más tarde o escríbeme por {linkedin}.',
        timeout: 'El servidor tardó demasiado y puede que tu mensaje no haya llegado. Inténtalo de nuevo en un minuto.',
        network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
        blocked:
          'La verificación contra spam no cargó y el formulario la necesita. Permite challenges.cloudflare.com en tu bloqueador o escríbeme por {linkedin}.',
      },
    },
  },
} as const;

export type Lang = keyof typeof translations;
export type ContactCopy = (typeof translations)[Lang]['contact'];
