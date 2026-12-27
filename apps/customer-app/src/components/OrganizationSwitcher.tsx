// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Plus } from "lucide-react";
import type { OrganizationSummary } from "../../../../packages/types/src";

function orgInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ORG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function OrganizationSwitcher({
  organizations,
  selectedOrgId,
  fallbackName,
  onSelect,
  onCreateNew,
}: {
  organizations: OrganizationSummary[];
  selectedOrgId: string;
  fallbackName?: string | null;
  onSelect: (orgId: string) => void;
  onCreateNew: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const activeOrg =
    organizations.find((o) => o.id === selectedOrgId) || organizations[0] || null;
  const displayName = activeOrg?.name || fallbackName || "Active Workspace";
  const displayRole = activeOrg?.memberRole || "OWNER";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch organization workspace"
        className="inline-flex items-center gap-2.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-left transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007A74]/20 font-mono text-[10px] font-semibold text-[#007A74]">
          {orgInitials(displayName)}
        </span>
        <span className="hidden min-w-0 sm:flex sm:items-center sm:gap-2">
          <span className="max-w-[140px] truncate text-xs font-medium text-[#E8EDF2]">
            {displayName}
          </span>
          <span className="rounded-full border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
            {displayRole}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-1.5 shadow-2xl"
        >
          <div className="px-3 py-2">
            <p className="text-[11px] font-medium text-[#94A3B8]">
              Workspaces
            </p>
          </div>
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {organizations.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-[#E8EDF2]">
                <Building2 className="h-4 w-4 text-[#007A74]" />
                <span className="truncate">{displayName}</span>
              </div>
            ) : (
              organizations.map((org) => {
                const isSelected = org.id === (activeOrg?.id || selectedOrgId);
                return (
                  <button
                    key={org.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setOpen(false);
                      onSelect(org.id);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-[#1B232B] ${
                      isSelected ? "bg-[#007A74]/12 text-[#007A74]" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0B0F14] font-mono text-[10px] font-semibold text-[#007A74]">
                        {orgInitials(org.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#E8EDF2]">{org.name}</p>
                        <p className="font-mono text-[10px] text-[#94A3B8]">{org.memberRole}</p>
                      </div>
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#007A74]" />}
                  </button>
                );
              })
            )}
          </div>
          <div className="mt-1 border-t border-[#26313B] pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#007A74] transition-colors hover:bg-[#1B232B]"
            >
              <Plus className="h-3.5 w-3.5" /> Create New Organization
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
