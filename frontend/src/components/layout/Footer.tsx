// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { DASHBOARD_URL } from "../../lib/api";
import { OPEN_CONSENT_EVENT } from "../interactive/CookieConsentBanner";
import { ProtectedEmail } from "../interactive/ProtectedEmail";

const LINK_CLS =
  "inline-flex min-h-[36px] items-center hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:min-h-[28px]";

function getVerifiedSocialLinks(): Array<{ label: string; href: string }> {
  const raw: string = String(import.meta.env.VITE_ORGANIZATION_SAME_AS ?? "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((u: string) => u.trim())
    .filter((u: string) => /^https:\/\//i.test(u))
    .map((href: string) => {
      const host = href.replace(/^https?:\/\//i, "").toLowerCase();
      const label = host.includes("linkedin.com")
        ? "LinkedIn"
        : host.includes("github.com")
          ? "GitHub"
          : host.includes("x.com") || host.includes("twitter.com")
            ? "X"
            : "Official Profile";
      return { label, href };
    });
}

export function Footer() {
  const socialLinks = getVerifiedSocialLinks();
  return (
    <footer className="bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 sm:pt-20">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-heading text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
              Governed AI for Enterprise Operations
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#94A3B8]">
              RATVIC AgentOS unifies AI agents, document intelligence, deterministic Rust validation, and human oversight.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <ProtectedEmail local="operations" domain="ratvic.in" />
              {socialLinks.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <h3 className="text-xs font-semibold text-[#94A3B8]">Platform &amp; Services</h3>
              <ul className="mt-3 space-y-1 text-sm text-[#E8EDF2]">
                <li><Link to="/services" className={LINK_CLS}>Platform Overview</Link></li>
                <li><Link to="/services/artificial-intelligence" className={LINK_CLS}>Artificial Intelligence</Link></li>
                <li><Link to="/services/ai-agent-development" className={LINK_CLS}>AI Agent Development</Link></li>
                <li><Link to="/services/business-process-automation" className={LINK_CLS}>Process Automation</Link></li>
                <li><Link to="/services/ai-integration" className={LINK_CLS}>AI Integration</Link></li>
                <li><Link to="/services/software-engineering" className={LINK_CLS}>Software Engineering</Link></li>
                <li><Link to="/services/document-intelligence" className={LINK_CLS}>Document Intelligence</Link></li>
                <li><Link to="/services/ai-governance-operations" className={LINK_CLS}>AI Governance &amp; Ops</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#94A3B8]">Solutions &amp; Industries</h3>
              <ul className="mt-3 space-y-1 text-sm text-[#E8EDF2]">
                <li><Link to="/solutions/invoice-po-reconciliation" className={LINK_CLS}>Invoice &amp; PO Reconciliation</Link></li>
                <li><Link to="/solutions/document-processing" className={LINK_CLS}>Document Processing</Link></li>
                <li><Link to="/solutions/approval-workflows" className={LINK_CLS}>Approval Workflows</Link></li>
                <li><Link to="/solutions/enterprise-workflow-automation" className={LINK_CLS}>Enterprise Automation</Link></li>
                <li><Link to="/industries/manufacturing" className={LINK_CLS}>Manufacturing</Link></li>
                <li><Link to="/industries/export-supply-chain" className={LINK_CLS}>Export &amp; Supply Chain</Link></li>
                <li><Link to="/industries/financial-operations" className={LINK_CLS}>Financial Operations</Link></li>
                <li><Link to="/industries/logistics" className={LINK_CLS}>Logistics</Link></li>
                <li><Link to="/industries/professional-services" className={LINK_CLS}>Professional Services</Link></li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-semibold text-[#94A3B8]">Company &amp; Resources</h3>
              <ul className="mt-3 space-y-1 text-sm text-[#E8EDF2]">
                <li><Link to="/case-studies" className={LINK_CLS}>Case Studies</Link></li>
                <li><Link to="/insights" className={LINK_CLS}>Insights</Link></li>
                <li><Link to="/about" className={LINK_CLS}>About RATVIC</Link></li>
                <li><Link to="/contact" className={LINK_CLS}>Contact</Link></li>
                <li><Link to="/book-consultation" className={LINK_CLS}>Book Technical Demo</Link></li>
                <li><a href={DASHBOARD_URL} target="_blank" rel="nofollow noopener noreferrer" className={LINK_CLS}>Customer Workspace</a></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Oversized Editorial Footer Wordmark (Antigravity-inspired centerpiece) */}
        <div aria-hidden="true" className="mt-16 overflow-hidden select-none pt-4">
          <p className="font-heading text-[20vw] font-semibold leading-[0.86] text-[#E8EDF2] sm:text-[18vw] lg:text-[13.5rem]">
            RATVIC
          </p>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#26313B]/60 pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="font-semibold text-[#E8EDF2]">RATVIC</span>
            <Link to="/about" className={LINK_CLS}>About</Link>
            <Link to="/legal/privacy-policy" className={LINK_CLS}>Privacy</Link>
            <Link to="/legal/terms" className={LINK_CLS}>Terms</Link>
            <Link to="/legal/cookie-policy" className={LINK_CLS}>Cookie Policy</Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
              className={LINK_CLS}
            >
              Cookie Preferences
            </button>
          </div>
          <p>&copy; {new Date().getFullYear()} RATVIC &mdash; Raviranjan Kumar</p>
        </div>
      </div>
    </footer>
  );
}
