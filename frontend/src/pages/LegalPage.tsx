// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { Breadcrumb } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

type LegalKind = "privacy" | "terms" | "cookies";

const LEGAL_COPY: Record<
  LegalKind,
  { title: string; path: string; updated: string; sections: { heading: string; body: string }[] }
> = {
  privacy: {
    title: "Privacy Policy",
    path: "/legal/privacy-policy",
    updated: "2026-12-01",
    sections: [
      {
        heading: "1. Data We Collect",
        body: "RATVIC collects account identity details (name, work email, organization), onboarding configuration, and contact or consultation submissions explicitly provided through ratvic.in.",
      },
      {
        heading: "2. Security & Retention",
        body: "Passwords are hashed using BCrypt(12). Verification OTPs and refresh tokens are stored as SHA-256 hashes in PostgreSQL with append-only security audit logs.",
      },
      {
        heading: "3. Third-Party Subprocessors",
        body: "Transactional security emails are delivered via Resend. OAuth login providers (Google, LinkedIn) are used strictly for identity authentication when initiated by you.",
      },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    path: "/legal/terms",
    updated: "2026-12-01",
    sections: [
      {
        heading: "1. Platform Scope",
        body: "ratvic.in provides information on RATVIC engineering services, interactive reconciliation demonstrations, and authenticated access to organization onboarding and app.ratvic.in.",
      },
      {
        heading: "2. Acceptable Use",
        body: "Automated scraping, credential stuffing, or attempts to circumvent rate limits or authorization boundaries are strictly prohibited.",
      },
      {
        heading: "3. Enterprise Engagements",
        body: "Production software delivery, SLAs, and data processing addenda are governed by executed Master Services Agreements between RATVIC and your organization.",
      },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    path: "/legal/cookie-policy",
    updated: "2026-12-01",
    sections: [
      {
        heading: "1. Strictly Necessary Authentication Cookies",
        body: "RATVIC uses HttpOnly, Secure, SameSite cookies (ratvic_access and ratvic_refresh) exclusively to maintain authenticated user sessions without exposing tokens in browser localStorage.",
      },
      {
        heading: "2. Optional Analytics Consent",
        body: "When Google Analytics 4 is enabled on ratvic.in, analytics scripts only load after you explicitly click Accept Analytics in our Cookie Preferences bar (recorded in the ratvic_consent cookie). Selecting Essential Only keeps analytics inactive.",
      },
      {
        heading: "3. No Third-Party Ad Trackers",
        body: "ratvic.in does not embed third-party advertising trackers or cross-site behavioral profiling cookies.",
      },
    ],
  },
};

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const doc = LEGAL_COPY[kind];

  useSeo({
    title: doc.title,
    description: `${doc.title} for RATVIC (ratvic.in).`,
    path: doc.path,
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${doc.path}#webpage`,
        name: `${doc.title} | RATVIC`,
        description: `${doc.title} for RATVIC (ratvic.in).`,
        url: `${SITE_URL}${doc.path}`,
        dateModified: doc.updated,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: PUBLISHER_ORGANIZATION,
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: doc.title }], doc.path),
    ],
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: doc.title }]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            LEGAL &amp; COMPLIANCE
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2]">
            {doc.title}
          </h1>
          <p className="mt-2 font-mono text-xs text-[#94A3B8]">Effective Date: {doc.updated}</p>

          <div className="mt-10 space-y-8 border-t border-[#26313B] pt-8">
            {doc.sections.map((sec) => (
              <div key={sec.heading}>
                <h2 className="text-lg font-medium text-[#E8EDF2]">{sec.heading}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{sec.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
