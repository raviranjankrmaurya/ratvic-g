// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  ExternalLink,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import {
  MegaMenu,
  MobileNavigation,
  Navbar as SharedNavbar,
  ThemeSwitcher,
} from "../../../../packages/ui/src";
import { useAuth } from "../../context/AuthContext";
import { DASHBOARD_URL } from "../../lib/api";
import { trackPublicEvent } from "../../lib/analytics";
import { AiSearchModal } from "../interactive/AiSearchModal";

type MenuKey = "solutions" | "industries" | "platform" | "company" | null;

const SOLUTION_LINKS = [
  { to: "/solutions", title: "All Applied Solutions", desc: "Production blueprints engineered for deterministic verification." },
  { to: "/solutions/invoice-po-reconciliation", title: "Invoice & PO Reconciliation", desc: "3-way matching backed by Rust fixed-point arithmetic." },
  { to: "/solutions/document-processing", title: "Document Processing", desc: "Schema-bounded extraction with checksum validation." },
  { to: "/solutions/approval-workflows", title: "Approval Workflows", desc: "Human-in-the-loop thresholds and signed audit trails." },
  { to: "/solutions/enterprise-workflow-automation", title: "Enterprise Workflow Automation", desc: "Idempotent transactional state machines and SLA queues." },
  { to: "/services/artificial-intelligence", title: "Applied Artificial Intelligence", desc: "Structured extraction integrated with deterministic policy gates." },
];

const INDUSTRY_LINKS = [
  { to: "/industries", title: "All Industry Blueprints", desc: "Sector architectures designed around physical operations." },
  { to: "/industries/manufacturing", title: "Manufacturing", desc: "Procurement matching, mill certificates, and plant QA." },
  { to: "/industries/export-supply-chain", title: "Export & Supply Chain", desc: "Pre-customs document parity and shipment audit gates." },
  { to: "/industries/financial-operations", title: "Financial Operations", desc: "AP tolerance gates, tax verification, and controller sign-off." },
  { to: "/industries/logistics", title: "Logistics", desc: "Carrier freight bill vs contracted lane rate-card audit." },
  { to: "/industries/professional-services", title: "Professional Services", desc: "Vendor SOW verification and milestone approval governance." },
];

const PLATFORM_LINKS = [
  { to: "/services/ai-agent-development", title: "AI Agent Development", desc: "Task-bounded agents with typed tool schemas & spend caps." },
  { to: "/services/document-intelligence", title: "Document Intelligence", desc: "Multi-page commercial invoice & packing list parsing." },
  { to: "/services/ai-integration", title: "AI Integration & Adapters", desc: "ERP, WMS, and internal API bridges with failover gates." },
  { to: "/services/business-process-automation", title: "Process Automation", desc: "Event-driven workflows backed by PostgreSQL outboxes." },
  { to: "/services/software-engineering", title: "Enterprise Engineering", desc: "Java 21 Spring Boot, Rust, PostgreSQL, and TypeScript." },
  { to: "/services/ai-governance-operations", title: "AI Governance & Operations", desc: "Policy enforcement, SHA-256 digests, and audit controls." },
];

const COMPANY_LINKS = [
  { to: "/services", title: "Services & Capabilities", desc: "Seven engineering disciplines uniting AI and systems architecture." },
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
  const [searchOpen, setSearchOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const triggerRefs = useRef<Record<Exclude<MenuKey, null>, HTMLButtonElement | null>>({
    solutions: null,
    industries: null,
    platform: null,
    company: null,
  });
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        if (openMenu && triggerRefs.current[openMenu]) {
          triggerRefs.current[openMenu]?.focus();
        }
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
  }, [openMenu]);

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
        : openMenu === "platform"
          ? PLATFORM_LINKS
          : openMenu === "company"
            ? COMPANY_LINKS
            : null;

  const isGroupActive = (key: Exclude<MenuKey, null>): boolean => {
    const path = location.pathname;
    if (key === "solutions") return path.startsWith("/solutions") || path === "/services/artificial-intelligence";
    if (key === "industries") return path.startsWith("/industries");
    if (key === "platform") return path.startsWith("/services") && path !== "/services/artificial-intelligence";
    return path === "/about" || path === "/contact" || path === "/book-consultation" || path.startsWith("/case-studies") || path.startsWith("/insights");
  };

  const navTriggerCls = (key: Exclude<MenuKey, null>) => {
    const isOpen = openMenu === key;
    const isCurrent = isGroupActive(key);
    return `relative flex min-h-[40px] items-center gap-1 rounded px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
      isOpen || isCurrent ? "text-[#E8EDF2]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
    }`;
  };

  const navTriggers: Array<{ key: Exclude<MenuKey, null>; label: string }> = [
    { key: "solutions", label: "Solutions" },
    { key: "industries", label: "Industries" },
    { key: "platform", label: "Platform" },
    { key: "company", label: "Company" },
  ];

  return (
    <>
      <SharedNavbar
        containerRef={navRef}
        brandSlot={
          <Link
            to="/"
            className="flex min-h-[44px] items-center gap-2.5 text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <img
              src="/ratvic-logo-64.png"
              alt="RATVIC"
              width={28}
              height={28}
              className="h-7 w-7 rounded object-contain"
            />
            <span className="text-sm font-semibold text-[#E8EDF2]">RATVIC</span>
          </Link>
        }
        navSlot={
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {navTriggers.map(({ key, label }) => {
              const active = openMenu === key;
              const currentSection = isGroupActive(key);
              return (
                <button
                  key={key}
                  ref={(el) => {
                    triggerRefs.current[key] = el;
                  }}
                  type="button"
                  onClick={() => setOpenMenu(active ? null : key)}
                  aria-expanded={active}
                  aria-current={currentSection ? "true" : undefined}
                  className={navTriggerCls(key)}
                >
                  <span>{label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${active ? "rotate-180 text-[#007A74]" : ""}`}
                    strokeWidth={1.75}
                  />
                  {(active || currentSection) && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-2.5 right-2.5 h-[2px] rounded-full bg-[#007A74]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        }
        actionsSlot={
          <div className="hidden lg:flex items-center gap-2.5">
            <ThemeSwitcher compact />

            {isAuthenticated && user ? (
              <div className="relative flex items-center gap-2">
                <a
                  href={DASHBOARD_URL}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-[#007A74] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Dashboard <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-expanded={accountMenuOpen}
                  className="flex min-h-[38px] items-center gap-2 rounded bg-[#141A20] px-2.5 py-1.5 text-left text-sm text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="h-6 w-6 rounded object-cover" />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-[#007A74] text-xs font-semibold text-white">
                      {initials}
                    </span>
                  )}
                  <span className="max-w-[100px] truncate text-xs font-medium text-[#E8EDF2]">
                    {user.fullName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" strokeWidth={1.75} />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-md border border-[#26313B] bg-[#141A20] p-2 shadow-lg">
                    <div className="px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[#E8EDF2]">{user.fullName}</p>
                      <p className="truncate text-xs text-[#94A3B8]">{user.email}</p>
                      <p className="mt-1 truncate text-xs text-[#007A74]">
                        {user.organizationName || "Workspace"} · {user.role}
                      </p>
                    </div>
                    <Link
                      to="/onboarding"
                      className="mt-1 flex items-center gap-2 rounded px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      <UserIcon className="h-3.5 w-3.5" strokeWidth={1.75} /> Workspace Setup
                    </Link>
                    <a
                      href={DASHBOARD_URL}
                      className="flex items-center gap-2 rounded px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} /> Go to Dashboard
                    </a>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-[#EF4444] hover:bg-[#1B232B]"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} /> Log Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center rounded bg-[#141A20] px-3.5 py-2 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Sign In
                </Link>
                <Link
                  to="/book-consultation"
                  onClick={() => trackPublicEvent("nav_cta_click", { cta_location: "navbar_desktop", target: "/book-consultation" })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-[#007A74] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Book a Demo <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Link>
              </>
            )}
          </div>
        }
        mobileToggleSlot={
          <div className="flex items-center gap-2 lg:hidden">
            {isAuthenticated && user ? (
              <a
                href={DASHBOARD_URL}
                className="inline-flex min-h-[44px] items-center justify-center rounded bg-[#007A74] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:px-3.5 sm:text-sm"
              >
                Dashboard
              </a>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded bg-[#141A20] px-3 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:px-4 sm:text-sm"
              >
                Sign In
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Toggle navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded bg-[#141A20] text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              {mobileOpen ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
            </button>
          </div>
        }
        megaMenuSlot={
          <AnimatePresence>
            {activeLinks ? (
              <MegaMenu
                key={openMenu}
                links={activeLinks}
                columns={3}
                renderLink={(item) => {
                  const isCurrentItem = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to + item.title}
                      to={item.to}
                      onClick={() => setOpenMenu(null)}
                      aria-current={isCurrentItem ? "page" : undefined}
                      className={`group rounded p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                        isCurrentItem
                          ? "border-l-2 border-[#007A74] bg-[#1B232B]"
                          : "bg-[#0B0F14] hover:bg-[#1B232B]"
                      }`}
                    >
                      <p className="flex items-center justify-between text-sm font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                        <span>{item.title}</span>
                        <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={1.75} />
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
                    </Link>
                  );
                }}
              />
            ) : null}
          </AnimatePresence>
        }
        mobileNavSlot={
          <MobileNavigation open={mobileOpen}>
            <div id="mobile-nav-drawer" className="space-y-4">
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-medium text-[#94A3B8]">
                  Appearance
                </span>
                <div className="flex items-center gap-2">
                  <ThemeSwitcher />
                  {!isAuthenticated && (
                    <Link
                      to="/book-consultation"
                      onClick={() => trackPublicEvent("nav_cta_click", { cta_location: "navbar_tablet", target: "/book-consultation" })}
                      className="hidden min-h-[38px] items-center justify-center gap-1 rounded bg-[#007A74] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] sm:inline-flex"
                    >
                      Book a Demo <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  )}
                </div>
              </div>

              <nav aria-label="Mobile Navigation" className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">
                    Solutions
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2 sm:grid-cols-1">
                    <Link
                      to="/solutions"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      All Solutions
                    </Link>
                    <Link
                      to="/solutions/invoice-po-reconciliation"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Invoice &amp; PO Reconciliation
                    </Link>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">
                    Industries
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                    <Link
                      to="/industries"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      All Industries
                    </Link>
                    <Link
                      to="/industries/manufacturing"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Manufacturing
                    </Link>
                    <Link
                      to="/industries/export-supply-chain"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Export &amp; Supply Chain
                    </Link>
                    <Link
                      to="/industries/financial-operations"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Financial Operations
                    </Link>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">
                    Platform &amp; Company
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                    <Link
                      to="/services"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Services
                    </Link>
                    <Link
                      to="/case-studies"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Case Studies
                    </Link>
                    <Link
                      to="/insights"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Insights
                    </Link>
                    <Link
                      to="/about"
                      className="flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      About RATVIC
                    </Link>
                    <Link
                      to="/contact"
                      className="col-span-2 flex min-h-[40px] items-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] sm:col-span-1"
                    >
                      Contact Engineers
                    </Link>
                  </div>
                </div>
              </nav>

              {isAuthenticated && user ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="min-w-0 rounded bg-[#0B0F14] px-3 py-1.5">
                    <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate text-xs text-[#94A3B8]">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/onboarding"
                      className="flex min-h-[40px] items-center justify-center rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2]"
                    >
                      Setup
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="min-h-[40px] rounded bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#EF4444]"
                    >
                      Log Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 sm:hidden">
                  <Link
                    to="/book-consultation"
                    onClick={() => trackPublicEvent("nav_cta_click", { cta_location: "navbar_mobile", target: "/book-consultation" })}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded bg-[#007A74] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#006863]"
                  >
                    Book a Demo <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              )}
            </div>
          </MobileNavigation>
        }
      />

      <AiSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
