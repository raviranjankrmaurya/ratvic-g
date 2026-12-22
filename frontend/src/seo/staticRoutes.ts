// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { ARTICLE_AEO_GUIDES } from "../data/aeoArticles";
import {
  FALLBACK_ARTICLES,
  FALLBACK_CASE_STUDIES,
  FALLBACK_INDUSTRIES,
  FALLBACK_SERVICES,
} from "../data/catalogFallback";
import { SOLUTION_DETAILS } from "../data/detailCatalogExtensions";

export interface StaticRouteSnapshot {
  path: string;
  outFile: string;
  title: string;
  description: string;
  heading: string;
  summary: string;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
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
      title: "RATVIC — Intelligence Engineered for Operations",
      description:
        "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
      heading: "Intelligence engineered for operations",
      summary:
        "RATVIC builds governed AI systems, deterministic Rust financial verification, and ERP integrations with human approval gates.",
      image: "/assets/images/hero-operations-facility.webp",
      imageAlt: "RATVIC governed AI operations control plane and robotics facility",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "WebPage",
          "@id": `${siteUrl}/#webpage`,
          name: "RATVIC — Intelligence Engineered for Operations",
          description:
            "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
          url: `${siteUrl}/`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
      ],
      links: defaultNavLinks,
    },
    {
      path: "/about",
      outFile: "about.html",
      title: "About RATVIC | RATVIC",
      description:
        "RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.",
      heading: "Inspectable, deterministic software built for enterprise operations.",
      summary:
        "Probabilistic AI handles messy inputs. Fixed-point Rust code and human approval gates govern financial execution.",
      image: "/assets/images/hero-operations-facility.webp",
      imageAlt: "RATVIC governed operations facility and robotics automation",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "AboutPage",
          "@id": `${siteUrl}/about#webpage`,
          name: "About RATVIC",
          description:
            "RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.",
          url: `${siteUrl}/about`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
          about: { "@id": `${siteUrl}/#organization` },
        },
        breadcrumbNode(siteUrl, [
          { name: "Home", path: "/" },
          { name: "About RATVIC", path: "/about" },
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
      image: "/assets/images/service-engineering-photo.webp",
      imageAlt: "RATVIC enterprise software and governed AI engineering services",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/services#webpage`,
          name: "Services | RATVIC",
          url: `${siteUrl}/services`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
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
      image: svc.imagePath,
      imageAlt: `${svc.title} architecture overview`,
      jsonLdGraph: [
        ...baseNodes,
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
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC deterministic operational workflow solutions",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/solutions#webpage`,
          name: "Solutions | RATVIC",
          url: `${siteUrl}/solutions`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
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
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: `${sol.title} architecture`,
      jsonLdGraph: [
        ...baseNodes,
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
    ...FALLBACK_INDUSTRIES.map((ind) => ({
      path: `/industries/${ind.slug}`,
      outFile: `industries/${ind.slug}.html`,
      title: `${ind.title} | RATVIC`,
      description: ind.summary,
      heading: ind.title,
      summary: ind.operationalContext,
      image: ind.imagePath,
      imageAlt: `${ind.title} automation architecture`,
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "Service",
          name: `${ind.title} Operations Automation`,
          description: ind.summary,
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
    })),
    {
      path: "/case-studies",
      outFile: "case-studies.html",
      title: "Case Studies & Demonstrations | RATVIC",
      description:
        "Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.",
      heading: "Product Demonstrations and Reference Concept Projects.",
      summary:
        "Every entry is explicitly labeled as a runnable Product Demonstration or architectural Concept Project.",
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC engineering demonstrations and concept blueprints",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/case-studies#webpage`,
          name: "Case Studies & Demonstrations | RATVIC",
          url: `${siteUrl}/case-studies`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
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
      image: cs.imagePath,
      imageAlt: `${cs.title} blueprint`,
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
      image: "/assets/images/solution-reconciliation-photo.webp",
      imageAlt: "RATVIC engineering insights and operational automation guides",
      jsonLdGraph: [
        ...baseNodes,
        {
          "@type": "CollectionPage",
          "@id": `${siteUrl}/insights#webpage`,
          name: "Insights & Engineering Guides | RATVIC",
          url: `${siteUrl}/insights`,
          inLanguage: "en",
          isPartOf: { "@id": `${siteUrl}/#website` },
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
      return {
        path: `/insights/${art.slug}`,
        outFile: `insights/${art.slug}.html`,
        title: `${art.title} | RATVIC`,
        description: art.excerpt,
        heading: art.title,
        summary: guide ? `${guide.directAnswer}` : art.excerpt,
        type: "article" as const,
        image: art.imagePath,
        imageAlt: `${art.title} visual`,
        publishedTime: art.publishedDate,
        modifiedTime: art.publishedDate,
        jsonLdGraph: [
          ...baseNodes,
          {
            "@type": "BlogPosting",
            headline: art.title,
            description: guide?.directAnswer || art.excerpt,
            articleSection: art.category,
            datePublished: art.publishedDate,
            dateModified: art.publishedDate,
            author: { "@type": "Organization", name: art.authorName, url: siteUrl },
            publisher: { "@id": `${siteUrl}/#organization` },
            image: `${siteUrl}${art.imagePath}`,
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `${siteUrl}/insights/${art.slug}#webpage`,
              url: `${siteUrl}/insights/${art.slug}`,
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
        "Share your target ERP, document volume, or compliance requirements with RATVIC systems engineers (operations@ratvic.in).",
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
