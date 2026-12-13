export const translations = {
  en: {
    meta: {
      title: 'Miguel Pineda — AI & Solutions Architect',
      description:
        'AI & Solutions Architect designing resilient systems, production AI agents, and cloud foundations built to scale.',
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
      statement: 'I design resilient systems, production AI agents, and cloud foundations built to scale.',
      disciplines: ['AI Agents', 'Multi-Tenant Core', 'Cloud & Terraform'],
      location: 'Colombia · Global',
      cta: 'Start a conversation',
      imageAlt: 'Nocturnal architectural photograph of dark basalt stone walls sliced by a thin vertical warm amber light',
    },
    work: {
      heading: 'Selected Work',
      items: [
        {
          id: 'agape',
          name: 'agape.js',
          role: 'High-speed ESM runtime with strict module isolation.',
          tech: 'Node.js · TypeScript',
          image: '/images/work-agape-dark.jpg',
          alt: 'Dark architectural photograph of matte black aluminum vertical fins catching warm amber grazing light',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear',
          name: 'swisswear',
          role: 'Enterprise Clean Architecture blueprint on .NET 10 and Azure.',
          tech: '.NET 10 · Azure',
          image: '/images/work-swisswear-dark.jpg',
          alt: 'Nocturnal architectural photograph of a dark bronze and slate concentric circular atrium with warm amber oculus',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops',
          name: 'devops',
          role: 'Declarative cloud infrastructure and self-hosted observability.',
          tech: 'Terraform · Cloudflare',
          image: '/images/work-devops-dark.jpg',
          alt: 'Twilight architectural photograph of dark steel cantilevered beams and concrete columns with subtle warm lighting',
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
        'Arquitecto de Sistemas e IA diseñando plataformas resilientes, agentes de IA en producción e infraestructura cloud escalable.',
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
      statement: 'Diseño sistemas resilientes, agentes de IA en producción e infraestructura cloud que escala sin fricción.',
      disciplines: ['Agentes IA', 'Core Multi-Tenant', 'Cloud & Terraform'],
      location: 'Colombia · Global',
      cta: 'Iniciar conversación',
      imageAlt: 'Fotografía arquitectónica nocturna de muros de basalto oscuro cortados por una línea vertical de luz ámbar cálida',
    },
    work: {
      heading: 'Proyectos',
      items: [
        {
          id: 'agape',
          name: 'agape.js',
          role: 'Framework ESM veloz con aislamiento estricto de módulos.',
          tech: 'Node.js · TypeScript',
          image: '/images/work-agape-dark.jpg',
          alt: 'Fotografía arquitectónica oscura de lamas verticales de aluminio negro mate con reflejo cálido ámbar',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear',
          name: 'swisswear',
          role: 'Arquitectura empresarial limpia sobre .NET 10 y Azure.',
          tech: '.NET 10 · Azure',
          image: '/images/work-swisswear-dark.jpg',
          alt: 'Fotografía arquitectónica nocturna de un atrio concéntrico en bronce oscuro y pizarra con luz ámbar cenital',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops',
          name: 'devops',
          role: 'Infraestructura cloud declarativa y observabilidad propia.',
          tech: 'Terraform · Cloudflare',
          image: '/images/work-devops-dark.jpg',
          alt: 'Fotografía arquitectónica crepuscular de vigas de acero oscuro y columnas de concreto con iluminación cálida sutil',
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
