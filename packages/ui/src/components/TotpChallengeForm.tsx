// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState, type FormEvent } from "react";

export function TotpChallengeForm({
  onVerify,
  onCancel,
  busy = false,
  error = null,
}: {
  onVerify: (payload: { code?: string; recoveryCode?: string }) => Promise<void> | void;
  onCancel: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (useRecovery) {
      await onVerify({ recoveryCode: recoveryCode.trim() });
    } else {
      await onVerify({ code: code.trim() });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="rounded-2xl border border-[#007A74]/30 bg-[#007A74]/10 px-4 py-3 text-xs text-[#E8EDF2]">
        <p className="font-semibold text-[#007A74]">Two-factor authentication required</p>
        <p className="mt-1 text-[#94A3B8]">
          {useRecovery
            ? "Enter one of your unused single-use recovery codes (format XXXX-XXXX-XXXX-XXXX)."
            : "Open your authenticator app (Google Authenticator, Authy, 1Password, or Microsoft Authenticator) and enter the 6-digit code."}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
        >
          {error}
        </div>
      )}

      {!useRecovery ? (
        <div>
          <label htmlFor="totp-login-code" className="block text-xs font-medium text-[#E8EDF2]">
            6-digit authenticator code
          </label>
          <input
            id="totp-login-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
            placeholder="000000"
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2 text-center font-mono text-lg tracking-[0.3em] text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
          />
        </div>
      ) : (
        <div>
          <label htmlFor="totp-recovery-code" className="block text-xs font-medium text-[#E8EDF2]">
            Single-use recovery code
          </label>
          <input
            id="totp-recovery-code"
            type="text"
            autoComplete="off"
            maxLength={24}
            autoFocus
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2 text-center font-mono text-sm tracking-[0.18em] text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={busy || (!useRecovery ? code.trim().length !== 6 : recoveryCode.trim().length < 8)}
        className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#006863] disabled:opacity-50"
      >
        {busy ? "Verifying..." : "Verify & Log in"}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            setUseRecovery((v) => !v);
            setCode("");
            setRecoveryCode("");
          }}
          className="font-medium text-[#007A74] hover:underline"
        >
          {useRecovery ? "Use 6-digit authenticator code" : "Use a recovery code instead"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          Back to Log in
        </button>
      </div>
    </form>
  );
}

export type TotpPanelClient = {
  getTotpStatus: () => Promise<{
    enabled: boolean;
    enabledAt?: string | null;
    pendingSetup: boolean;
    remainingRecoveryCodes: number;
    lockedUntil?: string | null;
    passwordConfigured: boolean;
  }>;
  setupTotp: () => Promise<{
    qrCodeDataUri: string;
    manualKey: string;
    issuer: string;
    accountLabel: string;
    expiresInMinutes: number;
  }>;
  confirmTotp: (code: string) => Promise<{ enabled: boolean; recoveryCodes: string[] }>;
  regenerateRecoveryCodes: (body: {
    currentPassword?: string;
    code?: string;
    recoveryCode?: string;
  }) => Promise<{ recoveryCodes: string[] }>;
  disableTotp: (body: {
    currentPassword?: string;
    code?: string;
    recoveryCode?: string;
  }) => Promise<unknown>;
};
