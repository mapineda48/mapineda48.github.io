export const translations = {
  en: {
    meta: {
      title: 'Miguel Pineda — AI & Solutions Architect',
      description:
        'AI & Solutions Architect designing intelligent systems, multi-tenant platforms, and declarative cloud infrastructure.',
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
      statement: 'Intelligent systems, multi-tenant platforms, and declarative cloud infrastructure.',
      disciplines: ['AI Agents', 'System Architecture', 'Cloud & IaC'],
      location: 'Colombia · Worldwide',
      cta: 'Contact',
      imageAlt: 'Black-and-white architectural photograph of a silent raw concrete hall sliced by diagonal morning sunlight',
    },
    work: {
      heading: 'Selected Work',
      items: [
        {
          id: 'agape',
          name: 'agape.js',
          role: 'Modular ESM runtime built for speed and isolation.',
          tech: 'TypeScript',
          image: '/images/project-agape.jpg',
          alt: 'Black-and-white architectural photograph of rhythmic vertical metal louvers and dark glass fins',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear',
          name: 'swisswear',
          role: 'Clean Architecture reference on .NET 10 and Azure.',
          tech: 'C# · .NET 10',
          image: '/images/project-swisswear.jpg',
          alt: 'Black-and-white upward architectural photograph of concentric concrete spiral curves toward a skylight',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops',
          name: 'devops',
          role: 'Declarative Terraform infrastructure and monitoring.',
          tech: 'Terraform · Azure',
          image: '/images/project-devops.jpg',
          alt: 'Black-and-white architectural photograph of symmetrical concrete and dark steel cantilevered colonnade',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    contact: {
      heading: 'Available for select engagements.',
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
      title: 'Miguel Pineda — Arquitecto de Soluciones e IA',
      description:
        'Arquitecto de Soluciones e IA diseñando sistemas inteligentes, plataformas multi-tenant e infraestructura cloud declarativa.',
    },
    nav: {
      brand: 'Miguel Pineda',
      work: 'Obra',
      contact: 'Contacto',
      langSwitch: 'EN',
      langTitle: 'Switch to English',
    },
    hero: {
      titleLines: ['Arquitecto de', 'Soluciones e IA.'],
      statement: 'Sistemas inteligentes, plataformas multi-tenant e infraestructura cloud declarativa.',
      disciplines: ['Agentes IA', 'Arquitectura de Sistemas', 'Cloud & IaC'],
      location: 'Colombia · Global',
      cta: 'Contacto',
      imageAlt: 'Fotografía arquitectónica en blanco y negro de una galería de concreto cortada por un haz diagonal de luz solar',
    },
    work: {
      heading: 'Obra Seleccionada',
      items: [
        {
          id: 'agape',
          name: 'agape.js',
          role: 'Runtime ESM modular diseñado para velocidad y aislamiento.',
          tech: 'TypeScript',
          image: '/images/project-agape.jpg',
          alt: 'Fotografía arquitectónica en blanco y negro de lamas verticales rítmicas de metal y vidrio oscuro',
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          id: 'swisswear',
          name: 'swisswear',
          role: 'Referencia de Clean Architecture en .NET 10 y Azure.',
          tech: 'C# · .NET 10',
          image: '/images/project-swisswear.jpg',
          alt: 'Fotografía arquitectónica en blanco y negro mirando hacia arriba por un atrio espiral de concreto',
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          id: 'devops',
          name: 'devops',
          role: 'Infraestructura declarativa en Terraform y observabilidad.',
          tech: 'Terraform · Azure',
          image: '/images/project-devops.jpg',
          alt: 'Fotografía arquitectónica en blanco y negro de una columnata simétrica de concreto y acero oscuro',
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    contact: {
      heading: 'Disponible para proyectos selectos.',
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
