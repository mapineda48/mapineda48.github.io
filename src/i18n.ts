export const contact = {
  email: 'mapineda48@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/mapineda48' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/apinedavegamiguel/' },
  ],
};

export const translations = {
  en: {
    path: '/',
    title: 'Miguel Pineda, full-stack software engineer',
    description:
      'Full-stack software engineer in Colombia. I build web applications with TypeScript, .NET and Azure, and answer for what ships.',
    role: 'Full-stack software engineer',
    pitch:
      'I build web applications with TypeScript, .NET and Azure. AI writes part of the code. I set the direction, review it and answer for what ships.',
    place: 'I work remotely from Colombia.',
    pause: 'Pause motion',
    play: 'Resume motion',
    other: { label: 'Español', lang: 'es', path: '/es/' },
  },
  es: {
    path: '/es/',
    title: 'Miguel Pineda, desarrollador de software full-stack',
    description:
      'Desarrollador de software full-stack en Colombia. Construyo aplicaciones web con TypeScript, .NET y Azure, y respondo por lo que sale a producción.',
    role: 'Desarrollador de software full-stack',
    pitch:
      'Construyo aplicaciones web con TypeScript, .NET y Azure. La IA escribe parte del código. Yo marco la dirección, lo reviso y respondo por lo que sale a producción.',
    place: 'Trabajo en remoto desde Colombia.',
    pause: 'Pausar movimiento',
    play: 'Reanudar movimiento',
    other: { label: 'English', lang: 'en', path: '/' },
  },
} as const;

export type Lang = keyof typeof translations;
