import { Link } from "react-router-dom";
import { CONSOLE_URL, CRM_URL, DASHBOARD_URL } from "../../lib/api";
import { OPEN_CONSENT_EVENT } from "../interactive/CookieConsentBanner";

const LINK_CLS =
  "inline-flex min-h-[36px] items-center hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] sm:min-h-[28px]";

export function Footer() {
  return (
    <footer className="border-t border-[#26313B] bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/ratvic-logo-64.png"
                alt="RATVIC"
                width={28}
                height={28}
                loading="lazy"
                className="h-7 w-7 rounded-md object-contain"
              />
              <span className="text-sm font-semibold tracking-[0.14em] text-[#E8EDF2]">RATVIC</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#94A3B8]">
              Governed AI Operations Infrastructure. Build. Integrate. Automate. Govern.
            </p>
            <p className="mt-4 font-mono text-xs text-[#94A3B8]">operations@ratvic.in</p>
            <div className="mt-4 flex flex-wrap gap-4 font-mono text-[11px] text-[#3DDC97]">
              <a href={DASHBOARD_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center hover:underline">app.ratvic.in</a>
              <a href={CONSOLE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center hover:underline">console.ratvic.in</a>
              <a href={CRM_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center hover:underline">crm.ratvic.in</a>
            </div>
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Services</h3>
            <ul className="mt-3 space-y-1 text-sm text-[#94A3B8]">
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
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Platform</h3>
            <ul className="mt-3 space-y-1 text-sm text-[#94A3B8]">
              <li><Link to="/solutions/invoice-po-reconciliation" className={LINK_CLS}>Invoice &amp; PO Reconciliation</Link></li>
              <li><Link to="/solutions/document-processing" className={LINK_CLS}>Document Processing</Link></li>
              <li><Link to="/solutions/approval-workflows" className={LINK_CLS}>Approval Workflows</Link></li>
              <li><Link to="/industries/manufacturing" className={LINK_CLS}>Manufacturing</Link></li>
              <li><Link to="/industries/financial-operations" className={LINK_CLS}>Financial Operations</Link></li>
              <li><Link to="/industries/logistics" className={LINK_CLS}>Logistics</Link></li>
              <li><Link to="/case-studies" className={LINK_CLS}>Case Studies</Link></li>
              <li><Link to="/insights" className={LINK_CLS}>Insights</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Company &amp; Legal</h3>
            <ul className="mt-3 space-y-1 text-sm text-[#94A3B8]">
              <li><Link to="/about" className={LINK_CLS}>About RATVIC</Link></li>
              <li><Link to="/contact" className={LINK_CLS}>Contact Us</Link></li>
              <li><Link to="/book-consultation" className={LINK_CLS}>Book Consultation</Link></li>
              <li><Link to="/legal/privacy-policy" className={LINK_CLS}>Privacy Policy</Link></li>
              <li><Link to="/legal/terms" className={LINK_CLS}>Terms &amp; Conditions</Link></li>
              <li><Link to="/legal/cookie-policy" className={LINK_CLS}>Cookie Policy</Link></li>
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
                  className={LINK_CLS}
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#26313B] pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
          <p className="font-mono">© {new Date().getFullYear()} RATVIC (ratvic.in). All rights reserved.</p>
          <p className="font-mono">Deterministic verification • HttpOnly cookie sessions</p>
        </div>
      </div>
    </footer>
  );
}
