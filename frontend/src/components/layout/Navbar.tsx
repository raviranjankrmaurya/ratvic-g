import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, X, ExternalLink, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { DASHBOARD_URL } from "../../lib/api";

type MenuKey = "services" | "solutions" | "industries" | null;

const SERVICE_LINKS = [
  { to: "/services/ai-agent-development", title: "AI Agent Development", desc: "Task-bounded agents with typed tool schemas." },
  { to: "/services/business-process-automation", title: "Business Process Automation", desc: "Transactional workflows replacing manual sheets." },
  { to: "/services/ai-integration", title: "AI Integration", desc: "ERP, WMS, and internal API adapter pipelines." },
  { to: "/services/software-engineering", title: "Software Engineering", desc: "Java 21, Rust, and TypeScript production platforms." },
  { to: "/services/document-intelligence", title: "Document Intelligence", desc: "Invoices, packing lists, and PO extraction." },
  { to: "/services/ai-governance-operations", title: "AI Governance & Operations", desc: "Policy enforcement, telemetry, and audit logs." },
];

const SOLUTION_LINKS = [
  { to: "/solutions", title: "All Applied Solutions", desc: "Reference systems built for operational verification." },
  { to: "/solutions/invoice-po-reconciliation", title: "Invoice & PO Reconciliation", desc: "3-way matching backed by Rust decimal verification." },
];

const INDUSTRY_LINKS = [
  { to: "/industries", title: "Industry Architecture", desc: "Sector blueprints built around physical workflows." },
  { to: "/industries/manufacturing", title: "Manufacturing", desc: "Procurement matching and plant quality verification." },
  { to: "/industries/export-supply-chain", title: "Export & Supply Chain", desc: "Pre-customs document parity and freight audit." },
];

export function Navbar() {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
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
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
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

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-[#26313B] bg-[#0B0F14]/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5 text-[#E8EDF2]">
            <span className="flex h-7 w-7 items-center justify-center border border-[#26313B] bg-[#141A20] font-mono text-xs font-semibold text-[#3DDC97]">
              R
            </span>
            <span className="text-sm font-semibold tracking-[0.14em]">RATVIC</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "services" ? null : "services")}
              aria-expanded={openMenu === "services"}
              className="flex items-center gap-1 px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Services <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "solutions" ? null : "solutions")}
              aria-expanded={openMenu === "solutions"}
              className="flex items-center gap-1 px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Solutions <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "industries" ? null : "industries")}
              aria-expanded={openMenu === "industries"}
              className="flex items-center gap-1 px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Industries <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <Link to="/case-studies" className="px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]">
              Case Studies
            </Link>
            <Link to="/insights" className="px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]">
              Insights
            </Link>
            <Link to="/about" className="px-3 py-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]">
              About
            </Link>
          </nav>
        </div>

        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="relative flex items-center gap-3">
              <a
                href={DASHBOARD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 border border-[#007A74] bg-[#007A74]/20 px-3 py-1.5 text-xs font-medium text-[#E8EDF2] hover:bg-[#007A74]/35"
              >
                Go to Dashboard <ExternalLink className="h-3.5 w-3.5 text-[#3DDC97]" />
              </a>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="flex items-center gap-2 border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-sm text-[#E8EDF2] hover:bg-[#1B232B]"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-6 w-6 object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center bg-[#007A74] font-mono text-xs font-medium text-[#E8EDF2]">
                    {initials}
                  </span>
                )}
                <span className="max-w-[140px] truncate text-xs font-medium">{user.fullName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-12 w-60 border border-[#26313B] bg-[#141A20] p-2 shadow-xl">
                  <div className="border-b border-[#26313B] px-3 py-2">
                    <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
                  </div>
                  <Link
                    to="/onboarding"
                    className="mt-1 flex items-center gap-2 px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                  >
                    <UserIcon className="h-3.5 w-3.5" /> Workspace Setup
                  </Link>
                  <a
                    href={DASHBOARD_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Go to Dashboard
                  </a>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#EF4444] hover:bg-[#1B232B]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
              >
                Sign In
              </Link>
              <Link
                to="/book-consultation"
                className="border border-[#007A74] bg-[#007A74] px-4 py-1.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85"
              >
                Book Consultation
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="flex h-9 w-9 items-center justify-center border border-[#26313B] bg-[#141A20] text-[#E8EDF2] lg:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Desktop Mega Menu */}
      {openMenu && (
        <div className="hidden border-t border-[#26313B] bg-[#141A20] lg:block">
          <div className="mx-auto max-w-7xl px-6 py-6">
            {openMenu === "services" && (
              <div className="grid grid-cols-3 gap-4">
                {SERVICE_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="border border-[#26313B] bg-[#0B0F14] p-4 hover:border-[#007A74]"
                  >
                    <p className="text-sm font-medium text-[#E8EDF2]">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            )}
            {openMenu === "solutions" && (
              <div className="grid grid-cols-2 gap-4">
                {SOLUTION_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="border border-[#26313B] bg-[#0B0F14] p-4 hover:border-[#007A74]"
                  >
                    <p className="text-sm font-medium text-[#E8EDF2]">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            )}
            {openMenu === "industries" && (
              <div className="grid grid-cols-3 gap-4">
                {INDUSTRY_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="border border-[#26313B] bg-[#0B0F14] p-4 hover:border-[#007A74]"
                  >
                    <p className="text-sm font-medium text-[#E8EDF2]">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#26313B] bg-[#0B0F14] px-4 py-6 lg:hidden">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">Practice</p>
              <Link to="/services" className="block py-1.5 text-sm text-[#E8EDF2]">Services</Link>
              <Link to="/solutions/invoice-po-reconciliation" className="block py-1.5 text-sm text-[#E8EDF2]">
                Invoice &amp; PO Reconciliation
              </Link>
              <Link to="/industries/manufacturing" className="block py-1.5 text-sm text-[#E8EDF2]">
                Manufacturing
              </Link>
              <Link to="/industries/export-supply-chain" className="block py-1.5 text-sm text-[#E8EDF2]">
                Export &amp; Supply Chain
              </Link>
              <Link to="/case-studies" className="block py-1.5 text-sm text-[#E8EDF2]">Case Studies</Link>
              <Link to="/insights" className="block py-1.5 text-sm text-[#E8EDF2]">Insights</Link>
              <Link to="/about" className="block py-1.5 text-sm text-[#E8EDF2]">About</Link>
              <Link to="/contact" className="block py-1.5 text-sm text-[#E8EDF2]">Contact</Link>
            </div>
            <div className="border-t border-[#26313B] pt-4 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <a
                    href={DASHBOARD_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-[#007A74] bg-[#007A74] px-4 py-2 text-center text-sm font-medium text-[#E8EDF2]"
                  >
                    Go to Dashboard ({user.fullName})
                  </a>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="border border-[#26313B] bg-[#141A20] px-4 py-2 text-sm text-[#EF4444]"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="border border-[#26313B] bg-[#141A20] px-4 py-2 text-center text-sm text-[#E8EDF2]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/book-consultation"
                    className="border border-[#007A74] bg-[#007A74] px-4 py-2 text-center text-sm font-medium text-[#E8EDF2]"
                  >
                    Book Consultation
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
