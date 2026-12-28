// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CaretDownIcon,
  CodeIcon,
  CpuIcon,
  FactoryIcon,
  FileTextIcon,
  GitBranchIcon,
  GlobeIcon,
  ListIcon,
  PackageIcon,
  PlugsConnectedIcon,
  ScalesIcon,
  ShieldCheckIcon,
  SignOutIcon,
  StackIcon,
  TruckIcon,
  UserCircleIcon,
  XIcon,
  MegaMenu,
  MobileNavigation,
  Navbar as SharedNavbar,
  ThemeSwitcher,
} from "../../../../packages/ui/src";
import { useAuth } from "../../context/AuthContext";
import { DASHBOARD_URL } from "../../lib/api";
import { trackPublicEvent } from "../../lib/analytics";
import { usePublicLocale } from "../../lib/i18n";
import { AiSearchModal } from "../interactive/AiSearchModal";
import { LanguageSelector } from "../interactive/LanguageSelector";

type MenuKey = "solutions" | "industries" | "platform" | "company" | null;

const MEGA_MENU_CONFIG = {
  solutions: {
    introTitle: "Explore verifiable RATVIC solutions",
    introDesc: "Deterministic verification systems combining document normalization with policy gates.",
    overviewTo: "/solutions",
    items: [
      { to: "/solutions/invoice-po-reconciliation", title: "Invoice & PO Reconciliation", desc: "3-way matching backed by Rust fixed-point arithmetic", icon: ScalesIcon },
      { to: "/solutions/document-processing", title: "Document Processing", desc: "Schema-bounded extraction with checksum gates", icon: StackIcon },
      { to: "/solutions/approval-workflows", title: "Approval Workflows", desc: "Human-in-the-loop queues and SHA-256 digests", icon: ShieldCheckIcon },
      { to: "/solutions/enterprise-workflow-automation", title: "Enterprise Workflow Automation", desc: "Transactional state machines and SLA queues", icon: GitBranchIcon },
      { to: "/services/artificial-intelligence", title: "Applied Artificial Intelligence", desc: "Structured extraction gated by typed rules", icon: CpuIcon },
    ],
  },
  industries: {
    introTitle: "Sector architectures for physical operations",
    introDesc: "Workflow blueprints aligned to manufacturing, customs trade, finance, logistics, and advisory teams.",
    overviewTo: "/industries",
    items: [
      { to: "/industries/manufacturing", title: "Manufacturing", desc: "Three-way procurement matching and plant QA", icon: FactoryIcon },
      { to: "/industries/export-supply-chain", title: "Export & Supply Chain", desc: "Pre-customs invoice & packing list parity", icon: GlobeIcon },
      { to: "/industries/financial-operations", title: "Financial Operations", desc: "Accounts payable tolerances and tax checks", icon: BuildingsIcon },
      { to: "/industries/logistics", title: "Logistics", desc: "Carrier freight bill vs lane rate-card audit", icon: TruckIcon },
      { to: "/industries/professional-services", title: "Professional Services", desc: "Vendor SOW verification and milestone gates", icon: BriefcaseIcon },
    ],
  },
  platform: {
    introTitle: "Governed AI & systems engineering stack",
    introDesc: "Enterprise microservices built with Java 21, Rust, PostgreSQL RLS, and TypeScript.",
    overviewTo: "/services",
    items: [
      { to: "/services/ai-agent-development", title: "AI Agent Development", desc: "Task-bounded agents with typed tool schemas", icon: CpuIcon },
      { to: "/services/document-intelligence", title: "Document Intelligence", desc: "Commercial invoice & manifest extraction", icon: FileTextIcon },
      { to: "/services/ai-integration", title: "AI Integration & Adapters", desc: "Custom ERP, webhook & REST adapters", icon: PlugsConnectedIcon },
      { to: "/services/business-process-automation", title: "Process Automation", desc: "Event-driven PostgreSQL outbox workflows", icon: GitBranchIcon },
      { to: "/services/software-engineering", title: "Enterprise Engineering", desc: "Java 21, Rust Axum, PostgreSQL & React", icon: CodeIcon },
      { to: "/services/ai-governance-operations", title: "AI Governance & Operations", desc: "Policy enforcement, SHA-256 digests & telemetry", icon: ShieldCheckIcon },
    ],
  },
  company: {
    introTitle: "Engineering principles, documentation & proof",
    introDesc: "Honest technical artifacts, reference architectures, and direct engineer scoping.",
    overviewTo: "/about",
    items: [
      { to: "/case-studies", title: "Case Studies & Demos", desc: "Product demonstrations and concept blueprints", icon: StackIcon },
      { to: "/insights", title: "Engineering Insights", desc: "Briefs from RATVIC systems engineering teams", icon: FileTextIcon },
      { to: "/about", title: "About RATVIC", desc: "Engineering-first principles and auditability", icon: ShieldCheckIcon },
      { to: "/contact", title: "Contact Engineers", desc: "Scope an ERP adapter or workflow audit", icon: PackageIcon },
      { to: "/book-consultation", title: "Book a Consultation", desc: "Schedule a scoping review with engineers", icon: ArrowRightIcon },
    ],
  },
} as const;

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
  const { copy } = usePublicLocale();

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

  const isGroupActive = (key: Exclude<MenuKey, null>): boolean => {
    const path = location.pathname;
    if (key === "solutions") return path.startsWith("/solutions") || path === "/services/artificial-intelligence";
    if (key === "industries") return path.startsWith("/industries");
    if (key === "platform") return path.startsWith("/services") && path !== "/services/artificial-intelligence";
    return (
      path === "/about" ||
      path === "/contact" ||
      path === "/book-consultation" ||
      path.startsWith("/case-studies") ||
      path.startsWith("/insights")
    );
  };

  const navTriggers: Array<{ key: Exclude<MenuKey, null>; label: string }> = [
    { key: "solutions", label: copy.nav.solutions },
    { key: "industries", label: copy.nav.industries },
    { key: "platform", label: copy.nav.platform },
    { key: "company", label: copy.nav.company },
  ];

  const activeConfig = openMenu ? MEGA_MENU_CONFIG[openMenu] : null;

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
          <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1" aria-label="Primary Navigation">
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
                  className={`relative flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] xl:px-3.5 xl:text-sm ${
                    active || currentSection
                      ? "bg-[#141A20] text-[#E8EDF2]"
                      : "text-[#94A3B8] hover:bg-[#141A20]/60 hover:text-[#E8EDF2]"
                  }`}
                >
                  <span>{label}</span>
                  <CaretDownIcon
                    size={14}
                    className={`transition-transform duration-200 ${active ? "rotate-180 text-[#007A74]" : ""}`}
                  />
                </button>
              );
            })}
          </nav>
        }
        actionsSlot={
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
            <ThemeSwitcher compact />

            {isAuthenticated && user ? (
              <div className="relative flex items-center gap-2">
                <a
                  href={DASHBOARD_URL}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#007A74] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {copy.nav.dashboard} <ArrowUpRightIcon size={14} />
                </a>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-expanded={accountMenuOpen}
                  className="flex min-h-[38px] items-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-left text-sm text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="h-5 w-5 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#007A74] text-[10px] font-semibold text-white">
                      {initials}
                    </span>
                  )}
                  <span className="max-w-[96px] truncate text-xs font-medium text-[#E8EDF2]">
                    {user.fullName}
                  </span>
                  <CaretDownIcon size={14} className="text-[#94A3B8]" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-[#26313B] bg-[#141A20] p-2 shadow-xl">
                    <div className="px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[#E8EDF2]">{user.fullName}</p>
                      <p className="truncate text-xs text-[#94A3B8]">{user.email}</p>
                      <p className="mt-1 truncate text-xs text-[#007A74]">
                        {user.organizationName || "Workspace"} · {user.role}
                      </p>
                    </div>
                    <Link
                      to="/onboarding"
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      <UserCircleIcon size={15} /> Workspace Setup
                    </Link>
                    <a
                      href={DASHBOARD_URL}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      <ArrowUpRightIcon size={15} /> Go to Dashboard
                    </a>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#EF4444] hover:bg-[#1B232B]"
                    >
                      <SignOutIcon size={15} /> Log Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] xl:px-4 xl:text-sm"
                >
                  {copy.nav.signIn}
                </Link>
                <Link
                  to="/book-consultation"
                  onClick={() =>
                    trackPublicEvent("nav_cta_click", {
                      cta_location: "navbar_desktop",
                      target: "/book-consultation",
                    })
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#007A74] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] xl:px-5 xl:text-sm"
                >
                  {copy.nav.bookDemo} <ArrowRightIcon size={14} />
                </Link>
              </>
            )}

            <LanguageSelector align="right" />
          </div>
        }
        mobileToggleSlot={
          <div className="flex items-center gap-2 lg:hidden">
            {isAuthenticated && user ? (
              <a
                href={DASHBOARD_URL}
                className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#007A74] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:text-sm"
              >
                {copy.nav.dashboard}
              </a>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:px-4 sm:text-sm"
              >
                {copy.nav.signIn}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              {mobileOpen ? <XIcon size={20} /> : <ListIcon size={20} />}
            </button>
          </div>
        }
        megaMenuSlot={
          <AnimatePresence>
            {activeConfig ? (
              <MegaMenu
                key={openMenu}
                introSlot={
                  <div className="flex h-full flex-col justify-between pr-2">
                    <div>
                      <p className="text-xl font-semibold text-[#E8EDF2]">{activeConfig.introTitle}</p>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
                        {activeConfig.introDesc}
                      </p>
                    </div>
                    <div className="mt-6">
                      <Link
                        to={activeConfig.overviewTo}
                        onClick={() => setOpenMenu(null)}
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#1B232B] px-4 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#007A74] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                      >
                        <span>{copy.nav.seeOverview}</span>
                        <ArrowRightIcon size={14} />
                      </Link>
                    </div>
                  </div>
                }
                contentSlot={
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeConfig.items.map((item) => {
                      const Icon = item.icon;
                      const isCurrentItem = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to + item.title}
                          to={item.to}
                          onClick={() => setOpenMenu(null)}
                          aria-current={isCurrentItem ? "page" : undefined}
                          className={`group flex items-start gap-3 rounded-xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                            isCurrentItem ? "bg-[#1B232B]" : "hover:bg-[#0B0F14]"
                          }`}
                        >
                          <Icon
                            size={17}
                            weight={isCurrentItem ? "duotone" : "regular"}
                            className={`mt-0.5 shrink-0 ${
                              isCurrentItem ? "text-[#007A74]" : "text-[#94A3B8] group-hover:text-[#007A74]"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#E8EDF2] group-hover:text-[#007A74]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[#94A3B8]">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                }
              />
            ) : null}
          </AnimatePresence>
        }
        mobileNavSlot={
          <MobileNavigation open={mobileOpen}>
            <div id="mobile-nav-drawer" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-2">
                  <ThemeSwitcher />
                  <LanguageSelector align="left" />
                </div>
                {!isAuthenticated && (
                  <Link
                    to="/book-consultation"
                    onClick={() =>
                      trackPublicEvent("nav_cta_click", {
                        cta_location: "navbar_tablet",
                        target: "/book-consultation",
                      })
                    }
                    className="hidden min-h-[38px] items-center justify-center gap-1 rounded-full bg-[#007A74] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006863] sm:inline-flex"
                  >
                    {copy.nav.bookDemo} <ArrowRightIcon size={14} />
                  </Link>
                )}
              </div>

              <nav aria-label="Mobile Navigation" className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">{copy.nav.solutions}</p>
                  <div className="grid grid-cols-1 gap-1.5 min-[360px]:grid-cols-2 sm:grid-cols-1">
                    <Link
                      to="/solutions"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      All Solutions
                    </Link>
                    <Link
                      to="/solutions/invoice-po-reconciliation"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Invoice &amp; PO Reconciliation
                    </Link>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">{copy.nav.industries}</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                    <Link
                      to="/industries"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      All Industries
                    </Link>
                    <Link
                      to="/industries/manufacturing"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Manufacturing
                    </Link>
                    <Link
                      to="/industries/export-supply-chain"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Export &amp; Supply Chain
                    </Link>
                    <Link
                      to="/industries/financial-operations"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    >
                      Financial Operations
                    </Link>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#007A74]">
                    {copy.nav.platform} &amp; {copy.nav.company}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                    <Link
                      to="/services"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Services
                    </Link>
                    <Link
                      to="/case-studies"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Case Studies
                    </Link>
                    <Link
                      to="/insights"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      Insights
                    </Link>
                    <Link
                      to="/about"
                      className="flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
                    >
                      About RATVIC
                    </Link>
                    <Link
                      to="/contact"
                      className="col-span-2 flex min-h-[40px] items-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] sm:col-span-1"
                    >
                      Contact Engineers
                    </Link>
                  </div>
                </div>
              </nav>

              {isAuthenticated && user ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="min-w-0 rounded-xl bg-[#0B0F14] px-3 py-1.5">
                    <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate text-xs text-[#94A3B8]">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/onboarding"
                      className="flex min-h-[40px] items-center justify-center rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E8EDF2]"
                    >
                      Setup
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="min-h-[40px] rounded-xl bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#EF4444]"
                    >
                      Log Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 sm:hidden">
                  <Link
                    to="/book-consultation"
                    onClick={() =>
                      trackPublicEvent("nav_cta_click", {
                        cta_location: "navbar_mobile",
                        target: "/book-consultation",
                      })
                    }
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#007A74] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#006863]"
                  >
                    {copy.nav.bookDemo} <ArrowRightIcon size={14} />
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
