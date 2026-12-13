export interface BlueprintNode {
  id: string;
  code: string;
  label: string;
  layer: string;
  summary: string;
  guarantee: string;
  stack: string[];
}

export interface BlueprintPreset {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  latency: string;
  sla: string;
  nodes: BlueprintNode[];
}

export interface AdrEntry {
  id: string;
  status: string;
  domain: string;
  title: string;
  context: string;
  rejected: string;
  decision: string;
  outcome: string;
}

export const translations = {
  en: {
    meta: {
      title: 'Miguel Angel Pineda — AI & Solutions Architect',
      description:
        'Code is now abundant. Architecture is the moat. Principal AI & Solutions Architect designing agentic systems, isolated multi-tenant architectures, and zero-drift cloud infrastructure.',
    },
    nav: {
      name: 'M. A. Pineda',
      role: 'AI & Solutions Architect',
      spec: 'SPEC // 2026',
      links: [
        { href: '#thesis', code: '01', label: 'Thesis' },
        { href: '#practice', code: '02', label: 'Practice' },
        { href: '#systems', code: '03', label: 'Systems' },
        { href: '#decisions', code: '04', label: 'ADRs' },
        { href: '#trajectory', code: '05', label: 'Trajectory' },
        { href: '#engage', code: '06', label: 'Engage' },
      ],
      themeVellum: 'Vellum',
      themeBlueprint: 'Blueprint',
      themeAria: 'Toggle between Vellum light mode and Prussian Blueprint dark mode',
      langSwitch: 'ES',
      langAria: 'Cambiar idioma a Español',
    },
    hero: {
      status: 'Accepting Q1–Q2 architecture engagements',
      location: 'Colombia · Global Remote',
      roleEyebrow: 'Principal AI & Solutions Architect',
      headlineLead: 'Code is now abundant.',
      headlineAccent: 'Architecture',
      headlineTail: 'is the moat.',
      sub: 'AI writes syntax in seconds — which means flawed architecture now fails ten times faster. I partner with founders and engineering leaders to design resilient multi-tenant systems, production AI agent workflows, and declarative cloud infrastructure that hold up under real business load.',
      ctaPrimary: 'Commission a Blueprint',
      ctaSecondary: 'Inspect Production Systems',
      metrics: [
        { value: '10+', label: 'Years shipping systems' },
        { value: '50+', label: 'Production deliveries' },
        { value: '4 Layers', label: 'UI · Core · Cloud · AI' },
      ],
      schematic: {
        title: 'LIVE SYSTEM TOPOLOGY // INTERACTIVE BLUEPRINT',
        hint: 'Select a blueprint preset or inspect any architectural node',
        specLabel: 'SELECTED NODE SPECIFICATION',
        guaranteeLabel: 'ARCHITECTURAL INVARIANT',
        stackLabel: 'REFERENCE STACK',
        presets: [
          {
            id: 'ai-platform',
            code: 'BP-01',
            name: 'AI Agent Platform',
            subtitle: 'Probabilistic reasoning wrapped in deterministic system guardrails',
            latency: 'P95 < 420ms tool dispatch',
            sla: 'Zero unvalidated state writes',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Edge & Identity Gate',
                layer: 'Ingress · Zero-Trust',
                summary:
                  'Routes tenant requests at the edge with strict rate limits, token budgets, and prompt-injection screening before invoking model providers.',
                guarantee: 'Per-tenant cost ceilings & zero cross-tenant leakage at ingress.',
                stack: ['Cloudflare', 'Zero-Trust Auth', 'Token Quotas'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Agent Orchestrator',
                layer: 'Reasoning · Tool Sandbox',
                summary:
                  'Coordinates multi-step LLM plans, RAG retrieval, and strictly typed tool contracts with human-in-the-loop checkpoints for high-impact actions.',
                guarantee: 'Every tool invocation validated against strict schemas & audit logs.',
                stack: ['LLM Routing', 'RAG Pipelines', 'Typed Tool Contracts'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Isolated Domain Core',
                layer: 'Deterministic Execution',
                summary:
                  'Executes business invariants inside decoupled modules where state mutations remain predictable, testable, and independent of model drift.',
                guarantee: 'LLMs propose intent; deterministic domain services own state.',
                stack: ['TypeScript ESM', '.NET 10', 'Clean Architecture'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'Multi-Tenant Data & IaC',
                layer: 'Persistence · Governance',
                summary:
                  'Isolates relational records and vector embeddings per tenant inside PostgreSQL, provisioned reproducibly via Terraform with live telemetry.',
                guarantee: 'Full tenant blast-radius isolation & reproducible disaster recovery.',
                stack: ['PostgreSQL', 'Vector Index', 'Terraform · Azure'],
              },
            ],
          },
          {
            id: 'multi-tenant',
            code: 'BP-02',
            name: 'Multi-Tenant SaaS Core',
            subtitle: 'Modular monolith engineered for strict tenant isolation and speed',
            latency: 'P99 < 85ms core API',
            sla: 'Hard schema/row boundaries',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Tenant Router',
                layer: 'Subdomain · Context Binding',
                summary:
                  'Resolves tenant context once at the boundary, stamping immutable correlation IDs and scoping cache keys before reaching application modules.',
                guarantee: 'No downstream service can execute without an explicit tenant context.',
                stack: ['Cloudflare Workers', 'TLS Edge', 'Signed Context'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Module Boundary Bus',
                layer: 'Explicit Contracts',
                summary:
                  'Separates billing, identity, and product domains into isolated native ESM / Clean Architecture modules communicating strictly via contracts.',
                guarantee: 'Zero hidden cross-module imports; ready to split only when metrics demand.',
                stack: ['agape.js', 'Native ESM', 'Event Contracts'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Domain Engine',
                layer: 'High-Throughput Core',
                summary:
                  'Implements idempotent workflows, optimistic concurrency, and domain policies without framework lock-in.',
                guarantee: '100% deterministic replay for financial and operational state transitions.',
                stack: ['Strict TypeScript', 'C# / .NET', 'CQRS Patterns'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'Isolated PostgreSQL',
                layer: 'Storage · Partitioning',
                summary:
                  'Combines tenant-scoped schemas or Row-Level Security with automated backups, connection pooling, and per-tenant metrics.',
                guarantee: 'One noisy tenant never degrades neighbors or compromises data boundaries.',
                stack: ['PostgreSQL RLS', 'PgBouncer', 'Azure Cloud'],
              },
            ],
          },
          {
            id: 'zero-drift',
            code: 'BP-03',
            name: 'Zero-Drift Cloud IaC',
            subtitle: 'Declarative infrastructure from commit to self-hosted observability',
            latency: '< 6 min full env spin-up',
            sla: '100% Git-reproducible state',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Declarative Edge DNS',
                layer: 'Cloudflare · WAF',
                summary:
                  'Defines DNS records, WAF policies, Zero-Trust tunnels, and edge routing entirely as versioned Terraform resources.',
                guarantee: 'Zero manual portal clicks; every rule peer-reviewed in Git.',
                stack: ['Terraform HCL', 'Cloudflare WAF', 'Zero-Trust'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Automated Delivery',
                layer: 'CI/CD · Policy Gates',
                summary:
                  'Validates plan diffs, security scans, immutable container digests, and progressive rollouts automatically on every merge.',
                guarantee: 'Deterministic artifacts promoted identically across staging and production.',
                stack: ['GitHub Actions', 'Docker', 'Container Registry'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Cloud Compute Mesh',
                layer: 'Azure · AWS · K8s',
                summary:
                  'Runs isolated stateless workloads with automated scaling, secret rotation, and least-privilege workload identities.',
                guarantee: 'No static credentials in repos; zero-downtime blue/green releases.',
                stack: ['Azure', 'Kubernetes', 'Managed Identity'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'Self-Hosted Telemetry',
                layer: 'Metrics · Traces · Alerts',
                summary:
                  'Unifies structured logs, latency histograms, and SLO burn-rate alerts so incidents surface before customers notice.',
                guarantee: 'Full-stack visibility without runaway SaaS observability bills.',
                stack: ['OpenTelemetry', 'Prometheus', 'Self-Hosted Stack'],
              },
            ],
          },
        ] satisfies BlueprintPreset[],
      },
    },
    thesis: {
      index: '01',
      label: 'The Thesis',
      titleLead: 'Hiring for syntax is over. Hiring for',
      titleAccent: 'system judgment',
      titleTail: 'is the advantage.',
      lead: 'In 2026, any team can prompt ten thousand lines of code before lunch. Very few can guarantee that those lines form a secure, observable, cost-predictable system six months later.',
      manifesto: [
        'Over more than a decade moving deliberately from frontend craft to backend architecture, DevOps automation, and now AI agent systems, I learned one enduring truth: software rarely fails because of syntax. It fails at the seams — ambiguous boundaries, leaky data models, brittle deployments, and unchecked automation.',
        'My role is to stand between business ambition and engineering reality: translating strategic goals into clean technical specifications, governing AI where it creates real leverage, and building foundations your team can evolve with confidence.',
      ],
      comparison: {
        leftHeader: 'COMMODITIZED BY AI // OUTPUT',
        rightHeader: 'ARCHITECTURAL MOAT // OWNERSHIP',
        rows: [
          {
            old: 'Generating isolated components and CRUD endpoints',
            modern: 'Defining domain boundaries, data isolation, and failure modes',
          },
          {
            old: 'Demo-grade chatbots wired directly to prompts',
            modern: 'Deterministic agent pipelines with schemas, evals, and human gates',
          },
          {
            old: 'Manual cloud dashboards and fragile "works on my machine" setups',
            modern: 'Declarative Terraform IaC, automated CI/CD, and SLO observability',
          },
          {
            old: 'Shipping features faster into compounding technical debt',
            modern: 'De-risking irreversible decisions so velocity stays high at scale',
          },
        ],
      },
    },
    practice: {
      index: '02',
      label: 'Architectural Practice',
      titleLead: 'Four disciplines, unified into',
      titleAccent: 'one technical partner.',
      titleTail: '',
      lead: 'Instead of handing off disconnected decks between AI consultants, backend devs, and cloud contractors, every layer is architected as a single coherent system.',
      pillars: [
        {
          code: 'P-01',
          title: 'AI Agentic Systems & Automation',
          summary:
            'Production AI architecture beyond toy prototypes: multi-agent workflows, domain-grounded RAG, tool-execution sandboxes, evaluation harnesses, and cost/latency governance.',
          deliverables: [
            'Agent topology & guardrail specification',
            'Production RAG & hybrid retrieval pipelines',
            'Automated workflow & decision orchestration',
          ],
          tags: ['AI Agents', 'LLMs', 'RAG', 'Evals'],
        },
        {
          code: 'P-02',
          title: 'Distributed & Multi-Tenant Core',
          summary:
            'High-integrity application backends built around strict module isolation, Clean Architecture, and PostgreSQL multi-tenant data topologies engineered to outlive hype cycles.',
          deliverables: [
            'Domain boundaries & module isolation design',
            'Multi-tenant PostgreSQL & API contracts',
            'TypeScript (ESM) & .NET reference cores',
          ],
          tags: ['PostgreSQL', 'TypeScript ESM', '.NET 10', 'Clean Arch'],
        },
        {
          code: 'P-03',
          title: 'Cloud Infrastructure & Zero-Drift IaC',
          summary:
            'Reproducible cloud environments codified end-to-end. Automated deployment pipelines, container orchestration, edge security, and self-hosted observability without ClickOps.',
          deliverables: [
            'Terraform modules for Azure, AWS & Cloudflare',
            'Zero-downtime CI/CD & Docker/K8s topologies',
            'SLO telemetry, security & FinOps guardrails',
          ],
          tags: ['Terraform', 'Azure / AWS', 'Docker / K8s', 'Cloudflare'],
        },
        {
          code: 'P-04',
          title: 'Executive Strategy & System Audits',
          summary:
            'High-leverage advisory for founders, CTOs, and engineering teams navigating AI adoption, platform rewrites, or scaling bottlenecks before expensive mistakes lock in.',
          deliverables: [
            'Architecture Decision Records (ADRs) & blueprints',
            'AI readiness & legacy bottleneck diagnostics',
            'Fractional Principal Architect leadership',
          ],
          tags: ['ADRs', 'System Audits', 'Fractional CTO', 'Roadmaps'],
        },
      ],
    },
    systems: {
      index: '03',
      label: 'Production Blueprints',
      titleLead: 'Selected systems &',
      titleAccent: 'architectural',
      titleTail: 'references.',
      lead: 'Publicly inspectable engineering artifacts demonstrating boundary discipline, Clean Architecture, and declarative infrastructure in practice.',
      inspectCta: 'Inspect Repository',
      invariantLabel: 'Key Invariant',
      items: [
        {
          code: 'SYS-01',
          name: 'agape.js',
          category: 'Modular Runtime · Open Source',
          headline: 'Strict module isolation and native ESM speed for modern web backends.',
          description:
            'An open-source web application framework architected around explicit module boundaries, zero-bloat native ESM execution, and predictable composition — designed to keep systems fast and decoupled as teams and AI-assisted codebases grow.',
          invariant: 'Every feature lives inside an isolated module with explicit contracts — zero spaghetti coupling.',
          diagramType: 'modular',
          stack: ['TypeScript', 'Node.js Native ESM', 'Modular Architecture'],
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          code: 'SYS-02',
          name: 'swisswear',
          category: 'Enterprise Blueprint · .NET 10',
          headline: 'Reference Clean Architecture implementation on .NET 10, Blazor Server, and Azure.',
          description:
            'A production-oriented reference architecture proving how strict domain separation, dependency inversion, and cloud-ready deployment patterns eliminate framework lock-in inside enterprise commerce and operational platforms.',
          invariant: 'Domain rules remain 100% pure and testable, completely insulated from UI and cloud adapters.',
          diagramType: 'clean',
          stack: ['C#', '.NET 10', 'Blazor Server', 'Azure'],
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          code: 'SYS-03',
          name: 'devops',
          category: 'Infrastructure as Code · Multi-Cloud',
          headline: 'Declarative Terraform infrastructure for Azure, Cloudflare, and self-hosted monitoring.',
          description:
            'A repeatable infrastructure blueprint codifying cloud compute, edge networking, DNS/WAF policies, and self-hosted telemetry stacks — transforming fragile manual operations into auditable, version-controlled pipelines.',
          invariant: 'If an entire environment disappears, one declarative apply recreates compute, edge, and monitoring.',
          diagramType: 'iac',
          stack: ['Terraform HCL', 'Azure', 'Cloudflare', 'Observability'],
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    decisions: {
      index: '04',
      label: 'Architecture Decision Log',
      titleLead: 'How I think about',
      titleAccent: 'irreversible',
      titleTail: 'trade-offs.',
      lead: 'Anyone can list tools. Senior architecture is defined by the trade-offs you reject. Inspect four real decision records that shape my systems.',
      labels: {
        context: '01 / Context',
        rejected: '02 / Rejected Approach',
        decision: '03 / Architectural Decision',
        outcome: '04 / Production Outcome',
      },
      entries: [
        {
          id: 'ADR-001',
          status: 'ACCEPTED',
          domain: 'AI SYSTEMS',
          title: 'Deterministic Guardrails Around Probabilistic Agents',
          context:
            'Organizations want AI agents executing real operational workflows, but raw LLM tool calls hallucinate parameters, loop infinitely, or mutate business state unpredictably.',
          rejected:
            'Giving autonomous agents unconstrained database/API write access and hoping prompt engineering prevents edge-case corruption.',
          decision:
            'Separate probabilistic planning from deterministic execution: LLMs emit strictly typed intent payloads validated by schema gates, idempotency keys, budget caps, and human approval checkpoints for high-risk actions.',
          outcome:
            'Production AI automation teams actually trust — auditable, replayable, and immune to silent state corruption.',
        },
        {
          id: 'ADR-002',
          status: 'ACCEPTED',
          domain: 'DATA ARCHITECTURE',
          title: 'Multi-Tenant Isolation by Design in PostgreSQL',
          context:
            'B2B SaaS and AI platforms handle sensitive customer data where a single missing WHERE clause becomes an existential security incident.',
          rejected:
            'Relying solely on application-level filters across shared unguarded tables to save two days during MVP week.',
          decision:
            'Enforce tenant boundaries at the database layer via isolated schemas or PostgreSQL Row-Level Security bound to an immutable request-scoped tenant context.',
          outcome:
            'Structural data protection that holds even when new engineers — or AI coding assistants — introduce query bugs.',
        },
        {
          id: 'ADR-003',
          status: 'ACCEPTED',
          domain: 'SYSTEM TOPOLOGY',
          title: 'Modular Monolith Boundaries Before Microservices',
          context:
            'Early and mid-stage teams frequently adopt distributed microservices prematurely, trading simple function calls for network latency, distributed transactions, and DevOps overhead.',
          rejected:
            'Splitting every domain entity into a separate microservice before organizational scale or throughput metrics justify it.',
          decision:
            'Enforce strict internal module isolation (as in agape.js and Clean Architecture) with explicit contracts and isolated data ownership inside a single deployable core.',
          outcome:
            'Sub-100ms simplicity and rapid iteration today, with clean fault lines ready to extract independently only when real load requires it.',
        },
        {
          id: 'ADR-004',
          status: 'ACCEPTED',
          domain: 'CLOUD & DEVOPS',
          title: 'Zero-ClickOps via Declarative Infrastructure as Code',
          context:
            'Cloud consoles invite undocumented hotfixes that cause staging/production drift, mysterious outages, and slow disaster recovery.',
          rejected:
            'Configuring Azure, AWS, and Cloudflare manually through web dashboards and documenting steps in stale wikis.',
          decision:
            'Codify networking, WAF rules, compute, secrets plumbing, and observability in versioned Terraform modules deployed through automated plan/apply pipelines.',
          outcome:
            'Every infrastructure change is peer-reviewed, reproducible across environments, and recoverable in minutes.',
        },
      ] satisfies AdrEntry[],
    },
    trajectory: {
      index: '05',
      label: 'Trajectory & Capability Matrix',
      titleLead: 'Compounded across',
      titleAccent: 'every layer',
      titleTail: 'of the stack.',
      lead: 'Real architectural intuition cannot be skipped — it is forged by building interfaces, debugging production databases, automating clouds, and orchestrating AI in the wild.',
      milestones: [
        {
          year: '2019',
          role: 'Frontend Craft',
          focus: 'Interface & Interaction Systems',
          description:
            'Mastered modern web interfaces, state management, and high-performance user experiences with React and TypeScript.',
        },
        {
          year: '2020',
          role: 'Full-Stack Systems',
          focus: 'APIs & Data Modeling',
          description:
            'Expanded into backend engineering — Node.js, relational data modeling, API design, and resilient business logic.',
        },
        {
          year: '2022',
          role: 'DevOps & Cloud',
          focus: 'IaC, Containers & Reliability',
          description:
            'Owned production infrastructure: CI/CD pipelines, Docker, Kubernetes, Terraform, and multi-cloud operations across Azure, AWS, and GCP.',
        },
        {
          year: '2024–2026',
          role: 'AI & Solutions Architect',
          focus: 'Agentic Systems & Enterprise Architecture',
          description:
            'Unifying full-stack depth with AI agent orchestration, multi-tenant isolation, Clean Architecture, and executive technical strategy.',
        },
      ],
      matrixTitle: 'ARCHITECTURAL CAPABILITY MATRIX',
      layers: [
        {
          code: 'L01',
          name: 'Intelligence & Automation',
          items: ['AI Agents & Tool Use', 'RAG & Hybrid Search', 'LLM Routing & Guardrails', 'Workflow Automation'],
        },
        {
          code: 'L02',
          name: 'Application & Runtime',
          items: ['TypeScript (Strict / Native ESM)', 'Node.js & agape.js', 'C# / .NET 10 / Blazor', 'Python · React · Astro'],
        },
        {
          code: 'L03',
          name: 'Domain & Data Integrity',
          items: ['Clean Architecture / DDD', 'PostgreSQL Multi-Tenant', 'Modular Monoliths', 'REST · GraphQL · Event Bus'],
        },
        {
          code: 'L04',
          name: 'Cloud & Governance',
          items: ['Terraform IaC', 'Azure · AWS · GCP', 'Cloudflare Edge / Zero-Trust', 'Docker · Kubernetes · Telemetry'],
        },
      ],
    },
    engage: {
      index: '06',
      label: 'Engage // Brief Composer',
      titleLead: 'Ready to architect something',
      titleAccent: 'built to last?',
      titleTail: '',
      lead: 'Configure a 15-second architectural brief below to open a pre-structured inquiry, or reach out directly. Based in Colombia (UTC-5), partnering with teams worldwide.',
      stepEngagement: '01 / Select Engagement Model',
      stepChallenge: '02 / Primary Architectural Focus',
      engagements: [
        { id: 'ai-arch', label: 'AI Systems Architecture' },
        { id: 'audit', label: 'System Audit & Blueprint' },
        { id: 'fractional', label: 'Fractional Principal Architect' },
        { id: 'build', label: 'Zero-to-Production System' },
      ],
      challenges: [
        { id: 'agents', label: 'AI Agents in Production' },
        { id: 'multitenant', label: 'Multi-Tenant SaaS Scaling' },
        { id: 'iac', label: 'Cloud & Terraform Modernization' },
        { id: 'clean', label: 'Legacy Rescue / Clean Architecture' },
      ],
      previewHeader: 'GENERATED TECHNICAL INQUIRY // READY TO SEND',
      emailSubjectPrefix: 'Architecture Inquiry',
      briefGreeting: 'Hi Miguel,',
      briefLine1: 'Engagement model:',
      briefLine2: 'Primary focus:',
      briefClosing:
        "We're looking for architectural leadership on this initiative. Let's schedule a 30-minute technical discovery call to review context, constraints, and timeline.",
      sendEmailCta: 'Open Pre-filled Email',
      copyBriefCta: 'Copy Brief',
      copiedCta: 'Brief Copied',
      directLabel: 'DIRECT CHANNEL // RESPONSE < 24H',
      email: 'mapineda48@gmail.com',
      socials: [
        { label: 'GitHub', handle: '@mapineda48', href: 'https://github.com/mapineda48' },
        { label: 'LinkedIn', handle: '/in/mapineda48', href: 'https://linkedin.com/in/mapineda48' },
        { label: 'X / Twitter', handle: '@mapineda48', href: 'https://twitter.com/mapineda48' },
      ],
    },
    footer: {
      copyright: '© 2026 Miguel Angel Pineda Vega',
      stamp: 'ARCHITECTURAL MONOGRAPH // REV 2026.4',
      colophon: 'Static Astro · Zero bloated frameworks · Built for clarity & speed',
      backToTop: 'Top ↑',
    },
  },

  es: {
    meta: {
      title: 'Miguel Angel Pineda — Arquitecto de Soluciones & Sistemas IA',
      description:
        'El código hoy abunda. La arquitectura es la ventaja. Arquitecto de Soluciones y Sistemas IA diseñando agentes en producción, arquitecturas multi-tenant aisladas e infraestructura cloud declarativa.',
    },
    nav: {
      name: 'M. A. Pineda',
      role: 'Arquitecto de Soluciones & IA',
      spec: 'SPEC // 2026',
      links: [
        { href: '#thesis', code: '01', label: 'Tesis' },
        { href: '#practice', code: '02', label: 'Práctica' },
        { href: '#systems', code: '03', label: 'Sistemas' },
        { href: '#decisions', code: '04', label: 'ADRs' },
        { href: '#trajectory', code: '05', label: 'Trayectoria' },
        { href: '#engage', code: '06', label: 'Contacto' },
      ],
      themeVellum: 'Papel',
      themeBlueprint: 'Plano',
      themeAria: 'Alternar entre modo claro Papel Técnico y modo oscuro Plano Arquitectónico',
      langSwitch: 'EN',
      langAria: 'Switch language to English',
    },
    hero: {
      status: 'Disponible para proyectos de arquitectura Q1–Q2',
      location: 'Colombia · Remoto Global',
      roleEyebrow: 'Arquitecto Principal de Soluciones & IA',
      headlineLead: 'El código hoy abunda.',
      headlineAccent: 'La arquitectura',
      headlineTail: 'es la ventaja.',
      sub: 'La IA escribe sintaxis en segundos — lo que significa que una mala arquitectura ahora falla diez veces más rápido. Acompaño a fundadores y líderes de ingeniería a diseñar sistemas multi-tenant resilientes, agentes de IA en producción e infraestructura cloud declarativa que soportan carga real de negocio.',
      ctaPrimary: 'Solicitar una Arquitectura',
      ctaSecondary: 'Inspeccionar Sistemas',
      metrics: [
        { value: '10+', label: 'Años entregando sistemas' },
        { value: '50+', label: 'Entregas en producción' },
        { value: '4 Capas', label: 'UI · Core · Cloud · IA' },
      ],
      schematic: {
        title: 'TOPOLOGÍA DE SISTEMA EN VIVO // PLANO INTERACTIVO',
        hint: 'Selecciona un plano base o inspecciona cualquier nodo arquitectónico',
        specLabel: 'ESPECIFICACIÓN DEL NODO SELECCIONADO',
        guaranteeLabel: 'INVARIANTE ARQUITECTÓNICO',
        stackLabel: 'STACK DE REFERENCIA',
        presets: [
          {
            id: 'ai-platform',
            code: 'BP-01',
            name: 'Plataforma de Agentes IA',
            subtitle: 'Razonamiento probabilístico envuelto en guardrails deterministas',
            latency: 'P95 < 420ms despacho de tools',
            sla: 'Cero escrituras sin validación',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Edge e Identidad',
                layer: 'Ingreso · Zero-Trust',
                summary:
                  'Enruta solicitudes por tenant en el borde con límites estrictos, presupuestos de tokens y filtrado anti prompt-injection antes de invocar modelos.',
                guarantee: 'Topes de costo por tenant y cero fuga de contexto en el borde.',
                stack: ['Cloudflare', 'Zero-Trust Auth', 'Cuotas de Tokens'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Orquestador de Agentes',
                layer: 'Razonamiento · Sandbox',
                summary:
                  'Coordina planes multi-paso con LLMs, recuperación RAG y contratos tipados de herramientas, con aprobación humana para acciones críticas.',
                guarantee: 'Cada herramienta se valida contra esquemas estrictos y auditoría completa.',
                stack: ['Enrutamiento LLM', 'Pipelines RAG', 'Tools Tipadas'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Core de Dominio Aislado',
                layer: 'Ejecución Determinista',
                summary:
                  'Ejecuta invariantes de negocio en módulos desacoplados donde las mutaciones de estado son predecibles, testeables e inmunes al drift del modelo.',
                guarantee: 'El LLM propone intención; los servicios de dominio gobiernan el estado.',
                stack: ['TypeScript ESM', '.NET 10', 'Clean Architecture'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'Datos Multi-Tenant e IaC',
                layer: 'Persistencia · Gobierno',
                summary:
                  'Aísla registros relacionales y vectores por cliente en PostgreSQL, aprovisionado de forma reproducible con Terraform y telemetría en vivo.',
                guarantee: 'Aislamiento total de blast-radius por tenant y recuperación reproducible.',
                stack: ['PostgreSQL', 'Índice Vectorial', 'Terraform · Azure'],
              },
            ],
          },
          {
            id: 'multi-tenant',
            code: 'BP-02',
            name: 'Core SaaS Multi-Tenant',
            subtitle: 'Monolito modular diseñado para aislamiento estricto y alta velocidad',
            latency: 'P99 < 85ms API core',
            sla: 'Límites rígidos de esquema/fila',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Enrutador de Tenants',
                layer: 'Subdominio · Contexto',
                summary:
                  'Resuelve el contexto del cliente una sola vez en el borde, sellando IDs de correlación y claves de caché antes de tocar los módulos.',
                guarantee: 'Ningún servicio interno ejecuta operaciones sin contexto de tenant explícito.',
                stack: ['Cloudflare Workers', 'TLS Edge', 'Contexto Firmado'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Bus de Fronteras Modulares',
                layer: 'Contratos Explícitos',
                summary:
                  'Separa facturación, identidad y producto en módulos nativos ESM / Clean Architecture comunicados únicamente mediante contratos.',
                guarantee: 'Cero acoplamiento oculto; listo para extraer servicios solo si las métricas lo exigen.',
                stack: ['agape.js', 'ESM Nativo', 'Contratos de Eventos'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Motor de Dominio',
                layer: 'Core de Alto Rendimiento',
                summary:
                  'Implementa flujos idempotentes, concurrencia optimista y políticas de negocio sin atarse a frameworks efímeros.',
                guarantee: 'Reproducibilidad determinista en transiciones financieras y operativas.',
                stack: ['TypeScript Estricto', 'C# / .NET', 'Patrones CQRS'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'PostgreSQL Aislado',
                layer: 'Almacenamiento · Partición',
                summary:
                  'Combina esquemas aislados o Row-Level Security con respaldos automatizados, pooling de conexiones y métricas por cliente.',
                guarantee: 'Un cliente ruidoso jamás degrada a otros ni cruza fronteras de datos.',
                stack: ['PostgreSQL RLS', 'PgBouncer', 'Azure Cloud'],
              },
            ],
          },
          {
            id: 'zero-drift',
            code: 'BP-03',
            name: 'Cloud IaC Cero-Drift',
            subtitle: 'Infraestructura declarativa del commit a la observabilidad self-hosted',
            latency: '< 6 min entorno completo',
            sla: '100% estado reproducible en Git',
            nodes: [
              {
                id: 'edge',
                code: 'L01',
                label: 'Edge y DNS Declarativo',
                layer: 'Cloudflare · WAF',
                summary:
                  'Define registros DNS, políticas WAF, túneles Zero-Trust y enrutamiento perimetral completamente como recursos Terraform versionados.',
                guarantee: 'Cero clics manuales en consolas; toda regla pasa por revisión en Git.',
                stack: ['Terraform HCL', 'Cloudflare WAF', 'Zero-Trust'],
              },
              {
                id: 'orchestrator',
                code: 'L02',
                label: 'Entrega Automatizada',
                layer: 'CI/CD · Policy Gates',
                summary:
                  'Valida diffs de infraestructura, escaneos de seguridad, imágenes inmutables y despliegues progresivos en cada merge.',
                guarantee: 'Artefactos deterministas promovidos idénticamente entre staging y producción.',
                stack: ['GitHub Actions', 'Docker', 'Registry Inmutable'],
              },
              {
                id: 'domain',
                code: 'L03',
                label: 'Malla de Cómputo Cloud',
                layer: 'Azure · AWS · K8s',
                summary:
                  'Ejecuta cargas stateless aisladas con autoescalado, rotación de secretos e identidades de mínimo privilegio.',
                guarantee: 'Cero credenciales estáticas en repositorios; despliegues blue/green sin caída.',
                stack: ['Azure', 'Kubernetes', 'Managed Identity'],
              },
              {
                id: 'infra',
                code: 'L04',
                label: 'Telemetría Self-Hosted',
                layer: 'Métricas · Trazas · Alertas',
                summary:
                  'Unifica logs estructurados, histogramas de latencia y alertas de SLO para detectar anomalías antes que los usuarios.',
                guarantee: 'Visibilidad total del stack sin facturas descontroladas de monitoreo SaaS.',
                stack: ['OpenTelemetry', 'Prometheus', 'Stack Self-Hosted'],
              },
            ],
          },
        ] satisfies BlueprintPreset[],
      },
    },
    thesis: {
      index: '01',
      label: 'La Tesis',
      titleLead: 'Contratar por sintaxis terminó. Contratar',
      titleAccent: 'criterio de sistemas',
      titleTail: 'es la ventaja.',
      lead: 'En 2026, cualquier equipo puede generar diez mil líneas de código antes del almuerzo. Muy pocos pueden garantizar que esas líneas formen un sistema seguro, observable y rentable seis meses después.',
      manifesto: [
        'A lo largo de más de diez años evolucionando deliberadamente desde el craft del frontend hacia arquitectura backend, automatización DevOps y ahora sistemas con agentes de IA, aprendí una verdad permanente: el software rara vez falla por sintaxis. Falla en las costuras — fronteras difusas, modelos de datos permeables, despliegues frágiles y automatización sin control.',
        'Mi rol es conectar la ambición del negocio con la realidad de la ingeniería: traducir objetivos estratégicos en especificaciones técnicas claras, gobernar la IA donde genera verdadero apalancamiento y construir cimientos que tu equipo pueda escalar con confianza.',
      ],
      comparison: {
        leftHeader: 'COMMODITIZADO POR LA IA // OUTPUT',
        rightHeader: 'VENTAJA ARQUITECTÓNICA // PROPIEDAD',
        rows: [
          {
            old: 'Generar componentes aislados y endpoints CRUD en serie',
            modern: 'Definir fronteras de dominio, aislamiento de datos y modos de fallo',
          },
          {
            old: 'Chatbots de demostración conectados directo a prompts frágiles',
            modern: 'Pipelines de agentes deterministas con esquemas, evals y control humano',
          },
          {
            old: 'Consolas cloud configuradas a mano y entornos imposibles de replicar',
            modern: 'Infraestructura declarativa en Terraform, CI/CD y observabilidad SLO',
          },
          {
            old: 'Sacar features rápido acumulando deuda técnica exponencial',
            modern: 'Acertar decisiones irreversibles para sostener velocidad a escala',
          },
        ],
      },
    },
    practice: {
      index: '02',
      label: 'Práctica Arquitectónica',
      titleLead: 'Cuatro disciplinas integradas en',
      titleAccent: 'un solo socio técnico.',
      titleTail: '',
      lead: 'En lugar de pasar documentos desconectados entre consultores de IA, programadores backend y contratistas cloud, cada capa se diseña como un sistema coherente.',
      pillars: [
        {
          code: 'P-01',
          title: 'Sistemas Agénticos IA & Automatización',
          summary:
            'Arquitectura de IA en producción más allá de prototipos: flujos multi-agente, RAG anclado en datos reales, sandboxes de herramientas, evaluaciones y gobierno de costo/latencia.',
          deliverables: [
            'Topología de agentes y especificación de guardrails',
            'Pipelines RAG y recuperación híbrida en producción',
            'Orquestación automatizada de procesos y decisiones',
          ],
          tags: ['Agentes IA', 'LLMs', 'RAG', 'Evals'],
        },
        {
          code: 'P-02',
          title: 'Core Distribuido & Multi-Tenant',
          summary:
            'Backends de alta integridad basados en aislamiento estricto de módulos, Clean Architecture y topologías PostgreSQL multi-tenant diseñadas para durar.',
          deliverables: [
            'Fronteras de dominio y diseño de módulos aislados',
            'PostgreSQL multi-tenant y contratos de API',
            'Cores de referencia en TypeScript (ESM) y .NET',
          ],
          tags: ['PostgreSQL', 'TypeScript ESM', '.NET 10', 'Clean Arch'],
        },
        {
          code: 'P-03',
          title: 'Infraestructura Cloud & IaC Cero-Drift',
          summary:
            'Entornos cloud reproducibles codificados de punta a punta. Pipelines de despliegue automatizados, contenedores, seguridad perimetral y monitoreo self-hosted sin ClickOps.',
          deliverables: [
            'Módulos Terraform para Azure, AWS y Cloudflare',
            'CI/CD sin caída y topologías Docker / Kubernetes',
            'Telemetría SLO, seguridad y control FinOps',
          ],
          tags: ['Terraform', 'Azure / AWS', 'Docker / K8s', 'Cloudflare'],
        },
        {
          code: 'P-04',
          title: 'Estrategia Técnica & Auditorías',
          summary:
            'Acompañamiento de alto impacto para fundadores, CTOs y equipos que enfrentan adopción de IA, migraciones críticas o cuellos de botella antes de cometer errores costosos.',
          deliverables: [
            'Architecture Decision Records (ADRs) y blueprints',
            'Diagnóstico de preparación IA y cuellos de botella',
            'Liderazgo como Arquitecto Principal Fraccional',
          ],
          tags: ['ADRs', 'Auditorías', 'Fractional CTO', 'Roadmaps'],
        },
      ],
    },
    systems: {
      index: '03',
      label: 'Planos en Producción',
      titleLead: 'Sistemas seleccionados y',
      titleAccent: 'referencias',
      titleTail: 'de arquitectura.',
      lead: 'Artefactos de ingeniería inspeccionables públicamente que demuestran disciplina de fronteras, Clean Architecture e infraestructura declarativa en la práctica.',
      inspectCta: 'Inspeccionar Repositorio',
      invariantLabel: 'Invariante Clave',
      items: [
        {
          code: 'SYS-01',
          name: 'agape.js',
          category: 'Runtime Modular · Open Source',
          headline: 'Aislamiento estricto de módulos y velocidad ESM nativa para backends modernos.',
          description:
            'Framework open-source de aplicaciones web diseñado alrededor de fronteras explícitas de módulos, ejecución ESM nativa sin sobrecarga y composición predecible — creado para mantener sistemas veloces y desacoplados incluso con bases de código aceleradas por IA.',
          invariant: 'Cada capacidad vive en un módulo aislado con contratos explícitos — cero acoplamiento espagueti.',
          diagramType: 'modular',
          stack: ['TypeScript', 'Node.js ESM Nativo', 'Arquitectura Modular'],
          href: 'https://github.com/mapineda48/agape.js',
        },
        {
          code: 'SYS-02',
          name: 'swisswear',
          category: 'Blueprint Enterprise · .NET 10',
          headline: 'Implementación de referencia de Clean Architecture en .NET 10, Blazor Server y Azure.',
          description:
            'Arquitectura de referencia orientada a producción que demuestra cómo la separación estricta de dominio, la inversión de dependencias y patrones cloud-ready eliminan el acoplamiento a frameworks en plataformas empresariales.',
          invariant: 'Las reglas de dominio son 100% puras y testeables, completamente aisladas de la UI y la nube.',
          diagramType: 'clean',
          stack: ['C#', '.NET 10', 'Blazor Server', 'Azure'],
          href: 'https://github.com/mapineda48/swisswear',
        },
        {
          code: 'SYS-03',
          name: 'devops',
          category: 'Infraestructura como Código · Multi-Cloud',
          headline: 'Infraestructura declarativa en Terraform para Azure, Cloudflare y monitoreo self-hosted.',
          description:
            'Blueprint repetible de infraestructura que codifica cómputo cloud, redes edge, reglas DNS/WAF y stacks de observabilidad propios — convirtiendo operaciones manuales frágiles en pipelines auditables y versionados.',
          invariant: 'Si un entorno completo desaparece, un solo apply declarativo reconstruye cómputo, edge y monitoreo.',
          diagramType: 'iac',
          stack: ['Terraform HCL', 'Azure', 'Cloudflare', 'Observabilidad'],
          href: 'https://github.com/mapineda48/devops',
        },
      ],
    },
    decisions: {
      index: '04',
      label: 'Registro de Decisiones (ADRs)',
      titleLead: 'Cómo pienso ante',
      titleAccent: 'decisiones',
      titleTail: 'irreversibles.',
      lead: 'Cualquiera puede listar herramientas. La arquitectura senior se define por los trade-offs que rechazas. Inspecciona cuatro registros reales que guían mis sistemas.',
      labels: {
        context: '01 / Contexto',
        rejected: '02 / Enfoque Rechazado',
        decision: '03 / Decisión Arquitectónica',
        outcome: '04 / Resultado en Producción',
      },
      entries: [
        {
          id: 'ADR-001',
          status: 'ACEPTADO',
          domain: 'SISTEMAS IA',
          title: 'Guardrails Deterministas Alrededor de Agentes Probabilísticos',
          context:
            'Las empresas quieren agentes de IA ejecutando procesos reales, pero las llamadas directas de LLMs alucinan parámetros, entran en bucles o corrompen estados de negocio de forma impredecible.',
          rejected:
            'Dar acceso de escritura libre a bases de datos/APIs a agentes autónomos confiando solo en prompts para evitar fallos.',
          decision:
            'Separar planeación probabilística de ejecución determinista: el LLM emite intenciones estrictamente tipadas que pasan por validación de esquemas, llaves de idempotencia, topes de presupuesto y aprobación humana en acciones críticas.',
          outcome:
            'Automatización con IA en la que el equipo confía en producción — auditable, reproducible e inmune a corrupción silenciosa.',
        },
        {
          id: 'ADR-002',
          status: 'ACEPTADO',
          domain: 'ARQUITECTURA DE DATOS',
          title: 'Aislamiento Multi-Tenant por Diseño en PostgreSQL',
          context:
            'Las plataformas B2B SaaS e IA manejan datos confidenciales donde un solo filtro WHERE olvidado se convierte en una crisis existencial de seguridad.',
          rejected:
            'Depender únicamente de filtros a nivel de aplicación sobre tablas compartidas sin resguardo para ahorrar dos días en el MVP.',
          decision:
            'Aplicar fronteras de cliente directamente en la base de datos mediante esquemas aislados o Row-Level Security de PostgreSQL atado a un contexto de tenant inmutable.',
          outcome:
            'Protección estructural de datos que resiste incluso cuando nuevos desarrolladores — o asistentes de código IA — introducen bugs en consultas.',
        },
        {
          id: 'ADR-003',
          status: 'ACEPTADO',
          domain: 'TOPOLOGÍA DE SISTEMAS',
          title: 'Fronteras de Monolito Modular Antes que Microservicios',
          context:
            'Muchos equipos adoptan microservicios distribuidos prematuramente, cambiando llamadas simples en memoria por latencia de red, transacciones distribuidas y sobrecarga operativa.',
          rejected:
            'Dividir cada entidad del dominio en un microservicio separado antes de que la escala organizacional o las métricas lo justifiquen.',
          decision:
            'Imponer aislamiento estricto de módulos internos (como en agape.js y Clean Architecture) con contratos explícitos y propiedad de datos dentro de un solo core desplegable.',
          outcome:
            'Simplicidad sub-100ms e iteración veloz hoy, con líneas de corte limpias para extraer servicios solo cuando la carga real lo exija.',
        },
        {
          id: 'ADR-004',
          status: 'ACEPTADO',
          domain: 'CLOUD & DEVOPS',
          title: 'Cero-ClickOps mediante Infraestructura Declarativa (IaC)',
          context:
            'Las consolas cloud invitan a cambios manuales sin documentar que provocan drift entre ambientes, caídas misteriosas y recuperaciones lentas.',
          rejected:
            'Configurar Azure, AWS y Cloudflare a mano desde paneles web y documentar pasos en wikis que caducan a la semana.',
          decision:
            'Codificar redes, reglas WAF, cómputo, secretos y observabilidad en módulos Terraform versionados y desplegados mediante pipelines automáticos plan/apply.',
          outcome:
            'Cada cambio de infraestructura se revisa en Pull Request, se replica fielmente entre ambientes y se recupera en minutos.',
        },
      ] satisfies AdrEntry[],
    },
    trajectory: {
      index: '05',
      label: 'Trayectoria & Matriz de Capacidades',
      titleLead: 'Forjado a través de',
      titleAccent: 'cada capa',
      titleTail: 'del stack.',
      lead: 'La intuición arquitectónica no se improvisa — se construye diseñando interfaces, depurando bases de datos en producción, automatizando nubes y orquestando IA en el mundo real.',
      milestones: [
        {
          year: '2019',
          role: 'Craft Frontend',
          focus: 'Sistemas de Interfaz e Interacción',
          description:
            'Dominio de interfaces web modernas, manejo de estado y experiencias de alto rendimiento con React y TypeScript.',
        },
        {
          year: '2020',
          role: 'Sistemas Full-Stack',
          focus: 'APIs y Modelado de Datos',
          description:
            'Transición a ingeniería backend — Node.js, modelado relacional, diseño de APIs y lógica de negocio resiliente.',
        },
        {
          year: '2022',
          role: 'DevOps & Cloud',
          focus: 'IaC, Contenedores y Confiabilidad',
          description:
            'Propiedad completa de infraestructura productiva: CI/CD, Docker, Kubernetes, Terraform y operaciones en Azure, AWS y GCP.',
        },
        {
          year: '2024–2026',
          role: 'Arquitecto de Soluciones IA',
          focus: 'Sistemas Agénticos y Arquitectura Empresarial',
          description:
            'Integrando profundidad full-stack con orquestación de agentes IA, aislamiento multi-tenant, Clean Architecture y estrategia técnica.',
        },
      ],
      matrixTitle: 'MATRIZ DE CAPACIDADES ARQUITECTÓNICAS',
      layers: [
        {
          code: 'L01',
          name: 'Inteligencia y Automatización',
          items: ['Agentes IA & Tool Use', 'RAG y Búsqueda Híbrida', 'Enrutamiento LLM y Guardrails', 'Automatización de Procesos'],
        },
        {
          code: 'L02',
          name: 'Aplicación y Runtime',
          items: ['TypeScript (Estricto / ESM Nativo)', 'Node.js y agape.js', 'C# / .NET 10 / Blazor', 'Python · React · Astro'],
        },
        {
          code: 'L03',
          name: 'Dominio e Integridad de Datos',
          items: ['Clean Architecture / DDD', 'PostgreSQL Multi-Tenant', 'Monolitos Modulares', 'REST · GraphQL · Event Bus'],
        },
        {
          code: 'L04',
          name: 'Cloud y Gobierno',
          items: ['Terraform IaC', 'Azure · AWS · GCP', 'Cloudflare Edge / Zero-Trust', 'Docker · Kubernetes · Telemetría'],
        },
      ],
    },
    engage: {
      index: '06',
      label: 'Contacto // Compositor de Brief',
      titleLead: '¿Listo para arquitectar algo',
      titleAccent: 'hecho para durar?',
      titleTail: '',
      lead: 'Configura un brief arquitectónico de 15 segundos para abrir un correo pre-estructurado, o escríbeme directamente. Basado en Colombia (UTC-5), trabajando con equipos en todo el mundo.',
      stepEngagement: '01 / Selecciona Modelo de Colaboración',
      stepChallenge: '02 / Foco Arquitectónico Principal',
      engagements: [
        { id: 'ai-arch', label: 'Arquitectura de Sistemas IA' },
        { id: 'audit', label: 'Auditoría & Blueprint' },
        { id: 'fractional', label: 'Arquitecto Principal Fraccional' },
        { id: 'build', label: 'Sistema de Cero a Producción' },
      ],
      challenges: [
        { id: 'agents', label: 'Agentes IA en Producción' },
        { id: 'multitenant', label: 'Escalamiento SaaS Multi-Tenant' },
        { id: 'iac', label: 'Modernización Cloud & Terraform' },
        { id: 'clean', label: 'Rescate Legacy / Clean Architecture' },
      ],
      previewHeader: 'CONSULTA TÉCNICA GENERADA // LISTA PARA ENVIAR',
      emailSubjectPrefix: 'Consulta de Arquitectura',
      briefGreeting: 'Hola Miguel,',
      briefLine1: 'Modelo de colaboración:',
      briefLine2: 'Foco principal:',
      briefClosing:
        'Buscamos liderazgo arquitectónico para esta iniciativa. Agendemos una llamada técnica de descubrimiento de 30 minutos para revisar contexto, restricciones y tiempos.',
      sendEmailCta: 'Abrir Correo Pre-llenado',
      copyBriefCta: 'Copiar Brief',
      copiedCta: 'Brief Copiado',
      directLabel: 'CANAL DIRECTO // RESPUESTA < 24H',
      email: 'mapineda48@gmail.com',
      socials: [
        { label: 'GitHub', handle: '@mapineda48', href: 'https://github.com/mapineda48' },
        { label: 'LinkedIn', handle: '/in/mapineda48', href: 'https://linkedin.com/in/mapineda48' },
        { label: 'X / Twitter', handle: '@mapineda48', href: 'https://twitter.com/mapineda48' },
      ],
    },
    footer: {
      copyright: '© 2026 Miguel Angel Pineda Vega',
      stamp: 'MONOGRAFÍA ARQUITECTÓNICA // REV 2026.4',
      colophon: 'Astro Estático · Cero frameworks pesados · Diseñado para claridad y velocidad',
      backToTop: 'Arriba ↑',
    },
  },
} as const;

export type Lang = keyof typeof translations;
export type T = (typeof translations)[Lang];
