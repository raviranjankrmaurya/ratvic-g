import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown, Menu, X, ExternalLink, LogOut, User as UserIcon } from "lucide-react";
import { MegaMenu, MobileNavigation, Navbar as SharedNavbar } from "../../../../packages/ui/src";
import { useAuth } from "../../context/AuthContext";
import { DASHBOARD_URL } from "../../lib/api";

type MenuKey = "solutions" | "industries" | "company" | null;

const SOLUTION_LINKS = [
  { to: "/solutions", title: "All Applied Solutions", desc: "Production blueprints engineered for deterministic verification." },
  { to: "/solutions/invoice-po-reconciliation", title: "Invoice & PO Reconciliation", desc: "3-way matching backed by Rust fixed-point arithmetic." },
  { to: "/solutions/document-processing", title: "Document Processing", desc: "Schema-bounded extraction with checksum validation." },
  { to: "/solutions/approval-workflows", title: "Approval Workflows", desc: "Human-in-the-loop thresholds and signed audit trails." },
  { to: "/solutions/enterprise-workflow-automation", title: "Enterprise Workflow Automation", desc: "Idempotent transactional state machines and SLA queues." },
  { to: "/services", title: "Engineering Practices (All 7)", desc: "AI Agents, BPA, Integration, Document Intelligence & Governance." },
];

const INDUSTRY_LINKS = [
  { to: "/industries", title: "All Industry Blueprints", desc: "Sector architectures designed around physical operations." },
  { to: "/industries/manufacturing", title: "Manufacturing", desc: "Procurement matching, mill certificates, and plant QA." },
  { to: "/industries/export-supply-chain", title: "Export & Supply Chain", desc: "Pre-customs document parity and shipment audit gates." },
  { to: "/industries/financial-operations", title: "Financial Operations", desc: "AP tolerance gates, tax verification, and controller sign-off." },
  { to: "/industries/logistics", title: "Logistics", desc: "Carrier freight bill vs contracted lane rate-card audit." },
  { to: "/industries/professional-services", title: "Professional Services", desc: "Vendor SOW verification and milestone approval governance." },
];

const COMPANY_LINKS = [
  { to: "/services", title: "Services & Capabilities", desc: "Applied AI, Automation, ERP Integration, Software & Governance." },
  { to: "/case-studies", title: "Case Studies", desc: "Reference implementations and verified concept blueprints." },
  { to: "/insights", title: "Engineering Insights", desc: "Architecture briefs from RATVIC systems engineering teams." },
  { to: "/about", title: "About RATVIC", desc: "Engineering-first principles and operational discipline." },
  { to: "/contact", title: "Contact Engineers", desc: "Scope a system integration, pilot, or operational audit." },
  { to: "/book-consultation", title: "Book a Demo", desc: "Schedule a live technical walkthrough with RATVIC." },
];

export function Navbar() {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase() || "")
        .join("")
    : "RV";

  const activeLinks =
    openMenu === "solutions"
      ? SOLUTION_LINKS
      : openMenu === "industries"
        ? INDUSTRY_LINKS
        : openMenu === "company"
          ? COMPANY_LINKS
          : null;

  return (
    <SharedNavbar
      containerRef={navRef}
      brandSlot={
        <Link
          to="/"
          className="flex min-h-[44px] items-center gap-2.5 text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
        >
          <img
            src="/ratvic-logo-64.png"
            alt="RATVIC"
            width={28}
            height={28}
            className="h-7 w-7 rounded-md object-contain"
          />
          <span className="text-sm font-semibold tracking-[0.16em]">RATVIC</span>
        </Link>
      }
      navSlot={
        <nav className="hidden lg:flex items-center gap-2" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "solutions" ? null : "solutions")}
            aria-expanded={openMenu === "solutions"}
            className={`flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
              openMenu === "solutions" ? "text-[#3DDC97]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            Solutions{" "}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${openMenu === "solutions" ? "rotate-180" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "industries" ? null : "industries")}
            aria-expanded={openMenu === "industries"}
            className={`flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
              openMenu === "industries" ? "text-[#3DDC97]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            Industries{" "}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${openMenu === "industries" ? "rotate-180" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "company" ? null : "company")}
            aria-expanded={openMenu === "company"}
            className={`flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
              openMenu === "company" ? "text-[#3DDC97]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            Company{" "}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${openMenu === "company" ? "rotate-180" : ""}`}
            />
          </button>
        </nav>
      }
      actionsSlot={
        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="relative flex items-center gap-2.5">
              <a
                href={DASHBOARD_URL}
                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#007A74] bg-[#007A74]/20 px-3.5 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#007A74]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
              >
                Dashboard <ExternalLink className="h-3.5 w-3.5 text-[#3DDC97]" />
              </a>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                className="flex min-h-[38px] items-center gap-2 border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-left text-sm text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="h-6 w-6 object-cover" />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center bg-[#007A74] font-mono text-xs font-medium text-white">
                    {initials}
                  </span>
                )}
                <span className="max-w-[120px] truncate text-xs font-medium text-[#E8EDF2]">
                  {user.fullName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 border border-[#26313B] bg-[#141A20] p-2 shadow-2xl">
                  <div className="border-b border-[#26313B] px-3 py-2">
                    <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
                    <p className="mt-1 truncate font-mono text-[10px] text-[#3DDC97]">
                      {user.organizationName || "Workspace"} · {user.role}
                    </p>
                  </div>
                  <Link
                    to="/onboarding"
                    className="mt-1 flex items-center gap-2 px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                  >
                    <UserIcon className="h-3.5 w-3.5" /> Workspace Setup
                  </Link>
                  <a
                    href={DASHBOARD_URL}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Go to Dashboard
                  </a>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#EF4444] hover:bg-[#1B232B]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-2 text-sm text-[#94A3B8] transition-colors hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
              >
                Sign In
              </Link>
              <Link
                to="/book-consultation"
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
              >
                Book a Demo <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      }
      mobileToggleSlot={
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label="Toggle navigation menu"
          className="flex h-11 w-11 items-center justify-center border border-[#26313B] bg-[#141A20] text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      }
      megaMenuSlot={
        activeLinks ? (
          <MegaMenu
            links={activeLinks}
            columns={3}
            renderLink={(item) => (
              <Link
                key={item.to + item.title}
                to={item.to}
                className="group border border-[#26313B] bg-[#0B0F14] p-4 transition-colors hover:border-[#007A74]"
              >
                <p className="flex items-center justify-between text-sm font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                  <span>{item.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
              </Link>
            )}
          />
        ) : null
      }
      mobileNavSlot={
        <MobileNavigation open={mobileOpen}>
          <div id="mobile-nav-drawer" className="space-y-4">
            <nav aria-label="Mobile Navigation" className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">Solutions</p>
              <Link to="/solutions" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                All Solutions
              </Link>
              <Link
                to="/solutions/invoice-po-reconciliation"
                className="flex min-h-[44px] items-center pl-3 text-xs text-[#94A3B8]"
              >
                Invoice &amp; PO Reconciliation
              </Link>
              <Link to="/industries" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                Industries
              </Link>
              <Link
                to="/industries/manufacturing"
                className="flex min-h-[44px] items-center pl-3 text-xs text-[#94A3B8]"
              >
                Manufacturing
              </Link>
              <Link
                to="/industries/export-supply-chain"
                className="flex min-h-[44px] items-center pl-3 text-xs text-[#94A3B8]"
              >
                Export &amp; Supply Chain
              </Link>
              <Link
                to="/industries/financial-operations"
                className="flex min-h-[44px] items-center pl-3 text-xs text-[#94A3B8]"
              >
                Financial Operations
              </Link>
              <p className="pt-2 font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">Company</p>
              <Link to="/services" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                Services &amp; Capabilities
              </Link>
              <Link to="/case-studies" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                Case Studies
              </Link>
              <Link to="/insights" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                Insights
              </Link>
              <Link to="/about" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                About RATVIC
              </Link>
              <Link to="/contact" className="flex min-h-[44px] items-center text-sm text-[#E8EDF2]">
                Contact
              </Link>
            </nav>
            <div className="border-t border-[#26313B] pt-4 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="border border-[#26313B] bg-[#0B0F14] px-3 py-2">
                    <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate font-mono text-[11px] text-[#3DDC97]">{user.email}</p>
                  </div>
                  <a
                    href={DASHBOARD_URL}
                    className="flex min-h-[44px] items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white"
                  >
                    Go to Dashboard
                  </a>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[44px] border border-[#26313B] bg-[#141A20] px-4 py-2 text-sm text-[#EF4444]"
                  >
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#141A20] px-4 py-2 text-sm text-[#E8EDF2]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/book-consultation"
                    className="flex min-h-[44px] items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white"
                  >
                    Book a Demo
                  </Link>
                </>
              )}
            </div>
          </div>
        </MobileNavigation>
      }
    />
  );
}
