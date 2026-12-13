export const translations = {
  en: {
    meta: {
      title: 'Miguel Pineda — AI & Solutions Architect',
      description:
        'AI & Solutions Architect designing resilient enterprise systems, production AI agents, and cloud foundations built to scale.',
    },
    nav: {
      brand: 'Miguel Pineda',
      work: 'Work',
      contact: 'Contact',
      langSwitch: 'ES',
      langTitle: 'Cambiar a Español',
    },
    hero: {
      titleLines: ['AI & Solutions', 'Architect.'],
      statement: 'I design resilient enterprise systems, production AI agents, and cloud foundations built to scale.',
      disciplines: ['AI Agents', 'Multi-Tenant Core', 'Cloud & Terraform'],
      location: 'Colombia · Global',
      cta: 'Start a conversation',
    },
    work: {
      heading: 'Selected Work',
      items: [
        {
          id: 'agape' as const,
          name: 'agape.js',
          role: 'High-speed ESM runtime with strict module isolation.',
          tech: 'Node.js · TypeScript',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear' as const,
          name: 'swisswear',
          role: 'Enterprise Clean Architecture blueprint on .NET 10 and Azure.',
          tech: '.NET 10 · Azure',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops' as const,
          name: 'devops',
          role: 'Declarative cloud infrastructure and self-hosted observability.',
          tech: 'Terraform · Cloudflare',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    contact: {
      heading: 'Let’s architect what’s next.',
      email: 'mapineda48@gmail.com',
      copy: 'Copy',
      copied: 'Copied',
      location: 'Colombia · Remote Worldwide',
      socials: [
        { label: 'GitHub', href: 'https://github.com/mapineda48' },
        { label: 'LinkedIn', href: 'https://linkedin.com/in/mapineda48' },
        { label: 'X', href: 'https://twitter.com/mapineda48' },
      ],
      copyright: '© 2026 Miguel Angel Pineda',
    },
  },

  es: {
    meta: {
      title: 'Miguel Pineda — Arquitecto de Sistemas e IA',
      description:
        'Arquitecto de Sistemas e IA diseñando plataformas empresariales resilientes, agentes de IA en producción e infraestructura cloud escalable.',
    },
    nav: {
      brand: 'Miguel Pineda',
      work: 'Proyectos',
      contact: 'Contacto',
      langSwitch: 'EN',
      langTitle: 'Switch to English',
    },
    hero: {
      titleLines: ['Arquitecto de', 'Sistemas e IA.'],
      statement: 'Diseño sistemas empresariales resilientes, agentes de IA en producción e infraestructura cloud que escala sin fricción.',
      disciplines: ['Agentes IA', 'Core Multi-Tenant', 'Cloud & Terraform'],
      location: 'Colombia · Global',
      cta: 'Iniciar conversación',
    },
    work: {
      heading: 'Proyectos',
      items: [
        {
          id: 'agape' as const,
          name: 'agape.js',
          role: 'Framework ESM veloz con aislamiento estricto de módulos.',
          tech: 'Node.js · TypeScript',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear' as const,
          name: 'swisswear',
          role: 'Arquitectura empresarial limpia sobre .NET 10 y Azure.',
          tech: '.NET 10 · Azure',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops' as const,
          name: 'devops',
          role: 'Infraestructura cloud declarativa y observabilidad propia.',
          tech: 'Terraform · Cloudflare',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    contact: {
      heading: 'Arquitectemos lo que sigue.',
      email: 'mapineda48@gmail.com',
      copy: 'Copiar',
      copied: 'Copiado',
      location: 'Colombia · Remoto Global',
      socials: [
        { label: 'GitHub', href: 'https://github.com/mapineda48' },
        { label: 'LinkedIn', href: 'https://linkedin.com/in/mapineda48' },
        { label: 'X', href: 'https://twitter.com/mapineda48' },
      ],
      copyright: '© 2026 Miguel Angel Pineda',
    },
  },
} as const;

export type Lang = keyof typeof translations;
export type T = (typeof translations)[Lang];
