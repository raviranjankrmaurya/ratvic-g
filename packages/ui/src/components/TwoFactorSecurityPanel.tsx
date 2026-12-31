// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import type { TotpPanelClient } from "./TotpChallengeForm";

export function TwoFactorSecurityPanel({
  client,
  onStatusChanged,
}: {
  client: TotpPanelClient;
  onStatusChanged?: () => Promise<void> | void;
}) {
  const [status, setStatus] = useState<{
    enabled: boolean;
    enabledAt?: string | null;
    pendingSetup: boolean;
    remainingRecoveryCodes: number;
    lockedUntil?: string | null;
    passwordConfigured: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupData, setSetupData] = useState<{
    qrCodeDataUri: string;
    manualKey: string;
    issuer: string;
    accountLabel: string;
    expiresInMinutes: number;
  } | null>(null);
  const [confirmCode, setConfirmCode] = useState("");
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[] | null>(null);
  const [manageMode, setManageMode] = useState<null | "regenerate" | "disable">(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [manageCode, setManageCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const loadStatus = async () => {
    try {
      const res = await client.getTotpStatus();
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load two-factor status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(`${label} copied`);
      setTimeout(() => setCopiedNotice(null), 2500);
    } catch {
      setCopiedNotice("Clipboard access unavailable");
    }
  };

  const downloadRecoveryCodes = (codes: string[]) => {
    const content = [
      "RATVIC Two-Factor Authentication Recovery Codes",
      "Each code can be used ONCE if your authenticator device is unavailable.",
      "Keep these offline in a secure password manager or vault.",
      "",
      ...codes,
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ratvic-2fa-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <section
      id="two-factor-authentication"
      className="min-w-0 space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Two-factor authentication</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Protect your account with an RFC 6238 authenticator app (Google Authenticator, Authy, 1Password, Microsoft Authenticator).
          </p>
        </div>
        {!loading && status && (
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              status.enabled
                ? "border border-[#3DDC97]/40 bg-[#3DDC97]/10 text-[#3DDC97]"
                : "border border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
            }`}
          >
            {status.enabled ? "ENABLED" : "NOT ENABLED"}
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-[#3DDC97]/40 bg-[#3DDC97]/10 px-3.5 py-2.5 text-xs text-[#3DDC97]">
          {successMsg}
        </div>
      )}
      {copiedNotice && <p className="text-xs text-[#3DDC97]">{copiedNotice}</p>}

      {loading ? (
        <p className="text-xs text-[#94A3B8]">Checking two-factor configuration...</p>
      ) : !status?.enabled ? (
        <div className="space-y-4">
          {!setupData ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4">
              <div className="space-y-1 text-xs">
                <p className="font-medium text-[#E8EDF2]">Authenticator app protection</p>
                <p className="text-[#94A3B8]">
                  After verifying setup, logging in requires both your primary credential and a time-based 6-digit code.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccessMsg(null);
                  try {
                    const res = await client.setupTotp();
                    setSetupData(res);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not start two-factor setup.");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[40px] rounded-full bg-[#007A74] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006863] disabled:opacity-50"
              >
                {busy ? "Generating QR..." : "Enable two-factor authentication"}
              </button>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 sm:p-5">
              <div className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center">
                <div className="flex justify-center rounded-xl border border-[#26313B] bg-white p-2.5">
                  <img
                    src={setupData.qrCodeDataUri}
                    alt="Scan QR code with your authenticator app"
                    className="h-40 w-40 object-contain"
                  />
                </div>
                <div className="space-y-2.5 text-xs">
                  <p className="font-semibold text-[#E8EDF2]">1. Scan QR code in your authenticator app</p>
                  <p className="text-[#94A3B8]">
                    Issuer: <span className="font-mono text-[#E8EDF2]">{setupData.issuer}</span> · Account:{" "}
                    <span className="font-mono text-[#E8EDF2]">{setupData.accountLabel}</span>
                  </p>
                  <div>
                    <p className="mb-1 text-[11px] text-[#94A3B8]">Or enter this secret key manually:</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="break-all rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#3DDC97]">
                        {setupData.manualKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(setupData.manualKey, "Secret key")}
                        className="rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-[11px] text-[#E8EDF2] hover:border-[#007A74]"
                      >
                        Copy key
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#26313B] pt-4">
                <label htmlFor="totp-confirm-input" className="block text-xs font-medium text-[#E8EDF2]">
                  2. Enter the 6-digit code from your authenticator app to activate
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <input
                    id="totp-confirm-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmCode}
                    onChange={(e) => setConfirmCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="min-h-[42px] w-44 rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-center font-mono text-base tracking-[0.28em] text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || confirmCode.trim().length !== 6}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const res = await client.confirmTotp(confirmCode.trim());
                        setSetupData(null);
                        setConfirmCode("");
                        setNewRecoveryCodes(res.recoveryCodes);
                        setSuccessMsg("Two-factor authentication is now enabled. Save your recovery codes below.");
                        await loadStatus();
                        await onStatusChanged?.();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not verify authenticator code.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="min-h-[42px] rounded-full bg-[#007A74] px-5 py-2 text-xs font-semibold text-white hover:bg-[#006863] disabled:opacity-50"
                  >
                    {busy ? "Activating..." : "Verify & Activate"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSetupData(null);
                      setConfirmCode("");
                    }}
                    className="min-h-[42px] rounded-full border border-[#26313B] px-4 py-2 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
            <div className="space-y-1">
              <p className="font-medium text-[#E8EDF2]">
                Authenticator app active · {status.remainingRecoveryCodes} recovery code(s) remaining
              </p>
              {status.enabledAt && (
                <p className="text-[11px] text-[#94A3B8]">
                  Enabled on {new Date(status.enabledAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setManageMode("regenerate");
                  setManageCode("");
                  setCurrentPassword("");
                  setError(null);
                }}
                className="min-h-[38px] rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1.5 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
              >
                Regenerate recovery codes
              </button>
              <button
                type="button"
                onClick={() => {
                  setManageMode("disable");
                  setManageCode("");
                  setCurrentPassword("");
                  setError(null);
                }}
                className="min-h-[38px] rounded-full border border-[#EF4444]/50 bg-[#141A20] px-3.5 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                Disable 2FA
              </button>
            </div>
          </div>

          {manageMode && (
            <div className="space-y-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
              <p className="font-semibold text-[#E8EDF2]">
                {manageMode === "disable"
                  ? "Confirm password & authenticator code to disable two-factor authentication"
                  : "Confirm password & authenticator code to issue new single-use recovery codes"}
              </p>
              {status.passwordConfigured && (
                <div>
                  <label htmlFor="totp-manage-pw" className="block text-[11px] text-[#94A3B8]">
                    Current password
                  </label>
                  <input
                    id="totp-manage-pw"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2]"
                  />
                </div>
              )}
              <div>
                <label htmlFor="totp-manage-code" className="block text-[11px] text-[#94A3B8]">
                  Current 6-digit authenticator code{manageMode === "disable" ? " (or recovery code)" : ""}
                </label>
                <input
                  id="totp-manage-code"
                  type="text"
                  value={manageCode}
                  onChange={(e) => setManageCode(e.target.value.toUpperCase())}
                  placeholder="000000"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 font-mono text-sm text-[#E8EDF2]"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy || !manageCode.trim() || (status.passwordConfigured && !currentPassword)}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    setSuccessMsg(null);
                    const raw = manageCode.trim();
                    const isSixDigits = /^[0-9]{6}$/.test(raw);
                    try {
                      if (manageMode === "disable") {
                        await client.disableTotp({
                          currentPassword: currentPassword || undefined,
                          code: isSixDigits ? raw : undefined,
                          recoveryCode: isSixDigits ? undefined : raw,
                        });
                        setManageMode(null);
                        setNewRecoveryCodes(null);
                        setSuccessMsg("Two-factor authentication disabled.");
                      } else {
                        const res = await client.regenerateRecoveryCodes({
                          currentPassword: currentPassword || undefined,
                          code: raw,
                        });
                        setManageMode(null);
                        setNewRecoveryCodes(res.recoveryCodes);
                        setSuccessMsg("Generated 10 new recovery codes. Previous unused codes are invalidated.");
                      }
                      await loadStatus();
                      await onStatusChanged?.();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not complete request.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                    manageMode === "disable" ? "bg-[#EF4444] hover:bg-[#DC2626]" : "bg-[#007A74] hover:bg-[#006863]"
                  }`}
                >
                  {busy ? "Processing..." : manageMode === "disable" ? "Confirm Disable" : "Generate Recovery Codes"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setManageMode(null)}
                  className="min-h-[38px] rounded-full border border-[#26313B] px-4 py-1.5 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {newRecoveryCodes && newRecoveryCodes.length > 0 && (
        <div className="space-y-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-xs">
          <div>
            <p className="font-semibold text-[#E8EDF2]">Save your single-use recovery codes now</p>
            <p className="mt-1 text-[#94A3B8]">
              These codes are shown once. Store them in an offline password manager so you do not lose access if your authenticator device is lost.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {newRecoveryCodes.map((c) => (
              <code
                key={c}
                className="rounded-lg border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-center font-mono text-xs text-[#3DDC97]"
              >
                {c}
              </code>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyText(newRecoveryCodes.join("\n"), "Recovery codes")}
              className="rounded-full border border-[#26313B] bg-[#0B0F14] px-3.5 py-1.5 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Copy all codes
            </button>
            <button
              type="button"
              onClick={() => downloadRecoveryCodes(newRecoveryCodes)}
              className="rounded-full border border-[#26313B] bg-[#0B0F14] px-3.5 py-1.5 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Download .txt
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
