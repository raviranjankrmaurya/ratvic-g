// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { ARTICLE_AEO_GUIDES, resolveArticleAuthorMeta } from "../data/aeoArticles";
import {
  FALLBACK_ARTICLES,
  FALLBACK_CASE_STUDIES,
  FALLBACK_INDUSTRIES,
  FALLBACK_SERVICES,
} from "../data/catalogFallback";
import { INDUSTRY_EXTENSIONS, SOLUTION_DETAILS } from "../data/detailCatalogExtensions";

export interface StaticRouteSection {
  heading: string;
  body?: string;
  items?: string[];
}

export interface StaticRouteSnapshot {
  path: string;
  outFile: string;
  title: string;
  description: string;
  heading: string;
  summary: string;
  lastmod?: string;
  changefreq?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: string;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
  sections?: StaticRouteSection[];
  faqs?: { question: string; answer: string }[];
  jsonLdGraph: Record<string, unknown>[];
  links: { href: string; label: string }[];
}

function breadcrumbNode(siteUrl: string, items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? `${siteUrl}/` : `${siteUrl}${item.path}`,
    })),
  };
}

export function buildStaticRouteSnapshots(rawSiteUrl = "https://ratvic.in"): StaticRouteSnapshot[] {
  const siteUrl = rawSiteUrl.replace(/\/$/, "");
  const baseNodes: Record<string, unknown>[] = [];
  const defaultNavLinks = [
    { href: "/", label: "Home" },
    { href: "/services", label: "Services" },
    { href: "/solutions", label: "Solutions" },
    { href: "/solutions/invoice-po-reconciliation", label: "Invoice & PO Reconciliation" },
    { href: "/industries", label: "Industries" },
    { href: "/insights", label: "Engineering Guides" },
    { href: "/case-studies", label: "Case Studies" },
    { href: "/about", label: "About RATVIC" },
    { href: "/contact", label: "Contact Engineers" },
    { href: "/book-consultation", label: "Book a Consultation" },
  ];

  const routes: StaticRouteSnapshot[] = [
    {
      path: "/",
      outFile: "index.html",
      title: "Enterprise AI & Automation | RATVIC",
      description:
        "RATVIC builds governed AI agents, document intelligence systems and enterprise workflow automation for finance, procurement and operations.",
      heading: "Enterprise AI & Automation",
      summary:
        "RATVIC builds governed AI agents, document intelligence systems and enterprise workflow automation that help businesses streamline finance, procurement and operations.",
      lastmod: "2026-12-28",
      changefreq: "weekly",
      priority: "1.0",
      image: "/assets/images/hero-operations-facility.webp",
      imageAlt: "RATVIC AgentOS enterprise AI and workflow automation platform",
      sections: [
        {
          heading: "Invoice & PO Reconciliation",
          body: "Automate invoice and purchase-order verification with deterministic matching, exception detection and human approval powered by RATVIC AgentOS.",
          items: [
            "Invoice and purchase-order PDF extraction into typed JSON schemas.",
            "Two-way (PO and invoice) and three-way matching (with goods receipts where supported).",
            "Unit-price, quantity, surcharge, and tax variance detection.",
            "Deterministic fixed-point calculation inside isolated Rust services.",
            "Role-based human approval queues for flagged exceptions.",
          ],
        },
        {
          heading: "How It Works",
          items: [
            "Upload business documents through the workspace or REST API.",
            "Extract structured information into validated JSON fields.",
            "Match and validate records using deterministic Rust checks.",
            "Identify price, quantity, surcharge, and tax discrepancies.",
            "Route exceptions for human review with SHA-256 audit digests.",
          ],
        },
        {
          heading: "Core Capabilities",
          items: [
            "AI & Agent Engineering: Artificial Intelligence, AI Agent Development, and AI Governance & Operations.",
            "Document Intelligence & Reconciliation: Document Intelligence, Document Processing, and Invoice & PO Reconciliation.",
            "Workflow Automation & Software Engineering: Business Process Automation, Software Engineering, and Approval Workflows.",
          ],
        },
        {
          heading: "Industries",
          items: FALLBACK_INDUSTRIES.map((i) => `${i.title}: ${i.summary}`),
        },
        {
          heading: "Enterprise REST, API & ERP Integration",
          body: "Document upload and REST API ingestion work out of the box. Custom integrations available based on project requirements for SAP S/4HANA, Oracle NetSuite, Zoho Books, TallyPrime, or internal ERP ledgers.",
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "WebPage",
          "@id": `${siteUrl}/#webpage`,
          name: "Enterprise AI & Automation | RATVIC",
          description:
            "RATVIC builds governed AI agents, document intelligence systems and enterprise workflow automation for finance, procurement and operations.",
          url: `${siteUrl}/`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        {
          "@type": "SoftwareApplication",
          "@id": `${siteUrl}/#agentos`,
          name: "RATVIC AgentOS",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          url: `${siteUrl}/`,
          provider: { "@id": `${siteUrl}/#organization` },
          description:
            "Enterprise AI and workflow automation platform by RATVIC featuring Invoice & PO Reconciliation, document intelligence, and human approval governance.",
        },
      ],
      links: [
        ...defaultNavLinks,
        ...FALLBACK_SERVICES.map((s) => ({ href: `/services/${s.slug}`, label: s.title })),
        ...SOLUTION_DETAILS.map((sol) => ({ href: `/solutions/${sol.slug}`, label: sol.title })),
        ...FALLBACK_INDUSTRIES.map((i) => ({ href: `/industries/${i.slug}`, label: i.title })),
      ],
    },
    {
      path: "/about",
      outFile: "about.html",
      title: "About Us | RATVIC",
      description:
        "About RATVIC: founded by Raviranjan Kumar in Greater Noida, Uttar Pradesh, India, building governed AI agents and verifiable enterprise workflow systems for India and global markets.",
      heading: "Inspectable, deterministic software built for enterprise operations.",
      summary:
        "Founded by Raviranjan Kumar in Greater Noida, Uttar Pradesh, India. RATVIC Team builds governed AI agents and verifiable workflow systems for India and global markets.",
      lastmod: "2026-12-26",
      changefreq: "monthly",
      priority: "0.8",
      image: "/assets/images/hero-operations-facility.webp",
      imageAlt: "RATVIC governed operations facility and robotics automation",
      sections: [
        {
          heading: "Leadership, Team & Location",
          items: [
            "Founder: Raviranjan Kumar — Founder of RATVIC, building governed AI agents and verifiable enterprise workflow systems.",
            "Team: RATVIC Team — serving enterprise finance, manufacturing, and supply-chain operations across India and global markets.",
            "Location: Greater Noida, Uttar Pradesh, India (Engineering contact via https://ratvic.in/contact).",
          ],
        },
        {
          heading: "Engineering Principles",
          items: [
            "No probabilistic guesswork in financial math — Rust fixed-point decimal arithmetic verifies totals, taxes, and tolerances.",
            "Typed Contracts — every service boundary enforces explicit JSON schemas and database constraints.",
            "Enterprise security without friction — HttpOnly cookie sessions, rotating refresh token families, BCrypt(12) hashing, and PostgreSQL Row-Level Security.",
          ],
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "AboutPage",
          "@id": `${siteUrl}/about#webpage`,
          name: "About Us | RATVIC",
          description:
            "About RATVIC: founded by Raviranjan Kumar in Greater Noida, Uttar Pradesh, India, building governed AI agents and verifiable enterprise workflow systems for India and global markets.",
          url: `${siteUrl}/about`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "About Us", path: "/about" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/services",
      outFile: "services.html",
      title: "Services | RATVIC",
      description:
        "Seven enterprise engineering practices across Artificial Intelligence, AI agents, process automation, integration, software engineering, document intelligence, and governance.",
      heading: "Seven engineering practices for governed automation.",
      summary:
        "Focused engineering sprints or full-platform delivery across ERPs, document pipelines, and policy control planes.",
      lastmod: "2026-12-23",
      changefreq: "weekly",
      priority: "0.9",
      image: "/assets/images/service-engineering-photo.webp",
      imageAlt: "RATVIC enterprise software and governed AI engineering services",
      sections: [
        {
          heading: "Enterprise Engineering Services",
          items: FALLBACK_SERVICES.map((s) => `${s.title} (${s.deliveryModel}): ${s.summary}`),
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/services#webpage`,
          name: "Services | RATVIC",
          url: `${siteUrl}/services`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ]),
      ],
      links: FALLBACK_SERVICES.map((s) => ({ href: `/services/${s.slug}`, label: s.title })),
    },
    ...FALLBACK_SERVICES.map((svc) => ({
      path: `/services/${svc.slug}`,
      outFile: `services/${svc.slug}.html`,
      title: `${svc.title} | RATVIC`,
      description: svc.summary,
      heading: svc.title,
      summary: svc.summary,
      lastmod: "2026-12-23",
      changefreq: "monthly" as const,
      priority: "0.8",
      image: svc.imagePath,
      imageAlt: `${svc.title} architecture overview`,
      sections: [
        { heading: "Architecture Approach", body: svc.architectureNotes },
        { heading: "Engineering Capabilities", items: svc.capabilities },
        { heading: "Governance Controls", items: svc.governanceControls },
        { heading: "Production Deliverables", items: svc.deliverables },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "WebPage",
          "@id": `${siteUrl}/services/${svc.slug}#webpage`,
          name: `${svc.title} | RATVIC`,
          description: svc.summary,
          url: `${siteUrl}/services/${svc.slug}`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
        },
        {
          "@type": "Service",
          name: svc.title,
          description: svc.summary,
          serviceType: svc.category,
          provider: { "@id": `${siteUrl}/#organization` },
          url: `${siteUrl}/services/${svc.slug}`,
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
          { name: svc.title, path: `/services/${svc.slug}` },
        ]),
      ],
      links: defaultNavLinks,
    })),
    {
      path: "/solutions",
      outFile: "solutions.html",
      title: "Solutions | RATVIC",
      description:
        "Applied enterprise automation solutions including deterministic Invoice & PO Reconciliation, Document Processing, Approval Workflows, and Enterprise Workflow Automation.",
      heading: "Operational workflows built around strict reconciliation rules.",
      summary:
        "Each solution pairs structured document extraction with deterministic rule execution and human approval gates.",
      lastmod: "2026-12-23",
      changefreq: "weekly",
      priority: "0.9",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC deterministic operational workflow solutions",
      sections: [
        {
          heading: "Applied Automation Solutions",
          items: SOLUTION_DETAILS.map((sol) => `${sol.title}: ${sol.overview}`),
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/solutions#webpage`,
          name: "Solutions | RATVIC",
          url: `${siteUrl}/solutions`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/solutions" },
        ]),
      ],
      links: SOLUTION_DETAILS.map((sol) => ({ href: `/solutions/${sol.slug}`, label: sol.title })),
    },
    ...SOLUTION_DETAILS.map((sol) => ({
      path: `/solutions/${sol.slug}`,
      outFile: `solutions/${sol.slug}.html`,
      title: `${sol.title} | RATVIC`,
      description: sol.overview,
      heading: sol.title,
      summary: sol.overview,
      lastmod: sol.slug === "invoice-po-reconciliation" ? "2026-12-26" : "2026-12-23",
      changefreq: (sol.slug === "invoice-po-reconciliation" ? "weekly" : "monthly") as "weekly" | "monthly",
      priority: sol.slug === "invoice-po-reconciliation" ? "0.95" : "0.8",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: `${sol.title} architecture`,
      sections: [
        { heading: "Business Problem", body: sol.businessProblem },
        { heading: "Architecture Approach", body: sol.architectureApproach },
        { heading: "Core Capabilities", items: sol.coreCapabilities },
        { heading: "Validation & Governance Controls", items: sol.governanceControls },
        { heading: "Integration Requirements & Boundaries", items: sol.integrationRequirements },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "WebPage",
          "@id": `${siteUrl}/solutions/${sol.slug}#webpage`,
          name: `${sol.title} | RATVIC`,
          description: sol.overview,
          url: `${siteUrl}/solutions/${sol.slug}`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
        },
        sol.slug === "invoice-po-reconciliation"
          ? {
              "@type": "SoftwareApplication",
              name: "RATVIC Invoice & PO Reconciliation Engine",
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              url: `${siteUrl}/solutions/invoice-po-reconciliation`,
              provider: { "@id": `${siteUrl}/#organization` },
              description: sol.overview,
            }
          : {
              "@type": "Service",
              name: sol.title,
              description: sol.overview,
              serviceType: sol.category,
              provider: { "@id": `${siteUrl}/#organization` },
              url: `${siteUrl}/solutions/${sol.slug}`,
            },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/solutions" },
          { name: sol.title, path: `/solutions/${sol.slug}` },
        ]),
      ],
      links: defaultNavLinks,
    })),
    {
      path: "/industries",
      outFile: "industries.html",
      title: "Industries | RATVIC",
      description:
        "Automation architectures engineered for Manufacturing, Export & Supply Chain, Financial Operations, Logistics, and Professional Services.",
      heading: "Automation engineered for physical goods, finance, logistics, and client operations.",
      summary: "Built around multi-tier supplier documents, ERP ledgers, and compliance checkpoints.",
      image: "/assets/images/industry-manufacturing-photo.webp",
      imageAlt: "RATVIC industry automation blueprints",
      lastmod: "2026-12-23",
      changefreq: "weekly",
      priority: "0.85",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/industries#webpage`,
          name: "Industries | RATVIC",
          url: `${siteUrl}/industries`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Industries", path: "/industries" },
        ]),
      ],
      links: FALLBACK_INDUSTRIES.map((i) => ({ href: `/industries/${i.slug}`, label: i.title })),
    },
    ...FALLBACK_INDUSTRIES.map((ind) => {
      const ext = INDUSTRY_EXTENSIONS[ind.slug];
      return {
        path: `/industries/${ind.slug}`,
        outFile: `industries/${ind.slug}.html`,
        title: `${ind.title} Automation | RATVIC`,
        description: ind.summary,
        heading: ind.title,
        summary: ind.operationalContext,
        lastmod: "2026-12-23",
        changefreq: "monthly" as const,
        priority: "0.8",
        image: ind.imagePath,
        imageAlt: `${ind.title} automation architecture`,
        sections: [
          ...(ext ? [{ heading: "Architecture Approach", body: ext.architectureApproach }] : []),
          { heading: "Operational Challenges", items: ind.painPoints },
          { heading: "Automated Workflows", items: ind.automations },
          { heading: "Compliance & Controls", items: ind.compliance },
        ],
        jsonLdGraph: [
          ...baseNodes,
          {
            "@type": "WebPage",
            "@id": `${siteUrl}/industries/${ind.slug}#webpage`,
            name: `${ind.title} Automation | RATVIC`,
            description: ind.summary,
            url: `${siteUrl}/industries/${ind.slug}`,
            inLanguage: "en",
            isPartOf: { "@id": `${siteUrl}/#website` },
          },
          {
            "@type": "Service",
            name: `${ind.title} Operations Automation`,
            description: ind.summary,
            serviceType: ext?.label || "Sector Automation Architecture",
            provider: { "@id": `${siteUrl}/#organization` },
            url: `${siteUrl}/industries/${ind.slug}`,
          },
          breadcrumbNode(siteUrl, [
            { name: "Home", path: "/" },
            { name: "Industries", path: "/industries" },
            { name: ind.title, path: `/industries/${ind.slug}` },
          ]),
        ],
        links: defaultNavLinks,
      };
    }),
    {
      path: "/case-studies",
      outFile: "case-studies.html",
      title: "Case Studies & Demonstrations | RATVIC",
      description:
        "Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.",
      heading: "Product Demonstrations and Reference Concept Projects.",
      summary:
        "Every entry is explicitly labeled as a runnable Product Demonstration or architectural Concept Project.",
      lastmod: "2026-12-23",
      changefreq: "monthly",
      priority: "0.8",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC engineering demonstrations and concept blueprints",
      sections: [
        {
          heading: "Published Engineering Blueprints",
          items: FALLBACK_CASE_STUDIES.map((cs) => `[${cs.classificationLabel}] ${cs.title}: ${cs.summary}`),
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/case-studies#webpage`,
          name: "Case Studies & Demonstrations | RATVIC",
          url: `${siteUrl}/case-studies`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Case Studies", path: "/case-studies" },
        ]),
      ],
      links: FALLBACK_CASE_STUDIES.map((cs) => ({ href: `/case-studies/${cs.slug}`, label: cs.title })),
    },
    ...FALLBACK_CASE_STUDIES.map((cs) => ({
      path: `/case-studies/${cs.slug}`,
      outFile: `case-studies/${cs.slug}.html`,
      title: `${cs.title} | RATVIC`,
      description: cs.summary,
      heading: cs.title,
      summary: cs.summary,
      lastmod: "2026-12-23",
      changefreq: "monthly" as const,
      priority: "0.75",
      image: cs.imagePath,
      imageAlt: `${cs.title} blueprint`,
      sections: [
        { heading: "Operational Challenge", body: cs.challenge },
        { heading: "System Architecture", body: cs.architecture },
        { heading: "Governance Notes", body: cs.governanceNotes },
        { heading: "Key Outcomes", items: cs.outcomes },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "TechArticle",
          headline: cs.title,
          description: cs.summary,
          articleSection: cs.classificationLabel,
          author: { "@id": `${siteUrl}/#organization` },
          publisher: { "@id": `${siteUrl}/#organization` },
          image: `${siteUrl}${cs.imagePath}`,
          mainEntityOfPage: {
            "@type": "WebPage",
            "@id": `${siteUrl}/case-studies/${cs.slug}#webpage`,
            url: `${siteUrl}/case-studies/${cs.slug}`,
            isPartOf: { "@id": `${siteUrl}/#website` },
          },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Case Studies", path: "/case-studies" },
          { name: cs.title, path: `/case-studies/${cs.slug}` },
        ]),
      ],
      links: defaultNavLinks,
    })),
    {
      path: "/insights",
      outFile: "insights.html",
      title: "Insights & Engineering Guides | RATVIC",
      description:
        "Answer-focused technical guides on deterministic AI verification, invoice and PO reconciliation, three-way matching, manufacturing automation, and HttpOnly security.",
      heading: "Technical notes on governed AI and deterministic systems.",
      summary:
        "Engineering guides covering Invoice & PO Reconciliation, three-way matching, document intelligence, supply-chain parity, and AI audit trails.",
      lastmod: "2026-12-23",
      changefreq: "weekly",
      priority: "0.85",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC engineering insights and operational automation guides",
      sections: [
        {
          heading: "Technical Guides",
          items: FALLBACK_ARTICLES.map((art) => `${art.title} (${art.category}): ${art.excerpt}`),
        },
      ],
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/insights#webpage`,
          name: "Insights & Engineering Guides | RATVIC",
          url: `${siteUrl}/insights`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
        ]),
      ],
      links: FALLBACK_ARTICLES.map((art) => ({ href: `/insights/${art.slug}`, label: art.title })),
    },
    ...FALLBACK_ARTICLES.map((art) => {
      const guide = ARTICLE_AEO_GUIDES[art.slug];
      const meta = resolveArticleAuthorMeta(art);
      const authorNode =
        meta.authorType === "Person"
          ? {
              "@type": "Person",
              name: meta.authorName,
              jobTitle: meta.authorRole,
              description: meta.authorBio,
              worksFor: { "@id": `${siteUrl}/#organization` },
            }
          : {
              "@type": "Organization",
              name: meta.authorName,
              description: meta.authorBio,
              url: siteUrl,
            };
      return {
        path: `/insights/${art.slug}`,
        outFile: `insights/${art.slug}.html`,
        title: `${art.title} | RATVIC`,
        description: art.excerpt,
        heading: art.title,
        summary: guide ? `${guide.directAnswer}` : art.excerpt,
        lastmod: meta.updatedDate,
        changefreq: "monthly" as const,
        priority: art.slug.includes("reconciliation") || art.slug.includes("three-way") ? "0.85" : "0.8",
        type: "article" as const,
        image: art.imagePath,
        imageAlt: `${art.title} visual`,
        publishedTime: meta.publishedDate,
        modifiedTime: meta.updatedDate,
        sections: [
          {
            heading: "Author & Revision Metadata",
            body: `By ${meta.authorName} (${meta.authorRole}) — ${meta.authorBio} Published ${meta.publishedDate}. Updated ${meta.updatedDate}.`,
          },
          ...(guide
            ? [
                { heading: guide.question, body: guide.directAnswer },
                {
                  heading: guide.workflowTitle,
                  body: guide.workflowScenario,
                  items: guide.workflowSteps.map((st) => `${st.stage}: ${st.detail}`),
                },
                { heading: "Engineering Benefits", items: guide.benefits },
                { heading: "Operational Limitations", items: guide.limitations },
              ]
            : []),
        ],
        faqs: guide ? guide.faqs.map((f) => ({ question: f.title, answer: f.content })) : undefined,
        jsonLdGraph: [
          ...baseNodes,
          {
            "@type": "Article",
            headline: art.title,
            description: guide?.directAnswer || art.excerpt,
            articleSection: art.category,
            datePublished: meta.publishedDate,
            dateModified: meta.updatedDate,
            author: authorNode,
            publisher: { "@id": `${siteUrl}/#organization` },
            image: `${siteUrl}${art.imagePath}`,
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `${siteUrl}/insights/${art.slug}#webpage`,
              url: `${siteUrl}/insights/${art.slug}`,
              isPartOf: { "@id": `${siteUrl}/#website` },
            },
          },
          ...(guide && guide.faqs.length > 0
            ? [
                {
                  "@type": "FAQPage",
                  mainEntity: guide.faqs.map((faq) => ({
                    "@type": "Question",
                    name: faq.title,
                    acceptedAnswer: { "@type": "Answer", text: faq.content },
                  })),
                },
              ]
            : []),
          breadcrumbNode(siteUrl, [
            { name: "Home", path: "/" },
            { name: "Insights", path: "/insights" },
            { name: art.title, path: `/insights/${art.slug}` },
          ]),
        ],
        links: defaultNavLinks,
      };
    }),
    {
      path: "/contact",
      outFile: "contact.html",
      title: "Contact Us | RATVIC",
      description:
        "Reach RATVIC engineering for AI agent systems, ERP integrations, and deterministic workflow automation.",
      heading: "Speak directly with our systems team.",
      summary:
        "Share your target ERP, document volume, or compliance requirements directly with RATVIC systems engineers.",
      lastmod: "2026-12-23",
      changefreq: "monthly",
      priority: "0.7",
      image: "/assets/images/service-integration-photo.webp",
      imageAlt: "Contact RATVIC systems engineering team",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "ContactPage",
          "@id": `${siteUrl}/contact#webpage`,
          name: "Contact Us | RATVIC",
          url: `${siteUrl}/contact`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          mainEntity: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Contact Us", path: "/contact" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/book-consultation",
      outFile: "book-consultation.html",
      title: "Book a Consultation | RATVIC",
      description: "Schedule a timezone-aware technical architecture consultation with RATVIC engineers.",
      heading: "Schedule a technical consultation.",
      summary: "Book a live engineering walkthrough covering PO reconciliation, ERP adapters, or AI workflow controls.",
      lastmod: "2026-12-23",
      changefreq: "monthly",
      priority: "0.85",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "Schedule a technical architecture consultation with RATVIC engineers",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "WebPage",
          "@id": `${siteUrl}/book-consultation#webpage`,
          name: "Book a Consultation | RATVIC",
          url: `${siteUrl}/book-consultation`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Book a Consultation", path: "/book-consultation" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/legal/privacy-policy",
      outFile: "legal/privacy-policy.html",
      title: "Privacy Policy | RATVIC",
      description: "Privacy Policy for RATVIC (ratvic.in).",
      heading: "Privacy Policy",
      summary: "Data collection, security retention, BCrypt(12)/SHA-256 handling, and subprocessor transparency for ratvic.in.",
      lastmod: "2026-12-01",
      changefreq: "yearly",
      priority: "0.3",
      image: "/ratvic-logo.png",
      imageAlt: "RATVIC Privacy Policy",
      jsonLdGraph: [
        ...baseNodes,
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/legal/privacy-policy" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/legal/terms",
      outFile: "legal/terms.html",
      title: "Terms & Conditions | RATVIC",
      description: "Terms & Conditions for RATVIC (ratvic.in).",
      heading: "Terms & Conditions",
      summary: "Platform scope, acceptable use, and enterprise engagement terms for ratvic.in.",
      lastmod: "2026-12-01",
      changefreq: "yearly",
      priority: "0.3",
      image: "/ratvic-logo.png",
      imageAlt: "RATVIC Terms & Conditions",
      jsonLdGraph: [
        ...baseNodes,
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Terms & Conditions", path: "/legal/terms" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/legal/cookie-policy",
      outFile: "legal/cookie-policy.html",
      title: "Cookie Policy | RATVIC",
      description: "Cookie Policy for RATVIC (ratvic.in).",
      heading: "Cookie Policy",
      summary: "Strictly necessary HttpOnly authentication cookies and zero advertising trackers on ratvic.in.",
      lastmod: "2026-12-01",
      changefreq: "yearly",
      priority: "0.3",
      image: "/ratvic-logo.png",
      imageAlt: "RATVIC Cookie Policy",
      jsonLdGraph: [
        ...baseNodes,
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Cookie Policy", path: "/legal/cookie-policy" },
        ]),
      ],
      links: defaultNavLinks,
    },
    {
      path: "/404",
      outFile: "404.html",
      title: "Page Not Found | RATVIC",
      description: "The requested RATVIC route could not be found.",
      heading: "Route not found",
      summary: "The requested path does not exist on ratvic.in.",
      image: "/ratvic-logo.png",
      imageAlt: "RATVIC",
      noindex: true,
      jsonLdGraph: [],
      links: defaultNavLinks,
    },
  ];

  return routes;
}

export function buildSitemapXml(rawSiteUrl = "https://ratvic.in"): string {
  const siteUrl = rawSiteUrl.replace(/\/$/, "");
  const snapshots = buildStaticRouteSnapshots(siteUrl).filter((s) => !s.noindex);
  const urls = snapshots
    .map((s) => {
      const loc = s.path === "/" ? `${siteUrl}/` : `${siteUrl}${s.path}`;
      const lastmod = s.lastmod || "2026-12-23";
      const changefreq = s.changefreq || "monthly";
      const priority = s.priority || "0.8";
      return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
