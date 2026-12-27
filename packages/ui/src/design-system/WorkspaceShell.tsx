// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  CaretRightIcon,
  ListIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  SignOutIcon,
  UserCircleIcon,
  XIcon,
} from "./icons";
import { ThemeSwitcher } from "../components/ThemeSwitcher";

export type WorkspaceIconComponent = React.ComponentType<{
  size?: number | string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  className?: string;
}>;

export interface WorkspaceNavItem {
  to: string;
  end?: boolean;
  label: string;
  icon: WorkspaceIconComponent;
  badge?: number | null;
  badgeTone?: "blue" | "amber" | "red";
}

export interface WorkspaceNavGroup {
  id: string;
  label?: string;
  items: WorkspaceNavItem[];
}

export interface WorkspaceUser {
  fullName: string;
  email: string;
  role?: string;
  avatarUrl?: string | null;
}

export function Panel({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-3xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 transition-colors ${className}`}
    >
      {children}
    </div>
  );
}

function AvatarCircle({
  fullName,
  avatarUrl,
  sizeClass,
}: {
  fullName: string;
  avatarUrl?: string | null;
  sizeClass: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const safeSrc =
    avatarUrl &&
    (avatarUrl.startsWith("https://") || avatarUrl.startsWith("/api/v1/auth/avatar/"))
      ? avatarUrl
      : null;

  if (safeSrc && !imgFailed) {
    return (
      <img
        src={safeSrc}
        alt={`${fullName} profile photo`}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-[#26313B] object-cover`}
      />
    );
  }
  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-[#007A74] font-semibold text-white`}
    >
      {getInitials(fullName)}
    </span>
  );
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function NavSection({
  group,
  minimal,
  onNavigate,
}: {
  group: WorkspaceNavGroup;
  minimal: boolean;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(true);
  const expanded = minimal || !group.label || open;

  return (
    <section>
      {minimal && group.label && (
        <hr className="mx-4 my-2 border-[#26313B]" />
      )}
      {!minimal && group.label && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-2 ml-3 mr-2 flex h-8 w-[calc(100%-1.25rem)] items-center gap-2 rounded-full pl-2.5 pr-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8] transition-colors hover:bg-[#1B232B]"
        >
          <CaretRightIcon
            size={12}
            weight="bold"
            className={`shrink-0 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
          />
          <span className="truncate">{group.label}</span>
        </button>
      )}

      {expanded && (
        <div className="space-y-0.5">
          {group.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={minimal ? item.label : undefined}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex h-9 items-center text-[13.5px] transition-colors ${
                    minimal
                      ? "mx-auto w-10 justify-center rounded-full px-0"
                      : "justify-between rounded-r-full pl-5 pr-3.5 mr-2"
                  } ${isActive ? "ratvic-nav-active" : "ratvic-nav-item"}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-3.5">
                      <Icon
                        size={18}
                        weight={isActive ? "duotone" : "regular"}
                        className="shrink-0"
                      />
                      {!minimal && <span className="truncate">{item.label}</span>}
                    </span>
                    {!minimal && typeof item.badge === "number" && item.badge > 0 && (
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          item.badgeTone === "red"
                            ? "bg-[#EF4444]/15 text-[#EF4444]"
                            : item.badgeTone === "amber"
                              ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                              : "bg-[#007A74]/15 text-[#007A74]"
                        }`}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function WorkspaceShell({
  brandName,
  brandTag,
  brandHref,
  brandLogoSrc = "/ratvic-logo.png",
  navGroups,
  navAriaLabel = "Workspace navigation",
  headerLeftExtra,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search workspace...",
  onSearchButtonClick,
  searchShortcutHint = "⌘K",
  rightActions,
  user,
  onLogout,
  accountSettingsPath,
  helpHref,
  footerCredit = "RATVIC Workspace",
  collapsedStorageKey = "ratvic_workspace_sidebar",
  children,
}: {
  brandName: string;
  brandTag?: string;
  brandHref?: string;
  brandLogoSrc?: string;
  navGroups: WorkspaceNavGroup[];
  navAriaLabel?: string;
  headerLeftExtra?: React.ReactNode;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  onSearchButtonClick?: () => void;
  searchShortcutHint?: string;
  rightActions?: React.ReactNode;
  user: WorkspaceUser;
  onLogout: () => void;
  accountSettingsPath?: string;
  helpHref?: string;
  footerCredit?: string;
  collapsedStorageKey?: string;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return (
        typeof window !== "undefined" &&
        window.sessionStorage.getItem(collapsedStorageKey) === "collapsed"
      );
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(
          collapsedStorageKey,
          next ? "collapsed" : "expanded"
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  const renderSidebarBody = (isMinimal: boolean, closeDrawer: () => void) => (
    <nav aria-label={navAriaLabel} className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pt-3 pb-2">
        <div className={`flex h-11 items-center ${isMinimal ? "justify-center" : "gap-2 px-1"}`}>
          <button
            type="button"
            onClick={() => {
              if (mobileOpen) {
                setMobileOpen(false);
              } else {
                toggleCollapsed();
              }
            }}
            aria-label={isMinimal ? "Expand sidebar" : "Collapse sidebar"}
            title={isMinimal ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
          >
            {isMinimal ? (
              <img
                src={brandLogoSrc}
                alt={brandName}
                className="h-7 w-7 rounded-lg object-contain"
              />
            ) : (
              <ListIcon size={20} weight="regular" />
            )}
          </button>
          {!isMinimal && (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {brandHref ? (
                <a href={brandHref} className="flex min-w-0 items-center gap-2">
                  <img
                    src={brandLogoSrc}
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-lg object-contain"
                  />
                  <span className="truncate text-[15px] font-semibold text-[#E8EDF2]">
                    {brandName}
                  </span>
                </a>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={brandLogoSrc}
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-lg object-contain"
                  />
                  <span className="truncate text-[15px] font-semibold text-[#E8EDF2]">
                    {brandName}
                  </span>
                </div>
              )}
              {brandTag && (
                <span className="shrink-0 rounded-md bg-[#007A74]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#007A74]">
                  {brandTag}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain py-2">
        {navGroups.map((group) => (
          <NavSection
            key={group.id}
            group={group}
            minimal={isMinimal}
            onNavigate={closeDrawer}
          />
        ))}
      </div>

      {!isMinimal && (
        <div className="shrink-0 space-y-1.5 border-t border-[#26313B]/70 px-4 py-3">
          {helpHref && (
            <a
              href={helpHref}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
            >
              <span className="flex items-center gap-2">
                <QuestionIcon size={15} />
                <span>Documentation</span>
              </span>
              <span className="font-mono text-[10px]">↗</span>
            </a>
          )}
          <p className="px-2 text-[11px] text-[#94A3B8]">{footerCredit}</p>
        </div>
      )}
    </nav>
  );

  return (
    <div
      className={`grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden ratvic-workspace-canvas transition-[grid-template-columns] duration-200 ${
        collapsed ? "lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid-cols-[260px_minmax(0,1fr)]"
      }`}
    >
      {/* Desktop Independent Fixed Sidebar */}
      <aside className="hidden h-full min-h-0 overflow-hidden ratvic-workspace-canvas lg:block">
        {renderSidebarBody(collapsed, () => undefined)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-hidden ratvic-workspace-canvas shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
            >
              <XIcon size={18} />
            </button>
            {renderSidebarBody(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex min-h-0 min-w-0 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] lg:hidden"
            >
              <ListIcon size={20} />
            </button>
            {headerLeftExtra}
          </div>

          {/* Mailflare Search Pill */}
          <div className="flex min-w-0 flex-1 justify-center">
            {onSearchChange !== undefined ? (
              <div className="ratvic-search-pill flex h-9 w-full max-w-xl items-center gap-1.5 rounded-full px-2.5 transition-shadow focus-within:ring-2 focus-within:ring-[#007A74]/40 sm:h-11 sm:gap-2.5 sm:px-4">
                <MagnifyingGlassIcon size={16} className="shrink-0 text-[#94A3B8] sm:h-[18px] sm:w-[18px]" />
                <input
                  type="search"
                  value={searchValue ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  aria-label={searchPlaceholder}
                  placeholder={searchPlaceholder}
                  className="h-full min-w-0 flex-1 bg-transparent text-xs text-[#E8EDF2] outline-none placeholder:text-[#94A3B8] sm:text-sm"
                />
                {searchValue && (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    aria-label="Clear search"
                    className="rounded-full p-1 text-[#94A3B8] hover:text-[#E8EDF2]"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
            ) : onSearchButtonClick ? (
              <button
                type="button"
                aria-label={searchPlaceholder}
                onClick={onSearchButtonClick}
                className="ratvic-search-pill flex h-10 w-10 items-center justify-center rounded-full px-0 text-sm text-[#94A3B8] transition-all hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:h-11 sm:w-full sm:max-w-xl sm:justify-between sm:gap-3 sm:px-4"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <MagnifyingGlassIcon size={18} className="shrink-0" />
                  <span className="hidden truncate sm:inline">{searchPlaceholder}</span>
                </span>
                <kbd className="hidden sm:inline rounded-md border border-[#26313B] bg-[#141A20] px-2 py-0.5 font-mono text-[11px] text-[#94A3B8]">
                  {searchShortcutHint}
                </kbd>
              </button>
            ) : null}
          </div>

          {/* Header Right Controls & Clean Avatar Menu */}
          <div className="flex shrink-0 items-center gap-1.5">
            {rightActions}
            <ThemeSwitcher compact />

            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                aria-label="Account menu"
                title={`${user.fullName} (${user.email})`}
                className="flex h-9 w-9 items-center justify-center rounded-full shadow-xs transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <AvatarCircle fullName={user.fullName} avatarUrl={user.avatarUrl} sizeClass="h-9 w-9 text-xs" />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#26313B] bg-[#141A20] p-2 shadow-xl"
                >
                  <div className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                    <AvatarCircle fullName={user.fullName} avatarUrl={user.avatarUrl} sizeClass="h-10 w-10 text-sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#E8EDF2]">
                        {user.fullName}
                      </p>
                      <p className="truncate text-xs text-[#94A3B8]">{user.email}</p>
                      {user.role && (
                        <span className="mt-1 inline-block rounded-full bg-[#007A74]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#007A74]">
                          {user.role}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="my-1.5 border-t border-[#26313B]" />
                  {accountSettingsPath && (
                    <NavLink
                      to={accountSettingsPath}
                      onClick={() => setAccountOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#E8EDF2] hover:bg-[#1B232B]"
                    >
                      <UserCircleIcon size={16} className="text-[#94A3B8]" />
                      <span>Organization Settings</span>
                    </NavLink>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
                  >
                    <SignOutIcon size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Crisp Independent Scrollable Workspace Surface */}
        <main
          id="main-content"
          tabIndex={-1}
          className="ratvic-workspace-pane min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain border-t lg:rounded-tl-3xl lg:border-l px-4 py-6 sm:px-6 lg:px-8 focus:outline-none"
        >
          <div className="mx-auto max-w-[1360px] space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
