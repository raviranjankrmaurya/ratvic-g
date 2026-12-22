// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError, DASHBOARD_URL } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const ERP_OPTIONS = ["SAP S/4HANA", "Oracle NetSuite", "Zoho Books", "TallyPrime", "Custom SQL"];
const COMPLIANCE_OPTIONS = ["ISO 27001", "SOC 2", "GST e-Invoicing", "DPDP / GDPR"];

export default function OnboardingPage() {
  useSeo({
    title: "Workspace Onboarding",
    description: "Configure your organization profile, ERP systems, and deployment preferences before entering app.ratvic.in.",
    path: "/onboarding",
    noindex: true,
  });

  const { user, isLoading: authLoading, refreshUser } = useAuth();
  const { pushToast } = useToast();

  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [teamSize, setTeamSize] = useState("51-200");
  const [primaryUseCase, setPrimaryUseCase] = useState("Invoice & PO Reconciliation");
  const [erpSystems, setErpSystems] = useState<string[]>(["SAP S/4HANA"]);
  const [deploymentPreference, setDeploymentPreference] = useState("Dedicated VPC");
  const [complianceRequirements, setComplianceRequirements] = useState<string[]>(["ISO 27001"]);
  const [saving, setSaving] = useState(false);

  const { data: existing } = useQuery({
    queryKey: ["onboarding"],
    queryFn: api.getOnboarding,
    enabled: Boolean(user),
    retry: false,
  });

  useEffect(() => {
    if (!existing) return;
    if (existing.companyName) setCompanyName(existing.companyName);
    if (existing.industry) setIndustry(existing.industry);
    if (existing.teamSize) setTeamSize(existing.teamSize);
    if (existing.primaryUseCase) setPrimaryUseCase(existing.primaryUseCase);
    if (existing.erpSystems?.length) setErpSystems(existing.erpSystems);
    if (existing.deploymentPreference) setDeploymentPreference(existing.deploymentPreference);
    if (existing.complianceRequirements?.length) {
      setComplianceRequirements(existing.complianceRequirements);
    }
  }, [existing]);

  const toggleItem = (list: string[], setList: (next: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSave = async (skip: boolean) => {
    setSaving(true);
    try {
      const res = await api.saveOnboarding({
        companyName: companyName || user?.organizationName || "RATVIC Workspace",
        industry,
        teamSize,
        primaryUseCase,
        erpSystems,
        deploymentPreference,
        complianceRequirements,
        skip,
      });
      await refreshUser();
      pushToast({
        variant: "success",
        title: skip ? "Onboarding skipped" : "Workspace configured",
        description: "Redirecting to app.ratvic.in",
      });
      window.location.href = res.redirectUrl || DASHBOARD_URL;
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not save onboarding profile.";
      pushToast({ variant: "error", title: "Save failed", description: msg });
    } finally {
      setSaving(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <AuthSplitLayout
        eyebrow="WORKSPACE ONBOARDING"
        title="Sign in required"
        subtitle="Authenticate first to save your organization onboarding configuration."
      >
        <div className="space-y-4">
          <p className="text-sm text-[#94A3B8]">
            Your onboarding preferences persist to PostgreSQL under your verified account.
          </p>
          <Link
            to="/login"
            className="flex min-h-[44px] items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#006863]"
          >
            Sign In to Continue
          </Link>
        </div>
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout
      eyebrow="WORKSPACE SETUP"
      title="Configure your operational profile"
      subtitle="Save your ERP stack and governance posture to PostgreSQL, or skip directly to app.ratvic.in."
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="ob-company" className="block text-xs font-medium text-[#E8EDF2]">
            Organization Name
          </label>
          <input
            id="ob-company"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={user?.organizationName || "Acme Precision Systems"}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ob-ind" className="block text-xs font-medium text-[#E8EDF2]">
              Industry
            </label>
            <select
              id="ob-ind"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            >
              <option value="Manufacturing">Manufacturing</option>
              <option value="Export & Supply Chain">Export &amp; Supply Chain</option>
              <option value="Financial Services">Financial Services</option>
              <option value="Technology">Technology</option>
            </select>
          </div>
          <div>
            <label htmlFor="ob-size" className="block text-xs font-medium text-[#E8EDF2]">
              Team Size
            </label>
            <select
              id="ob-size"
              value={teamSize}
              onChange={(e) => setTeamSize(e.target.value)}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            >
              <option value="1-50">1-50</option>
              <option value="51-200">51-200</option>
              <option value="201-500">201-500</option>
              <option value="500+">500+</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ob-use" className="block text-xs font-medium text-[#E8EDF2]">
            Primary Use Case
          </label>
          <select
            id="ob-use"
            value={primaryUseCase}
            onChange={(e) => setPrimaryUseCase(e.target.value)}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          >
            <option value="Invoice & PO Reconciliation">Invoice &amp; PO Reconciliation</option>
            <option value="Export Document Verification">Export Document Verification</option>
            <option value="AI Agent Governance">AI Agent Governance</option>
            <option value="Custom ERP Integration">Custom ERP Integration</option>
          </select>
        </div>

        <div>
          <p className="text-xs font-medium text-[#E8EDF2]">ERP &amp; Accounting Systems</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ERP_OPTIONS.map((erp) => {
              const active = erpSystems.includes(erp);
              return (
                <button
                  key={erp}
                  type="button"
                  onClick={() => toggleItem(erpSystems, setErpSystems, erp)}
                  className={`border px-2.5 py-1 font-mono text-xs ${
                    active
                      ? "border-[#007A74] bg-[#007A74]/25 text-[#E8EDF2]"
                      : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
                  }`}
                >
                  {erp}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="ob-deploy" className="block text-xs font-medium text-[#E8EDF2]">
            Deployment Preference
          </label>
          <select
            id="ob-deploy"
            value={deploymentPreference}
            onChange={(e) => setDeploymentPreference(e.target.value)}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          >
            <option value="Managed Cloud (India Region)">Managed Cloud (India Region)</option>
            <option value="Dedicated VPC">Dedicated VPC</option>
            <option value="On-Premises Container Cluster">On-Premises Container Cluster</option>
          </select>
        </div>

        <div>
          <p className="text-xs font-medium text-[#E8EDF2]">Compliance Scope</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {COMPLIANCE_OPTIONS.map((item) => {
              const active = complianceRequirements.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleItem(complianceRequirements, setComplianceRequirements, item)}
                  className={`border px-2.5 py-1 font-mono text-xs ${
                    active
                      ? "border-[#007A74] bg-[#007A74]/25 text-[#E8EDF2]"
                      : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save & Open app.ratvic.in"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="w-full border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            Skip setup for now &rarr; app.ratvic.in
          </button>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
