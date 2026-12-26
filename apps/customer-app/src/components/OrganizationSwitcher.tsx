// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AlertCircle, Check, ChevronDown, Loader2, Plus, Settings2 } from "lucide-react";
import { OrgBrandDisplay } from "../../../../packages/ui/src";
import type { OrganizationSummary } from "../../../../packages/types/src";

export function OrganizationSwitcher({
  organizations,
  selectedOrgId,
  fallbackName,
  isLoading = false,
  hasError = false,
  onRetry,
  onSelect,
  onCreateNew,
  onManageOrganizations,
}: {
  organizations: OrganizationSummary[];
  selectedOrgId: string;
  fallbackName?: string | null;
  isLoading?: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  onSelect: (orgId: string) => void;
  onCreateNew: () => void;
  onManageOrganizations: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Defensive deduplication & active-only filter (archived/deleted workspaces stay hidden unless opened in Settings -> Workspaces).
  const activeOrganizations = useMemo(() => {
    const unique = new Map<string, OrganizationSummary>();
    for (const org of organizations) {
      const st = (org.status || "ACTIVE").toUpperCase();
      if (st === "ARCHIVED" || st === "DELETED") continue;
      if (!unique.has(org.id)) unique.set(org.id, org);
    }
    return Array.from(unique.values());
  }, [organizations]);

  const activeOrg =
    activeOrganizations.find((o) => o.id === selectedOrgId) || activeOrganizations[0] || null;
  const displayName = activeOrg?.name || fallbackName || "Workspace";
  const displayRole = (activeOrg?.memberRole || "OWNER").toUpperCase();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open || activeOrganizations.length === 0) return;
    const selectedIdx = activeOrganizations.findIndex((o) => o.id === activeOrg?.id);
    const startIdx = selectedIdx >= 0 ? selectedIdx : 0;
    setFocusedIndex(startIdx);
    optionRefs.current[startIdx]?.focus();
    const id = window.requestAnimationFrame(() => {
      optionRefs.current[startIdx]?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open, activeOrganizations, activeOrg?.id]);

  const handleListKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!open || activeOrganizations.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = (focusedIndex + 1) % activeOrganizations.length;
      setFocusedIndex(next);
      optionRefs.current[next]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = (focusedIndex - 1 + activeOrganizations.length) % activeOrganizations.length;
      setFocusedIndex(prev);
      optionRefs.current[prev]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusedIndex(0);
      optionRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      const last = activeOrganizations.length - 1;
      setFocusedIndex(last);
      optionRefs.current[last]?.focus();
    }
  };

  return (
    <div ref={containerRef} onKeyDown={handleListKeyDown} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Switch organization workspace (${displayName})`}
        className="inline-flex min-h-[38px] max-w-[180px] items-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-left transition-colors hover:border-[#007A74] hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:max-w-[280px] sm:px-3"
      >
        <OrgBrandDisplay
          name={displayName}
          logoUrl={activeOrg?.logoUrl}
          logoIcon={activeOrg?.logoIcon}
          sizeClass="h-6 w-6 text-[10px]"
        />
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate text-xs font-medium text-[#E8EDF2]">
            {displayName}
          </span>
          <span className="hidden shrink-0 rounded-full border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8] sm:inline-block">
            {displayRole}
          </span>
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#94A3B8] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Active workspaces"
          className="fixed left-3 right-3 top-14 z-50 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-1.5 shadow-2xl sm:absolute sm:left-0 sm:right-auto sm:top-12 sm:w-80"
        >
          <div className="flex items-center justify-between px-3 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              Workspaces ({activeOrganizations.length})
            </p>
            <span className="font-mono text-[10px] text-[#3DDC97]">ACTIVE</span>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 px-3 py-4 text-xs text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#007A74]" />
              <span>Loading workspaces...</span>
            </div>
          ) : hasError ? (
            <div className="space-y-2 rounded-xl border border-[#EF4444]/30 bg-[#0B0F14] p-3 text-xs">
              <div className="flex items-center gap-2 text-[#EF4444]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Could not load workspaces.</span>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="text-[11px] font-medium text-[#007A74] hover:underline"
                >
                  Retry loading
                </button>
              )}
            </div>
          ) : activeOrganizations.length === 0 ? (
            <div className="rounded-xl bg-[#0B0F14] px-3 py-3 text-xs text-[#94A3B8]">
              No active workspaces found. Create a new organization or restore an archived one.
            </div>
          ) : (
            <div className="max-h-64 space-y-0.5 overflow-y-auto">
              {activeOrganizations.map((org, idx) => {
                const isSelected = org.id === (activeOrg?.id || selectedOrgId);
                return (
                  <button
                    key={org.id}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setOpen(false);
                      onSelect(org.id);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      isSelected ? "bg-[#007A74]/12 text-[#007A74]" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <OrgBrandDisplay
                        name={org.name}
                        logoUrl={org.logoUrl}
                        logoIcon={org.logoIcon}
                        sizeClass="h-7 w-7 text-[10px]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#E8EDF2]">{org.name}</p>
                        <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A3B8]">
                          <span>{org.memberRole}</span>
                          {isSelected && <span className="text-[#3DDC97]">· Active</span>}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#007A74]" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-1.5 space-y-0.5 border-t border-[#26313B] pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew();
              }}
              className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#007A74] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Create New Organization</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onManageOrganizations();
              }}
              className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <Settings2 className="h-3.5 w-3.5 shrink-0" />
              <span>Manage Organizations</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
