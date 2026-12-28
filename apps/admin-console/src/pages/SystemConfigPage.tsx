// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react";
import {
  Drawer,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type {
  ConfigurationChangeHistoryItem,
  InfrastructureHealthCheckItem,
  SystemConfigItem,
} from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  FilterToolbar,
  formatMoney,
  formatTimestamp,
  PaginationBar,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

type AiProviderKey = "OPENAI" | "GEMINI" | "ANTHROPIC" | "OPENAI_COMPATIBLE";

const FALLBACK_MODELS: Record<AiProviderKey, string[]> = {
  OPENAI: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o"],
  GEMINI: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  ANTHROPIC: ["claude-3-7-sonnet-latest", "claude-3-5-haiku-latest", "claude-sonnet-4-0"],
  OPENAI_COMPATIBLE: ["default"],
};

const SERVICE_REMEDIATION: Record<
  string,
  { envVars: string[]; docsNote: string; docTitle: string; docUrl: string }
> = {
  SPRING_BACKEND_API: {
    envVars: ["DATABASE_URL", "JWT_SECRET", "RATVIC_CREDENTIAL_ENCRYPTION_KEY", "API_PUBLIC_URL"],
    docsNote:
      "Primary Java 21 + Spring Boot control plane enforcing session cookies, RBAC, tenant scoping, SSRF validation, and audit logging.",
    docTitle: "Control Plane & Software Engineering",
    docUrl: "https://ratvic.in/services/software-engineering",
  },
  POSTGRES_DATABASE: {
    envVars: ["DATABASE_URL", "DATABASE_USERNAME", "DATABASE_PASSWORD"],
    docsNote:
      "Primary PostgreSQL persistence backing Flyway-migrated tenant ledgers, workflow checkpoints, and immutable audit history.",
    docTitle: "Database & Durable Persistence Architecture",
    docUrl: "https://ratvic.in/services/software-engineering",
  },
  POSTGRES_RLS: {
    envVars: ["DATABASE_USERNAME", "POSTGRES_HOST"],
    docsNote:
      "Row-Level Security (`FORCE ROW LEVEL SECURITY`) isolating multi-tenant operational tables under transaction-local `app.organization_id`.",
    docTitle: "Tenant Isolation & PostgreSQL RLS Governance",
    docUrl: "https://ratvic.in/services/ai-governance-operations",
  },
  DOCLING_DOCUMENT_WORKER: {
    envVars: ["RATVIC_DOCLING_ENABLED", "RATVIC_DOCLING_URL", "RATVIC_DOCLING_INTERNAL_SECRET"],
    docsNote:
      "Optional OCR & layout parser. When DISABLED, PDFBox handles text-based PDFs on the backend. Deploy services/docling-worker (2 GiB+ RAM recommended) and configure HTTPS/private URL + shared secret.",
    docTitle: "Document Intelligence Architecture & Deployment",
    docUrl: "https://ratvic.in/services/document-intelligence",
  },
  LANGGRAPH_AGENT_ORCHESTRATOR: {
    envVars: [
      "RATVIC_AGENT_ORCHESTRATOR_ENABLED",
      "RATVIC_AGENT_ORCHESTRATOR_URL",
      "RATVIC_AGENT_ORCHESTRATOR_SECRET",
      "LANGGRAPH_POSTGRES_URI",
    ],
    docsNote:
      "Optional stateful LangGraph reconciliation orchestrator with PostgreSQL checkpoints and mandatory human interrupt(). Falls back to deterministic CONTROL_PLANE_GUARD when DISABLED.",
    docTitle: "AI Agent Development & Approval Controls",
    docUrl: "https://ratvic.in/services/ai-agent-development",
  },
  LITELLM_AI_GATEWAY: {
    envVars: ["RATVIC_LITELLM_ENABLED", "RATVIC_LITELLM_URL", "RATVIC_LITELLM_MASTER_KEY"],
    docsNote:
      "Centralized AI gateway proxy. When DISABLED, tenant/admin BYOK requests route directly over HTTPS from Spring Boot when routingMode=DIRECT.",
    docTitle: "AI Governance & Gateway Operations",
    docUrl: "https://ratvic.in/services/ai-governance-operations",
  },
  RUST_RECONCILIATION_ENGINE: {
    envVars: ["EMBEDDED_RUST_ENGINE", "RUST_ENGINE_URL", "RUST_ENGINE_TIMEOUT_MS"],
    docsNote: "Fixed-point rust_decimal reconciliation & SHA-256 verification engine.",
    docTitle: "Deterministic Invoice & PO Reconciliation",
    docUrl: "https://ratvic.in/solutions/invoice-po-reconciliation",
  },
  REDIS_CACHE: {
    envVars: ["REDIS_URL"],
    docsNote: "Upstash/Redis distributed rate-limit store with Bucket4j fallback.",
    docTitle: "AI Governance & Infrastructure Controls",
    docUrl: "https://ratvic.in/services/ai-governance-operations",
  },
  EMAIL_PROVIDER_RESEND: {
    envVars: ["RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "RESEND_FROM_EMAIL", "RESEND_NOTIFY_EMAIL"],
    docsNote: "Transactional email and fail-closed Svix webhook signature validation.",
    docTitle: "Enterprise Integration & Webhook Security",
    docUrl: "https://ratvic.in/services/ai-integration",
  },
};

export function SystemConfigPage() {
  const qc = useQueryClient();

  // Runtime health state
  const [probingService, setProbingService] = useState<string | null>(null);
  const [singleProbeError, setSingleProbeError] = useState<unknown>(null);
  const [inspectProbe, setInspectProbe] = useState<InfrastructureHealthCheckItem | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Typed config registry filters & modals
  const [configSearch, setConfigSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [editTarget, setEditTarget] = useState<SystemConfigItem | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [rollbackTarget, setRollbackTarget] = useState<ConfigurationChangeHistoryItem | null>(null);
  const [resetDefaultTarget, setResetDefaultTarget] = useState<SystemConfigItem | null>(null);
  const [historyPage, setHistoryPage] = useState(0);

  // Admin AI Provider Credential & Usage Control Plane state
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [provider, setProvider] = useState<AiProviderKey>("OPENAI");
  const [model, setModel] = useState<string>("gpt-4.1-mini");
  const [customEndpoint, setCustomEndpoint] = useState<string>("");
  const [apiKey, setApiKey] = useState<string>("");
  const [allowedFallbacks, setAllowedFallbacks] = useState<string[]>([]);
  const [confirmDeleteCred, setConfirmDeleteCred] = useState(false);
  const [usageOrgFilter, setUsageOrgFilter] = useState<string>("ALL");
  const [usageFrom, setUsageFrom] = useState<string>("");
  const [usageTo, setUsageTo] = useState<string>("");
  const [usagePage, setUsagePage] = useState<number>(0);

  // Gateway policy draft
  const [routingMode, setRoutingMode] = useState<string>("DIRECT");
  const [preferredModel, setPreferredModel] = useState<string>("");
  const [fallbackModel, setFallbackModel] = useState<string>("");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState<string>("25.00");
  const [maxRpm, setMaxRpm] = useState<string>("60");
  const [allowFallbackModels, setAllowFallbackModels] = useState<boolean>(true);
  const [redactPiiInTraces, setRedactPiiInTraces] = useState<boolean>(true);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-system-config"],
    queryFn: apiClient.admin.getSystemConfig,
  });

  const orgsQuery = useQuery({
    queryKey: ["admin-organizations"],
    queryFn: apiClient.admin.getOrganizations,
  });

  useEffect(() => {
    if (!selectedOrgId && orgsQuery.data && orgsQuery.data.length > 0) {
      setSelectedOrgId(orgsQuery.data[0].id);
    }
  }, [orgsQuery.data, selectedOrgId]);

  const aiSettingsQuery = useQuery({
    queryKey: ["admin-ai-settings", selectedOrgId],
    queryFn: () => apiClient.admin.getAdminAiSettings(selectedOrgId),
    enabled: Boolean(selectedOrgId),
  });

  const aiPolicyQuery = useQuery({
    queryKey: ["admin-ai-policy", selectedOrgId],
    queryFn: () => apiClient.admin.getAdminAiPolicy(selectedOrgId),
    enabled: Boolean(selectedOrgId),
  });

  const aiUsageQuery = useQuery({
    queryKey: ["admin-ai-usage", usageOrgFilter, usageFrom, usageTo, usagePage],
    queryFn: () =>
      apiClient.admin.getAdminAiUsage({
        organizationId: usageOrgFilter === "ALL" ? undefined : usageOrgFilter,
        from: usageFrom ? new Date(`${usageFrom}T00:00:00Z`).toISOString() : undefined,
        to: usageTo ? new Date(`${usageTo}T23:59:59Z`).toISOString() : undefined,
        page: usagePage,
        size: 10,
      }),
  });

  useEffect(() => {
    const s = aiSettingsQuery.data;
    if (!s) return;
    if (!s.configured) {
      setProvider("OPENAI");
      setModel("gpt-4.1-mini");
      setCustomEndpoint("");
      setApiKey("");
      setAllowedFallbacks([]);
      return;
    }
    if (s.provider && typeof s.provider === "string") {
      setProvider(s.provider as AiProviderKey);
    }
    if (s.model && typeof s.model === "string") {
      setModel(s.model);
    }
    setCustomEndpoint(typeof s.customEndpoint === "string" ? s.customEndpoint : "");
    setAllowedFallbacks(
      Array.isArray(s.allowedFallbackProviders) ? s.allowedFallbackProviders.map(String) : []
    );
  }, [aiSettingsQuery.data]);

  useEffect(() => {
    const p = aiPolicyQuery.data;
    if (!p) return;
    if (typeof p.routingMode === "string") setRoutingMode(p.routingMode);
    setPreferredModel(typeof p.preferredModel === "string" ? p.preferredModel : "");
    setFallbackModel(typeof p.fallbackModel === "string" ? p.fallbackModel : "");
    if (p.dailyBudgetUsd !== undefined && p.dailyBudgetUsd !== null) {
      setDailyBudgetUsd(String(p.dailyBudgetUsd));
    }
    if (p.maxRequestsPerMinute !== undefined && p.maxRequestsPerMinute !== null) {
      setMaxRpm(String(p.maxRequestsPerMinute));
    }
    setAllowFallbackModels(p.allowFallbackModels !== false);
    setRedactPiiInTraces(p.redactPiiInTraces !== false);
  }, [aiPolicyQuery.data]);

  const refreshProbes = useMutation({
    mutationFn: apiClient.admin.refreshHealthProbes,
    onSuccess: () => {
      setSingleProbeError(null);
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const handleProbeSingle = async (serviceName: string) => {
    setProbingService(serviceName);
    setSingleProbeError(null);
    try {
      const updated = await apiClient.admin.refreshSingleHealthProbe(serviceName);
      if (inspectProbe && inspectProbe.serviceName === serviceName) {
        setInspectProbe(updated);
      }
      await qc.invalidateQueries({ queryKey: ["admin-system-config"] });
      await qc.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err) {
      setSingleProbeError(err);
    } finally {
      setProbingService(null);
    }
  };

  const saveConfig = useMutation({
    mutationFn: ({ configKey, configValue, reason }: { configKey: string; configValue: string; reason: string }) =>
      apiClient.admin.updateSystemConfig(configKey, configValue, reason),
    onSuccess: () => {
      setEditTarget(null);
      setChangeReason("");
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
    },
  });

  const rollback = useMutation({
    mutationFn: ({ configKey, historyId, reason }: { configKey: string; historyId?: string; reason: string }) =>
      apiClient.admin.rollbackSystemConfig(configKey, historyId, reason),
    onSuccess: () => {
      setRollbackTarget(null);
      setResetDefaultTarget(null);
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
    },
  });

  const saveAiCreds = useMutation({
    mutationFn: () =>
      apiClient.admin.saveAdminAiSettings({
        organizationId: selectedOrgId,
        provider,
        model: model.trim() || undefined,
        apiKey: apiKey.trim() || undefined,
        customEndpoint: provider === "OPENAI_COMPATIBLE" ? customEndpoint.trim() : undefined,
        allowedFallbackProviders: allowedFallbacks,
        isDefault: true,
      }),
    onSuccess: () => {
      setApiKey("");
      void qc.invalidateQueries({ queryKey: ["admin-ai-settings", selectedOrgId] });
      void qc.invalidateQueries({ queryKey: ["admin-agents"] });
    },
  });

  const verifyAiCreds = useMutation({
    mutationFn: () => apiClient.admin.verifyAdminAiSettings(selectedOrgId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-ai-settings", selectedOrgId] });
      void qc.invalidateQueries({ queryKey: ["admin-ai-usage"] });
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: ["admin-ai-settings", selectedOrgId] });
    },
  });

  const deleteAiCreds = useMutation({
    mutationFn: () => apiClient.admin.deleteAdminAiSettings(selectedOrgId),
    onSuccess: () => {
      setConfirmDeleteCred(false);
      setApiKey("");
      void qc.invalidateQueries({ queryKey: ["admin-ai-settings", selectedOrgId] });
    },
  });

  const saveAiPolicy = useMutation({
    mutationFn: () =>
      apiClient.admin.updateAdminAiPolicy({
        organizationId: selectedOrgId,
        routingMode,
        preferredModel: preferredModel.trim(),
        fallbackModel: fallbackModel.trim(),
        dailyBudgetUsd: Number(dailyBudgetUsd),
        maxRequestsPerMinute: Number(maxRpm),
        allowFallbackModels,
        redactPiiInTraces,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-ai-policy", selectedOrgId] });
    },
  });

  const copyDiagnostics = async (probe: InfrastructureHealthCheckItem) => {
    const safePayload = {
      serviceName: probe.serviceName,
      status: probe.status,
      configurationStatus: probe.configurationStatus,
      deploymentMode: probe.deploymentMode,
      endpointOrTarget: probe.endpointOrTarget,
      latencyMs: probe.latencyMs,
      lastCheckedAt: probe.lastCheckedAt,
      lastSuccessAt: probe.lastSuccessAt,
      lastFailureAt: probe.lastFailureAt,
      reason: probe.reason || probe.errorMessage,
      details: probe.details,
    };
    try {
      await navigator.clipboard?.writeText(JSON.stringify(safePayload, null, 2));
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
  };

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (isError) return <QueryErrorBanner error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  const categories = ["ALL", ...Array.from(new Set((data.configs || []).map((c) => c.category)))];
  const filteredConfigs = (data.configs || []).filter((c) => {
    const matchCat = categoryFilter === "ALL" || c.category === categoryFilter;
    const q = configSearch.trim().toLowerCase();
    const matchQ =
      !q || c.configKey.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const historyList = data.changeHistory || [];
  const HISTORY_PAGE_SIZE = 10;
  const pagedHistory = historyList.slice(
    historyPage * HISTORY_PAGE_SIZE,
    (historyPage + 1) * HISTORY_PAGE_SIZE
  );

  const aiSettings = aiSettingsQuery.data;
  const supportedModelsMap =
    (aiSettings?.supportedModels as Record<string, string[]> | undefined) || FALLBACK_MODELS;
  const providerModels = supportedModelsMap[provider] || ["default"];
  const credState = String(aiSettings?.connectionState || aiSettings?.status || "NOT_CONFIGURED");
  const usageTotals = (aiUsageQuery.data?.totals || {}) as Record<string, number>;
  const usageEvents = (aiUsageQuery.data?.events || []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Live Diagnostic Probes & AI Control Plane"
        title="System Configuration & Runtime Health"
        actions={
          <SecondaryButton
            disabled={refreshProbes.isPending}
            onClick={() => refreshProbes.mutate()}
            className="px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshProbes.isPending ? "animate-spin" : ""}`} />
            {refreshProbes.isPending ? "Probing All Services..." : "Run All Live Probes"}
          </SecondaryButton>
        }
      />

      {(refreshProbes.isError || singleProbeError || rollback.isError) && (
        <QueryErrorBanner error={refreshProbes.error || singleProbeError || rollback.error} />
      )}

      {/* 1. Infrastructure & Engine Runtime Health */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Infrastructure &amp; Engine Runtime Health</h2>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            Checked: {formatTimestamp(data.checkedAt)}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data.healthChecks || []).map((probe) => {
            const message = probe.reason || probe.errorMessage;
            const messageBoxClass =
              probe.status === "HEALTHY"
                ? "border-[#22C55E]/30 bg-[#22C55E]/5 text-[#3DDC97]"
                : probe.status === "DISABLED"
                  ? "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
                  : probe.status === "DEGRADED"
                    ? "border-[#F59E0B]/40 bg-[#F59E0B]/5 text-[#F59E0B]"
                    : "border-[#EF4444]/30 bg-[#EF4444]/5 text-[#EF4444]";
            const isProbingThis = probingService === probe.serviceName;
            return (
              <div
                key={probe.serviceName}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium text-[#E8EDF2]">{probe.serviceName}</span>
                    <StatusBadge status={probe.status} />
                  </div>
                  <p
                    className="mt-2 truncate font-mono text-[11px] text-[#94A3B8]"
                    title={probe.endpointOrTarget || ""}
                  >
                    Target: {probe.endpointOrTarget || "unconfigured"}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Config: {probe.configurationStatus || "—"} · Mode: {probe.deploymentMode || "—"}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Latency: {probe.latencyMs ?? 0} ms · Checked: {formatTimestamp(probe.lastCheckedAt)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Last Healthy: {probe.lastSuccessAt ? formatTimestamp(probe.lastSuccessAt) : "Never"}
                    {probe.lastFailureAt ? ` · Last Failure: ${formatTimestamp(probe.lastFailureAt)}` : ""}
                  </p>
                  {message && (
                    <p className={`mt-2 rounded-lg border p-2 font-mono text-[11px] ${messageBoxClass}`}>
                      {message}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#26313B] pt-3">
                  <SecondaryButton
                    disabled={isProbingThis || refreshProbes.isPending}
                    onClick={() => void handleProbeSingle(probe.serviceName)}
                    className="px-2.5 py-1 text-[11px]"
                  >
                    <RefreshCw className={`h-3 w-3 ${isProbingThis ? "animate-spin" : ""}`} />
                    Check now
                  </SecondaryButton>
                  <SecondaryButton
                    onClick={() => setInspectProbe(probe)}
                    className="px-2.5 py-1 text-[11px]"
                  >
                    <FileCode2 className="h-3 w-3" /> Config &amp; Docs
                  </SecondaryButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. AI Provider Credentials, Verification & Usage Accounting */}
      <section className="space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">
              BYOK ENCRYPTED CONTROL PLANE · ZERO BROWSER SECRETS
            </p>
            <h2 className="text-sm font-semibold text-[#E8EDF2]">
              AI Provider Credentials, Verification &amp; Token Usage
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="admin-ai-org-select" className="text-[#94A3B8]">
              Target Workspace:
            </label>
            <select
              id="admin-ai-org-select"
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
            >
              {(orgsQuery.data || []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {(saveAiCreds.isError || verifyAiCreds.isError || deleteAiCreds.isError || saveAiPolicy.isError) && (
          <QueryErrorBanner
            error={saveAiCreds.error || verifyAiCreds.error || deleteAiCreds.error || saveAiPolicy.error}
          />
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Left: Credential Configuration + Verify */}
          <div className="space-y-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#3DDC97]" />
                <span className="font-semibold text-[#E8EDF2]">Provider Credential</span>
              </div>
              <StatusBadge status={credState} />
            </div>

            <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-3">
              <p className="font-mono text-[11px] text-[#E8EDF2]">
                {aiSettings?.configured
                  ? `${String(aiSettings.provider)} · ${String(aiSettings.model)} · Fingerprint: ${String(aiSettings.keyFingerprint || "—")}`
                  : "No provider credential configured yet."}
              </p>
              {Boolean(aiSettings?.lastVerifiedAt) && (
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Last Verified: {formatTimestamp(String(aiSettings?.lastVerifiedAt))}
                </p>
              )}
              {Boolean(aiSettings?.lastVerificationError) && (
                <p className="mt-1 font-mono text-[11px] text-[#EF4444]">
                  Last Error: {String(aiSettings?.lastVerificationError)}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-ai-provider" className="block text-[11px] font-medium text-[#94A3B8]">
                  Provider
                </label>
                <select
                  id="admin-ai-provider"
                  value={provider}
                  onChange={(e) => {
                    const next = e.target.value as AiProviderKey;
                    setProvider(next);
                    const defaults = (aiSettings?.defaultModels as Record<string, string> | undefined) || {};
                    setModel(defaults[next] || FALLBACK_MODELS[next][0]);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-2 text-xs text-[#E8EDF2]"
                >
                  <option value="OPENAI">OpenAI</option>
                  <option value="GEMINI">Google Gemini</option>
                  <option value="ANTHROPIC">Anthropic</option>
                  <option value="OPENAI_COMPATIBLE">OpenAI-Compatible (HTTPS)</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-ai-model-preset" className="block text-[11px] font-medium text-[#94A3B8]">
                  Supported Model Preset
                </label>
                <select
                  id="admin-ai-model-preset"
                  value={providerModels.includes(model) ? model : "__CUSTOM__"}
                  onChange={(e) => {
                    if (e.target.value !== "__CUSTOM__") setModel(e.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-2 text-xs text-[#E8EDF2]"
                >
                  {providerModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom model ID...</option>
                </select>
              </div>
            </div>

            <TextInput
              id="admin-ai-model-id"
              label="Model ID *"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g., gpt-4.1-mini"
            />

            {provider === "OPENAI_COMPATIBLE" && (
              <TextInput
                id="admin-ai-endpoint"
                label="Custom OpenAI-Compatible Endpoint (HTTPS SSRF-Validated) *"
                value={customEndpoint}
                onChange={(e) => setCustomEndpoint(e.target.value)}
                placeholder="https://inference.vendor.example/v1"
              />
            )}

            <TextInput
              id="admin-ai-key"
              type="password"
              label={
                aiSettings?.configured
                  ? "Replace API Key (leave blank to keep encrypted key)"
                  : "Provider API Key (AES-256-GCM encrypted at rest) *"
              }
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-... / AIza..."
            />

            <div>
              <p className="text-[11px] font-medium text-[#94A3B8]">Allowed Fallback Providers</p>
              <div className="mt-1.5 flex flex-wrap gap-3">
                {(["OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE"] as AiProviderKey[])
                  .filter((p) => p !== provider)
                  .map((fp) => {
                    const checked = allowedFallbacks.includes(fp);
                    return (
                      <label key={fp} className="inline-flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setAllowedFallbacks((prev) =>
                              e.target.checked ? [...prev, fp] : prev.filter((x) => x !== fp)
                            )
                          }
                        />
                        {fp}
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <PrimaryButton
                disabled={!selectedOrgId || saveAiCreds.isPending || (!aiSettings?.configured && !apiKey.trim())}
                onClick={() => saveAiCreds.mutate()}
                className="px-3 py-1.5 text-xs"
              >
                {saveAiCreds.isPending ? "Encrypting & Saving..." : "Save Credential"}
              </PrimaryButton>
              <SecondaryButton
                disabled={!selectedOrgId || !aiSettings?.configured || verifyAiCreds.isPending}
                onClick={() => verifyAiCreds.mutate()}
                className="px-3 py-1.5 text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {verifyAiCreds.isPending ? "Verifying Live..." : "Verify Key"}
              </SecondaryButton>
              {Boolean(aiSettings?.configured) && (
                <SecondaryButton
                  disabled={deleteAiCreds.isPending}
                  onClick={() => setConfirmDeleteCred(true)}
                  className="border-[#EF4444]/60 px-3 py-1.5 text-xs text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Key
                </SecondaryButton>
              )}
            </div>
            {verifyAiCreds.isSuccess && (
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#3DDC97]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Real provider verification succeeded (
                {String(verifyAiCreds.data?.latencyMs ?? 0)} ms).
              </p>
            )}
          </div>

          {/* Right: Gateway Routing, Spend Limits & Platform Token Accounting */}
          <div className="space-y-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#E8EDF2]">Gateway Routing &amp; Spend Guardrails</span>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                LiteLLM: {aiPolicyQuery.data?.liteLlmEnabled ? "ENABLED" : "DIRECT_DEFAULT"}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-routing-mode" className="block text-[11px] text-[#94A3B8]">
                  Routing Mode
                </label>
                <select
                  id="admin-routing-mode"
                  value={routingMode}
                  onChange={(e) => setRoutingMode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-2 text-xs text-[#E8EDF2]"
                >
                  <option value="DIRECT">DIRECT (Backend HTTPS)</option>
                  <option value="LITELLM_PROXY">LITELLM_PROXY</option>
                </select>
              </div>
              <TextInput
                id="admin-preferred-model"
                label="Preferred Model Override"
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                placeholder="Optional override (e.g., gpt-4.1)"
              />
              <TextInput
                id="admin-fallback-model"
                label="Fallback Model ID"
                value={fallbackModel}
                onChange={(e) => setFallbackModel(e.target.value)}
                placeholder="e.g., gpt-4.1-mini"
              />
              <TextInput
                id="admin-daily-budget"
                label="Daily Budget (USD)"
                type="number"
                step="0.01"
                value={dailyBudgetUsd}
                onChange={(e) => setDailyBudgetUsd(e.target.value)}
              />
              <TextInput
                id="admin-rpm-limit"
                label="Rate Limit (Req / Min)"
                type="number"
                value={maxRpm}
                onChange={(e) => setMaxRpm(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                <input
                  type="checkbox"
                  checked={allowFallbackModels}
                  onChange={(e) => setAllowFallbackModels(e.target.checked)}
                />
                Allow automatic model fallback on 429/5xx
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                <input
                  type="checkbox"
                  checked={redactPiiInTraces}
                  onChange={(e) => setRedactPiiInTraces(e.target.checked)}
                />
                Redact PII &amp; prompts in Langfuse telemetry
              </label>
            </div>

            <SecondaryButton
              disabled={!selectedOrgId || saveAiPolicy.isPending}
              onClick={() => saveAiPolicy.mutate()}
              className="px-3 py-1.5 text-xs"
            >
              {saveAiPolicy.isPending ? "Saving Policy..." : "Save Gateway Policy"}
            </SecondaryButton>

            {/* Token Accounting Counters */}
            <div className="border-t border-[#26313B] pt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#E8EDF2]">Verified Token Accounting</span>
                <SecondaryButton onClick={() => void aiUsageQuery.refetch()} className="px-2.5 py-1 text-[11px]">
                  <RefreshCw className={`h-3 w-3 ${aiUsageQuery.isFetching ? "animate-spin" : ""}`} /> Refresh
                </SecondaryButton>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Succeeded Requests</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {usageTotals.requests ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Input Tokens</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {(usageTotals.input_tokens ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Output Tokens</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {(usageTotals.output_tokens ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Total Tokens</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#3DDC97]">
                    {(usageTotals.total_tokens ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Failed Requests</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#EF4444]">
                    {usageTotals.failed_requests ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Est. Cost (USD)</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {formatMoney(Number(usageTotals.estimated_cost_usd ?? 0))}
                  </p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Measured provider-reported runs: {usageTotals.measured_requests ?? 0} /{" "}
                {usageTotals.requests ?? 0} · Unmeasured runs remain NULL (never fabricated).
              </p>
            </div>
          </div>
        </div>

        {/* Date Filter & Request Ledger */}
        <div className="space-y-3 border-t border-[#26313B] pt-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-[#E8EDF2]">AI Request &amp; Token Event Log</h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter usage by organization"
                value={usageOrgFilter}
                onChange={(e) => {
                  setUsageOrgFilter(e.target.value);
                  setUsagePage(0);
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
              >
                <option value="ALL">All Organizations</option>
                {(orgsQuery.data || []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Usage from date"
                value={usageFrom}
                onChange={(e) => {
                  setUsageFrom(e.target.value);
                  setUsagePage(0);
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-xs text-[#E8EDF2]"
              />
              <input
                type="date"
                aria-label="Usage to date"
                value={usageTo}
                onChange={(e) => {
                  setUsageTo(e.target.value);
                  setUsagePage(0);
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-xs text-[#E8EDF2]"
              />
            </div>
          </div>

          {usageEvents.length === 0 ? (
            <p className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-center text-[#94A3B8]">
              No AI requests recorded for the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#26313B] bg-[#0B0F14]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#26313B] font-mono text-[11px] uppercase text-[#94A3B8]">
                  <tr>
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Organization</th>
                    <th className="px-3 py-2">Provider / Model</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Tokens (In / Out)</th>
                    <th className="px-3 py-2">Latency</th>
                    <th className="px-3 py-2">Route / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26313B]">
                  {usageEvents.map((ev) => (
                    <tr key={String(ev.id)}>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                        {formatTimestamp(String(ev.created_at))}
                      </td>
                      <td className="px-3 py-2 text-[#E8EDF2]">
                        {String(ev.organization_name || ev.organization_id)}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#E8EDF2]">
                        {String(ev.provider)} / {String(ev.model)}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={String(ev.request_status || "SUCCESS")} />
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#E8EDF2]">
                        {ev.input_tokens === null || ev.input_tokens === undefined
                          ? "unavailable"
                          : `${String(ev.input_tokens)} / ${String(ev.output_tokens)}`}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                        {ev.latency_ms ? `${String(ev.latency_ms)} ms` : "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                        {ev.error_category
                          ? String(ev.error_category)
                          : `${String(ev.gateway_route || "DIRECT")}${ev.fallback_used ? " (fallback)" : ""}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar
            page={usagePage}
            pageSize={10}
            total={Number(aiUsageQuery.data?.totalEvents || 0)}
            onPageChange={setUsagePage}
          />
        </div>
      </section>

      {/* 3. Typed System Configuration Registry */}
      <section className="space-y-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">
            SERVER-ENFORCED POLICY PARAMETERS
          </p>
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Typed System Configuration Registry</h2>
        </div>

        <FilterToolbar
          search={configSearch}
          onSearchChange={setConfigSearch}
          searchPlaceholder="Search config key or description..."
          filters={
            <select
              aria-label="Filter configuration category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          }
        />

        <div className="space-y-2.5">
          {filteredConfigs.map((c) => (
            <div
              key={c.configKey}
              className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-medium text-[#3DDC97]">{c.configKey}</span>
                  <span className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                    {c.dataType || "STRING"} {c.allowedRange ? `(${c.allowedRange})` : ""}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#94A3B8]">{c.category}</span>
                </div>
                <p className="mt-1 text-[#E8EDF2]">{c.description}</p>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Current: <span className="text-[#E8EDF2]">{c.configValue}</span> · Default:{" "}
                  {c.defaultValue || "—"} · Last updated by {c.updatedByEmail || "system"} (
                  {formatTimestamp(c.updatedAt)})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!c.sensitive && c.defaultValue && c.configValue !== c.defaultValue && (
                  <SecondaryButton
                    onClick={() => setResetDefaultTarget(c)}
                    className="px-2.5 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Default
                  </SecondaryButton>
                )}
                <SecondaryButton
                  onClick={() => {
                    saveConfig.reset();
                    setEditTarget(c);
                    setDraftValue(c.configValue);
                    setChangeReason("");
                  }}
                  className="px-3 py-1.5 text-xs"
                >
                  <Sliders className="h-3.5 w-3.5" /> Configure
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Configuration Change History & Safe Rollback */}
      <section className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
        <div className="border-b border-[#26313B] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#E8EDF2]">Configuration Change History</h3>
        </div>
        {historyList.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#94A3B8]">No configuration changes recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-2.5">Key</th>
                  <th className="px-4 py-2.5">Previous → New</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Changed At</th>
                  <th className="px-4 py-2.5 text-right">Rollback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B]">
                {pagedHistory.map((h) => (
                  <tr key={h.id} className="hover:bg-[#1B232B]">
                    <td className="px-4 py-2 font-mono text-[#3DDC97]">{h.configKey}</td>
                    <td className="px-4 py-2 font-mono text-[#E8EDF2]">
                      {h.previousValue || "—"} → {h.newValue}
                    </td>
                    <td className="px-4 py-2 text-[#94A3B8]">{h.reason}</td>
                    <td className="px-4 py-2 text-[#94A3B8]">{h.changedByEmail || "system"}</td>
                    <td className="px-4 py-2 font-mono text-[11px] text-[#94A3B8]">
                      {formatTimestamp(h.changedAt)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {h.previousValue && h.previousValue !== "[REDACTED]" && (
                        <SecondaryButton onClick={() => setRollbackTarget(h)} className="px-2.5 py-1 text-xs">
                          <RotateCcw className="h-3 w-3" /> Revert to {h.previousValue}
                        </SecondaryButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={historyPage}
          pageSize={HISTORY_PAGE_SIZE}
          total={historyList.length}
          onPageChange={setHistoryPage}
        />
      </section>

      {/* Probe Details & Troubleshooting Drawer */}
      <Drawer
        open={Boolean(inspectProbe)}
        title={inspectProbe ? `Service Diagnostics: ${inspectProbe.serviceName}` : ""}
        onClose={() => {
          setInspectProbe(null);
          setCopiedDiag(false);
        }}
      >
        {inspectProbe && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{inspectProbe.serviceName}</span>
                <StatusBadge status={inspectProbe.status} />
              </div>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Target: <span className="text-[#E8EDF2]">{inspectProbe.endpointOrTarget || "—"}</span>
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Configuration: {inspectProbe.configurationStatus || "—"} · Mode:{" "}
                {inspectProbe.deploymentMode || "—"}
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Latency: {inspectProbe.latencyMs ?? 0} ms · Last Healthy:{" "}
                {inspectProbe.lastSuccessAt ? formatTimestamp(inspectProbe.lastSuccessAt) : "Never"}
              </p>
              {inspectProbe.lastFailureAt && (
                <p className="font-mono text-[11px] text-[#EF4444]">
                  Last Failure: {formatTimestamp(inspectProbe.lastFailureAt)}
                </p>
              )}
              {(inspectProbe.reason || inspectProbe.errorMessage) && (
                <p className="rounded-lg border border-[#26313B] bg-[#0B0F14] p-2.5 font-mono text-[11px] text-[#E8EDF2]">
                  {inspectProbe.reason || inspectProbe.errorMessage}
                </p>
              )}
            </div>

            {SERVICE_REMEDIATION[inspectProbe.serviceName] && (
              <div className="space-y-2 rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
                <h4 className="font-mono text-[11px] uppercase text-[#3DDC97]">
                  Required Environment Variables (Names Only)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_REMEDIATION[inspectProbe.serviceName].envVars.map((envName) => (
                    <span
                      key={envName}
                      className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[11px] text-[#E8EDF2]"
                    >
                      {envName}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                  {SERVICE_REMEDIATION[inspectProbe.serviceName].docsNote}
                </p>
                <a
                  href={SERVICE_REMEDIATION[inspectProbe.serviceName].docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#3DDC97] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                >
                  <span>{SERVICE_REMEDIATION[inspectProbe.serviceName].docTitle}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {inspectProbe.details && Object.keys(inspectProbe.details).length > 0 && (
              <div className="space-y-2 rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
                <h4 className="font-mono text-[11px] uppercase text-[#94A3B8]">Runtime Probe Details</h4>
                <pre className="overflow-x-auto rounded-lg bg-[#0B0F14] p-3 font-mono text-[11px] text-[#E8EDF2]">
                  {JSON.stringify(inspectProbe.details, null, 2)}
                </pre>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                disabled={probingService === inspectProbe.serviceName}
                onClick={() => void handleProbeSingle(inspectProbe.serviceName)}
                className="px-3 py-1.5 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${probingService === inspectProbe.serviceName ? "animate-spin" : ""}`}
                />
                Check Now
              </SecondaryButton>
              <SecondaryButton
                onClick={() => void copyDiagnostics(inspectProbe)}
                className="px-3 py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedDiag ? "Copied Safe JSON" : "Copy Safe Diagnostics"}
              </SecondaryButton>
            </div>
          </div>
        )}
      </Drawer>

      {/* Edit Configuration Modal with Inline Validation Error & Type-Aware Inputs */}
      <Modal
        open={Boolean(editTarget)}
        title={editTarget ? `Update ${editTarget.configKey}` : ""}
        onClose={() => {
          setEditTarget(null);
          saveConfig.reset();
        }}
      >
        {editTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">{editTarget.description}</p>
            <p className="font-mono text-[11px] text-[#3DDC97]">
              Type: {editTarget.dataType || "STRING"}{" "}
              {editTarget.allowedRange ? `· Allowed range: ${editTarget.allowedRange}` : ""}
            </p>
            {saveConfig.isError && <QueryErrorBanner error={saveConfig.error} />}
            {editTarget.dataType === "BOOLEAN" ? (
              <div>
                <label htmlFor="cfg-val-bool" className="block text-xs font-medium text-[#E8EDF2]">
                  New Boolean Value *
                </label>
                <select
                  id="cfg-val-bool"
                  value={draftValue.toLowerCase() === "true" ? "true" : "false"}
                  onChange={(e) => setDraftValue(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
                >
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              </div>
            ) : (
              <TextInput
                id="cfg-val"
                label="New Configuration Value *"
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
              />
            )}
            <TextInput
              id="cfg-reason"
              label="Change Justification (logged to audit ledger) *"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder="e.g., Adjusted post-quarter reconciliation tolerance policy"
            />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setEditTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                disabled={!draftValue.trim() || !changeReason.trim() || saveConfig.isPending}
                onClick={() =>
                  saveConfig.mutate({
                    configKey: editTarget.configKey,
                    configValue: draftValue.trim(),
                    reason: changeReason.trim(),
                  })
                }
              >
                {saveConfig.isPending ? "Validating & Saving..." : "Apply Configuration"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        requireReason
        disabled={rollback.isPending}
        reasonLabel="Rollback Reason"
        title={`Revert ${rollbackTarget?.configKey} to "${rollbackTarget?.previousValue}"`}
        description="Rolling back restores the previous value and writes a new entry in configuration change history and audit logs."
        confirmLabel="Execute Rollback"
        onCancel={() => { if (!rollback.isPending) setRollbackTarget(null); }}
        onConfirm={(reason) => {
          if (rollbackTarget) {
            rollback.mutate({ configKey: rollbackTarget.configKey, historyId: rollbackTarget.id, reason });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(resetDefaultTarget)}
        requireReason
        disabled={rollback.isPending}
        reasonLabel="Reset Justification"
        title={`Reset ${resetDefaultTarget?.configKey} to default "${resetDefaultTarget?.defaultValue}"`}
        description="Restores the baseline default parameter value and records an entry in configuration change history."
        confirmLabel="Reset to Default"
        onCancel={() => { if (!rollback.isPending) setResetDefaultTarget(null); }}
        onConfirm={(reason) => {
          if (resetDefaultTarget) {
            rollback.mutate({ configKey: resetDefaultTarget.configKey, reason });
          }
        }}
      />

      <ConfirmDialog
        open={confirmDeleteCred}
        danger
        disabled={deleteAiCreds.isPending}
        title="Delete Organization AI Provider Credential?"
        description="Removing the encrypted credential immediately disables AI execution for this workspace until a new key is saved and verified."
        confirmLabel={deleteAiCreds.isPending ? "Removing..." : "Delete Credential"}
        onCancel={() => { if (!deleteAiCreds.isPending) setConfirmDeleteCred(false); }}
        onConfirm={() => deleteAiCreds.mutate()}
      />
    </div>
  );
}
