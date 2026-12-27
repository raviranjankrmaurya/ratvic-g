// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckSquare,
  FileText,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  PackageCheck,
  Plug,
  Receipt,
  Scale,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../lib/api";

interface CommandItem {
  id: string;
  label: string;
  subtitle: string;
  to: string;
  category: string;
  icon: typeof LayoutDashboard;
}

const STATIC_ROUTES: CommandItem[] = [
  { id: "nav-overview", label: "Overview Dashboard", subtitle: "Workspace metrics, analytics, and pending actions", to: "/", category: "Navigation", icon: LayoutDashboard },
  { id: "nav-reconciliation", label: "Invoice Reconciliation", subtitle: "Match invoices against purchase orders", to: "/reconciliation", category: "Financial Ops", icon: Scale },
  { id: "nav-po", label: "Purchase Orders", subtitle: "Manage purchase orders and line items", to: "/purchase-orders", category: "Financial Ops", icon: Receipt },
  { id: "nav-grn", label: "Goods Receipts (GRN)", subtitle: "Track warehouse deliveries and 3-way matching readiness", to: "/goods-receipts", category: "Financial Ops", icon: PackageCheck },
  { id: "nav-exceptions", label: "Exceptions Queue", subtitle: "Review price, quantity, missing PO, and tax discrepancies", to: "/exceptions", category: "Financial Ops", icon: AlertTriangle },
  { id: "nav-approvals", label: "Approvals Gate", subtitle: "Sign off pending variance approvals", to: "/approvals", category: "Financial Ops", icon: CheckSquare },
  { id: "nav-documents", label: "Documents Library", subtitle: "Upload and inspect invoices, POs, and goods receipts", to: "/documents", category: "Workspace", icon: FileText },
  { id: "nav-agents", label: "AI Agents", subtitle: "Configure agent governance, permissions, and spend limits", to: "/agents", category: "Workspace", icon: Bot },
  { id: "nav-automations", label: "Automations", subtitle: "Manage automated operational workflows", to: "/automations", category: "Workspace", icon: GitBranch },
  { id: "nav-integrations", label: "Integrations", subtitle: "Connect ERP, EDI, and ledger systems", to: "/integrations", category: "Workspace", icon: Plug },
  { id: "nav-analytics", label: "Analytics", subtitle: "Financial totals and clearance analytics", to: "/analytics", category: "Insights", icon: Activity },
  { id: "nav-audit", label: "Audit Logs", subtitle: "Complete workspace activity and approval audit history", to: "/audit-logs", category: "Insights", icon: KeyRound },
  { id: "nav-members", label: "Team Members", subtitle: "Invite team members and manage workspace roles", to: "/members", category: "Administration", icon: Users },
  { id: "nav-settings", label: "Organization Settings", subtitle: "Manage workspace profile and active security sessions", to: "/settings", category: "Administration", icon: Settings },
];

export function CommandPalette({
  open,
  isViewerOnly = false,
  onClose,
}: {
  open: boolean;
  isViewerOnly?: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const { data: documents = [] } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
    enabled: open,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
    enabled: open,
  });

  const { data: agents = [] } = useQuery({
    queryKey: ["app", "agents"],
    queryFn: apiClient.app.getAgents,
    enabled: open,
  });

  const allItems = useMemo<CommandItem[]>(() => {
    const docItems: CommandItem[] = documents.slice(0, 20).map((d) => ({
      id: `doc-${d.id}`,
      label: `${d.documentNumber} — ${d.vendorName}`,
      subtitle: `${d.documentType} · ${d.currency} ${d.totalAmount.toFixed(2)} (${d.extractionStatus})`,
      to: d.documentType === "PURCHASE_ORDER" ? "/purchase-orders" : d.documentType === "GOODS_RECEIPT" ? "/goods-receipts" : "/documents",
      category: "Documents & Orders",
      icon: FileText,
    }));

    const runItems: CommandItem[] = runs.slice(0, 20).map((r) => ({
      id: `run-${r.id}`,
      label: `${r.purchaseOrderNumber} / ${r.invoiceNumber}`,
      subtitle: `${r.decision} · Variance ${r.currency} ${r.totalVariance.toFixed(2)} (${r.approvalStatus})`,
      to: r.approvalStatus === "PENDING_APPROVAL" ? "/approvals" : "/reconciliation",
      category: "Reconciliation Runs",
      icon: Scale,
    }));

    const agentItems: CommandItem[] = agents.slice(0, 12).map((a) => ({
      id: `agent-${a.id}`,
      label: a.name,
      subtitle: `${a.status} · ${a.modelProvider} ($${a.maxSpendPerRunUsd}/run)`,
      to: "/agents",
      category: "AI Agents",
      icon: Bot,
    }));

    const visibleRoutes = isViewerOnly
      ? STATIC_ROUTES.filter((r) => r.to !== "/members" && r.to !== "/billing")
      : STATIC_ROUTES;

    return [...visibleRoutes, ...runItems, ...docItems, ...agentItems];
  }, [documents, runs, agents, isViewerOnly]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [allItems, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const selectItem = (item: CommandItem) => {
    onClose();
    navigate(item.to);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Workspace Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#26313B] bg-[#141A20] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter" && filtered[activeIndex]) {
            e.preventDefault();
            selectItem(filtered[activeIndex]);
          }
        }}
      >
        <div className="flex items-center gap-2 border-b border-[#26313B] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#3DDC97]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoices, POs, documents, agents, or pages..."
            className="w-full bg-transparent text-sm text-[#E8EDF2] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#26313B] text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#26313B]">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#94A3B8]">
              No matching organization records or routes found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectItem(item)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    idx === activeIndex ? "bg-[#1B232B]" : "hover:bg-[#1B232B]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#E8EDF2]">{item.label}</p>
                      <p className="truncate font-mono text-[11px] text-[#94A3B8]">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
