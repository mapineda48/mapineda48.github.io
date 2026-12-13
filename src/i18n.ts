export const translations = {
  en: {
    meta: {
      title: 'Miguel Pineda — AI & Solutions Architect',
      description:
        'AI & Solutions Architect designing intelligent systems, cloud foundations, and scalable products.',
    },
    nav: {
      brand: 'Miguel Pineda',
      work: 'Work',
      contact: 'Contact',
      langSwitch: 'ES',
      langTitle: 'Cambiar a Español',
      themeAria: 'Toggle light and dark theme',
    },
    hero: {
      status: 'Available · Colombia',
      titleStart: 'AI & Solutions',
      titleAccent: 'Architect.',
      line: 'Intelligent systems, cloud architecture, and scalable platforms.',
      ctaPrimary: 'Get in touch',
      ctaSecondary: 'Selected work',
      imageAlt: 'Minimalist architectural sculpture in travertine stone, dark titanium, and frosted glass',
    },
    focus: {
      items: [
        { num: '01', title: 'AI Systems', line: 'Production agents, RAG & automation.' },
        { num: '02', title: 'Architecture', line: 'Multi-tenant cores & clean boundaries.' },
        { num: '03', title: 'Cloud & IaC', line: 'Terraform, Azure & zero-drift infra.' },
      ],
    },
    work: {
      heading: 'Selected Work',
      items: [
        {
          name: 'agape.js',
          line: 'Fast, module-isolated ESM framework.',
          tag: 'TypeScript',
          image: '/images/work-agape.jpg',
          alt: 'Three separated stone and obsidian blocks connected by a thin glass bridge',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          name: 'swisswear',
          line: 'Clean Architecture on .NET 10 & Azure.',
          tag: '.NET 10 · Azure',
          image: '/images/work-swisswear.jpg',
          alt: 'Concentric stone, titanium, and smoked glass rings representing layered architecture',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          name: 'devops',
          line: 'Declarative Terraform cloud & monitoring.',
          tag: 'Terraform · Cloud',
          image: '/images/work-devops.jpg',
          alt: 'Harmonious stepped concrete and basalt architectural terraces in morning light',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    about: {
      stats: [
        { value: '10+', label: 'Years' },
        { value: '50+', label: 'Systems' },
        { value: 'AI · Cloud', label: 'End-to-end' },
      ],
      line: 'From frontend craft to DevOps and AI agents — turning business vision into calm, resilient systems.',
    },
    contact: {
      headingStart: 'Let’s build something',
      headingAccent: 'lasting.',
      email: 'mapineda48@gmail.com',
      copy: 'Copy email',
      copied: 'Copied',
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
      title: 'Miguel Pineda — Arquitecto de Soluciones e IA',
      description:
        'Arquitecto de Soluciones e IA diseñando sistemas inteligentes, infraestructura cloud y productos escalables.',
    },
    nav: {
      brand: 'Miguel Pineda',
      work: 'Proyectos',
      contact: 'Contacto',
      langSwitch: 'EN',
      langTitle: 'Switch to English',
      themeAria: 'Cambiar entre tema claro y oscuro',
    },
    hero: {
      status: 'Disponible · Colombia',
      titleStart: 'Arquitecto de',
      titleAccent: 'Soluciones e IA.',
      line: 'Sistemas inteligentes, arquitectura cloud y plataformas escalables.',
      ctaPrimary: 'Hablemos',
      ctaSecondary: 'Ver proyectos',
      imageAlt: 'Escultura arquitectónica minimalista en piedra travertino, titanio oscuro y vidrio esmerilado',
    },
    focus: {
      items: [
        { num: '01', title: 'Sistemas IA', line: 'Agentes en producción, RAG y automatización.' },
        { num: '02', title: 'Arquitectura', line: 'Cores multi-tenant y fronteras limpias.' },
        { num: '03', title: 'Cloud & IaC', line: 'Terraform, Azure e infraestructura cero-drift.' },
      ],
    },
    work: {
      heading: 'Proyectos',
      items: [
        {
          name: 'agape.js',
          line: 'Framework ESM veloz con aislamiento de módulos.',
          tag: 'TypeScript',
          image: '/images/work-agape.jpg',
          alt: 'Tres bloques geométricos separados unidos por un puente delgado de vidrio',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          name: 'swisswear',
          line: 'Referencia Clean Architecture en .NET 10 y Azure.',
          tag: '.NET 10 · Azure',
          image: '/images/work-swisswear.jpg',
          alt: 'Anillos concéntricos de piedra, titanio y vidrio ahumado representando capas limpias',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          name: 'devops',
          line: 'Infraestructura Terraform para Azure y Cloudflare.',
          tag: 'Terraform · Cloud',
          image: '/images/work-devops.jpg',
          alt: 'Terrazas arquitectónicas escalonadas de concreto y basalto bajo luz matinal',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    about: {
      stats: [
        { value: '10+', label: 'Años' },
        { value: '50+', label: 'Sistemas' },
        { value: 'IA · Cloud', label: 'De principio a fin' },
      ],
      line: 'Del frontend al DevOps y los agentes IA — convirtiendo visión de negocio en software sólido.',
    },
    contact: {
      headingStart: 'Construyamos algo',
      headingAccent: 'que perdure.',
      email: 'mapineda48@gmail.com',
      copy: 'Copiar correo',
      copied: 'Copiado',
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
