import { Link } from "react-router-dom";
import { CONSOLE_URL, CRM_URL, DASHBOARD_URL } from "../../lib/api";

export function Footer() {
  return (
    <footer className="border-t border-[#26313B] bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center border border-[#26313B] bg-[#141A20] font-mono text-xs font-semibold text-[#3DDC97]">
                R
              </span>
              <span className="text-sm font-semibold tracking-[0.14em] text-[#E8EDF2]">RATVIC</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#94A3B8]">
              Governed AI Operations Infrastructure. Build. Integrate. Automate. Govern.
            </p>
            <p className="mt-4 font-mono text-xs text-[#94A3B8]">operations@ratvic.in</p>
            <div className="mt-4 flex flex-wrap gap-3 font-mono text-[11px] text-[#3DDC97]">
              <a href={DASHBOARD_URL} target="_blank" rel="noreferrer" className="hover:underline">app.ratvic.in</a>
              <a href={CONSOLE_URL} target="_blank" rel="noreferrer" className="hover:underline">console.ratvic.in</a>
              <a href={CRM_URL} target="_blank" rel="noreferrer" className="hover:underline">crm.ratvic.in</a>
            </div>
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Services</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#94A3B8]">
              <li><Link to="/services/ai-agent-development" className="hover:text-[#E8EDF2]">AI Agent Development</Link></li>
              <li><Link to="/services/business-process-automation" className="hover:text-[#E8EDF2]">Process Automation</Link></li>
              <li><Link to="/services/ai-integration" className="hover:text-[#E8EDF2]">AI Integration</Link></li>
              <li><Link to="/services/software-engineering" className="hover:text-[#E8EDF2]">Software Engineering</Link></li>
              <li><Link to="/services/document-intelligence" className="hover:text-[#E8EDF2]">Document Intelligence</Link></li>
              <li><Link to="/services/ai-governance-operations" className="hover:text-[#E8EDF2]">AI Governance &amp; Ops</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#94A3B8]">
              <li><Link to="/solutions/invoice-po-reconciliation" className="hover:text-[#E8EDF2]">Invoice &amp; PO Reconciliation</Link></li>
              <li><Link to="/industries/manufacturing" className="hover:text-[#E8EDF2]">Manufacturing</Link></li>
              <li><Link to="/industries/export-supply-chain" className="hover:text-[#E8EDF2]">Export &amp; Supply Chain</Link></li>
              <li><Link to="/case-studies" className="hover:text-[#E8EDF2]">Case Studies</Link></li>
              <li><Link to="/insights" className="hover:text-[#E8EDF2]">Insights</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E8EDF2]">Company &amp; Legal</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#94A3B8]">
              <li><Link to="/about" className="hover:text-[#E8EDF2]">About RATVIC</Link></li>
              <li><Link to="/contact" className="hover:text-[#E8EDF2]">Contact Us</Link></li>
              <li><Link to="/book-consultation" className="hover:text-[#E8EDF2]">Book Consultation</Link></li>
              <li><Link to="/legal/privacy-policy" className="hover:text-[#E8EDF2]">Privacy Policy</Link></li>
              <li><Link to="/legal/terms" className="hover:text-[#E8EDF2]">Terms &amp; Conditions</Link></li>
              <li><Link to="/legal/cookie-policy" className="hover:text-[#E8EDF2]">Cookie Policy</Link></li>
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
