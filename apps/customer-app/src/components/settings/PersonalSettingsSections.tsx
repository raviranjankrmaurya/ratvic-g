// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PRESET_AVATARS,
  PresetAvatarSvg,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextInput,
  UserAvatarDisplay,
  useSystemThemeSync,
  type ThemePreference,
} from "../../../../../packages/ui/src";
import type { AuthSessionItem, UserProfile } from "../../../../../packages/types/src";
import { apiClient, ApiError } from "../../lib/api";

export type PersonalSectionId = "profile" | "avatar" | "security" | "connected-accounts" | "sessions";

export function PersonalSettingsSections({
  section,
  account,
  sessions,
  sessionSummary,
  onToast,
}: {
  section: PersonalSectionId;
  account: UserProfile | undefined;
  sessions: AuthSessionItem[];
  sessionSummary?: {
    activeSessionCount: number;
    distinctIpCount: number;
    distinctDeviceCount: number;
    advisory: string;
  };
  onToast: (t: { variant: "success" | "error"; title: string }) => void;
}) {
  const qc = useQueryClient();
  const { preference, effectiveTheme, setPreference } = useSystemThemeSync();

  const [fullName, setFullName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [preferredLanguage, setPreferredLanguage] = useState("en");

  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string>("");
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const { data: connectedAccounts = [], refetch: refetchConnected } = useQuery({
    queryKey: ["auth", "oauth-accounts"],
    queryFn: apiClient.getConnectedAccounts,
    enabled: section === "connected-accounts",
  });

  useEffect(() => {
    if (account) {
      setFullName(account.fullName || "");
      setDisplayName(account.displayName || "");
      setJobTitle(account.jobTitle || "");
      setPhoneNumber(account.phoneNumber || "");
      setTimezone(account.timezone || "Asia/Kolkata");
      setPreferredLanguage(account.preferredLanguage || "en");
      setAvatarUrl(account.avatarUrl || "");
      setSelectedPreset(account.avatarUrl?.startsWith("preset:") ? account.avatarUrl : "");
    }
  }, [account]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  const handleSaveProfile = async (overrideAvatarUrl?: string) => {
    if (!fullName.trim()) {
      onToast({ variant: "error", title: "Full name is required." });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await apiClient.updateMe({
        fullName: fullName.trim(),
        displayName: displayName.trim(),
        jobTitle: jobTitle.trim(),
        phoneNumber: phoneNumber.trim(),
        timezone,
        preferredLanguage,
        avatarUrl: overrideAvatarUrl !== undefined ? overrideAvatarUrl : avatarUrl,
      });
      setAvatarUrl(updated.avatarUrl || "");
      await qc.invalidateQueries({ queryKey: ["auth", "me"] });
      onToast({ variant: "success", title: "Personal profile saved." });
    } catch (err) {
      onToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Could not save personal profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  if (section === "profile") {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] pb-4">
            <div className="flex items-center gap-3.5">
              <UserAvatarDisplay
                fullName={fullName || account?.fullName || "User"}
                avatarUrl={avatarUrl}
                sizeClass="h-12 w-12 text-sm"
              />
              <div>
                <h2 className="text-base font-semibold text-[#E8EDF2]">Personal Profile</h2>
                <p className="text-xs text-[#94A3B8]">
                  Manage your identity details, contact information, and regional preferences.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 font-mono text-[11px] text-[#3DDC97]">
              {account?.emailVerified ? "EMAIL VERIFIED" : "UNVERIFIED"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              id="profile-email-readonly"
              label="Verified Login Email (Read-only)"
              value={account?.email || ""}
              disabled
            />
            <TextInput
              id="profile-full-name"
              label="Full Name *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <TextInput
              id="profile-display-name"
              label="Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How teammates see you in approvals"
            />
            <TextInput
              id="profile-job-title"
              label="Job Title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Financial Controller"
            />
            <TextInput
              id="profile-phone"
              label="Phone Number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g. +91 98100 00000"
            />
            <SelectField
              id="profile-timezone"
              label="Personal Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
            </SelectField>
            <SelectField
              id="profile-language"
              label="Language Preference"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
            >
              <option value="en">English (Global)</option>
              <option value="en-IN">English (India)</option>
              <option value="hi">Hindi</option>
              <option value="de">Deutsch</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="ja">日本語</option>
            </SelectField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#94A3B8]">
              Changing your verified login email requires an email OTP challenge.
            </p>
            <PrimaryButton
              type="button"
              className="py-2 text-xs"
              disabled={!fullName.trim() || savingProfile}
              onClick={() => void handleSaveProfile()}
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </PrimaryButton>
          </div>
        </section>

        <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#E8EDF2]">Appearance</h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Switch Light or Dark workspace surfaces (active: {effectiveTheme}).
              </p>
            </div>
            <span className="font-mono text-[11px] uppercase text-[#3DDC97]">{preference}</span>
          </div>
          <div role="radiogroup" aria-label="Theme Preference" className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                { id: "light", label: "Light", desc: "Always light surfaces" },
                { id: "dark", label: "Dark", desc: "Always dark obsidian" },
              ] as { id: ThemePreference; label: string; desc: string }[]
            ).map((opt) => {
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPreference(opt.id)}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? "border-[#007A74] bg-[#007A74]/15"
                      : "border-[#26313B] bg-[#0B0F14] hover:border-[#007A74]"
                  }`}
                >
                  <p className="text-xs font-medium text-[#E8EDF2]">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (section === "avatar") {
    const categories = ["Professional Male", "Professional Female", "Neutral", "Geometric", "Initials"] as const;
    const previewValue = avatarPreviewUrl || selectedPreset || avatarUrl;

    return (
      <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-6">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Avatar &amp; Profile Photo</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Choose from 18 built-in avatars or upload a PNG, JPEG, or WEBP image (max 2 MB).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4">
          {avatarPreviewUrl ? (
            <img
              src={avatarPreviewUrl}
              alt="Avatar upload preview"
              className="h-16 w-16 shrink-0 rounded-full border border-[#26313B] object-cover"
            />
          ) : (
            <UserAvatarDisplay
              fullName={fullName || account?.fullName || "User"}
              avatarUrl={previewValue}
              sizeClass="h-16 w-16 text-base"
            />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-medium text-[#E8EDF2]">
              {selectedPreset && selectedPreset !== account?.avatarUrl
                ? "Preset selected — click Save Selected Avatar to apply"
                : avatarUrl
                ? "Current profile avatar"
                : "Using default initials avatar"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload custom profile photo"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
                    onToast({ variant: "error", title: "Only PNG, JPEG, and WEBP images are allowed." });
                    return;
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    onToast({ variant: "error", title: "Profile photo must be 2 MB or smaller." });
                    return;
                  }
                  const objUrl = URL.createObjectURL(file);
                  setAvatarPreviewUrl(objUrl);
                  setSelectedPreset("");
                  setUploadingAvatar(true);
                  try {
                    const updated = await apiClient.uploadAvatar(file);
                    setAvatarUrl(updated.avatarUrl || "");
                    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                    onToast({ variant: "success", title: "Profile photo uploaded." });
                  } catch (err) {
                    onToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Could not upload profile photo.",
                    });
                  } finally {
                    setUploadingAvatar(false);
                    setAvatarPreviewUrl(null);
                  }
                }}
              />
              <SecondaryButton
                type="button"
                className="py-1.5 px-3 text-xs"
                disabled={uploadingAvatar || removingAvatar}
                onClick={() => avatarInputRef.current?.click()}
              >
                {uploadingAvatar ? "Uploading..." : avatarUrl ? "Replace Photo" : "Upload Custom Photo"}
              </SecondaryButton>

              {selectedPreset && selectedPreset !== account?.avatarUrl && (
                <PrimaryButton
                  type="button"
                  className="py-1.5 px-3 text-xs"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile(selectedPreset)}
                >
                  {savingProfile ? "Saving..." : "Save Selected Avatar"}
                </PrimaryButton>
              )}

              {avatarUrl && (
                <SecondaryButton
                  type="button"
                  className="py-1.5 px-3 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
                  disabled={uploadingAvatar || removingAvatar}
                  onClick={async () => {
                    setRemovingAvatar(true);
                    try {
                      await apiClient.deleteAvatar();
                      setAvatarUrl("");
                      setSelectedPreset("");
                      await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                      onToast({ variant: "success", title: "Profile photo removed." });
                    } catch (err) {
                      onToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Could not remove profile photo.",
                      });
                    } finally {
                      setRemovingAvatar(false);
                    }
                  }}
                >
                  {removingAvatar ? "Removing..." : "Remove Photo"}
                </SecondaryButton>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          {categories.map((cat) => {
            const items = PRESET_AVATARS.filter((p) => p.category === cat);
            return (
              <div key={cat} className="space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">{cat}</p>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {items.map((preset) => {
                    const isSelected = (selectedPreset || avatarUrl) === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => setSelectedPreset(preset.key)}
                        aria-pressed={isSelected}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors ${
                          isSelected
                            ? "border-[#007A74] bg-[#007A74]/15"
                            : "border-[#26313B] bg-[#0B0F14] hover:border-[#007A74]"
                        }`}
                      >
                        <PresetAvatarSvg spec={preset} fullName={fullName || account?.fullName} className="h-11 w-11" />
                        <span className="line-clamp-1 text-[10px] text-[#94A3B8]">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (section === "security") {
    const hasPassword = Boolean(account?.hasPassword);
    return (
      <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-5 max-w-2xl">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Login &amp; Security</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {hasPassword
              ? "Update your account password. Requires at least 10 characters."
              : "Set a password to enable email/password sign-in alongside your connected OAuth provider."}
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (newPassword.length < 10) {
              onToast({ variant: "error", title: "Password must be at least 10 characters." });
              return;
            }
            if (newPassword !== confirmPassword) {
              onToast({ variant: "error", title: "New passwords do not match." });
              return;
            }
            setChangingPassword(true);
            try {
              await apiClient.changePassword({
                currentPassword: hasPassword ? currentPassword : undefined,
                newPassword,
              });
              setCurrentPassword("");
              setNewPassword("");
              setConfirmPassword("");
              await qc.invalidateQueries({ queryKey: ["auth", "me"] });
              onToast({ variant: "success", title: "Password updated." });
            } catch (err) {
              onToast({
                variant: "error",
                title: err instanceof ApiError ? err.message : "Password change failed.",
              });
            } finally {
              setChangingPassword(false);
            }
          }}
        >
          {hasPassword && (
            <TextInput
              id="sec-current-pw"
              label="Current Password *"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          )}
          <TextInput
            id="sec-new-pw"
            label="New Password *"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 10 characters"
          />
          <TextInput
            id="sec-confirm-pw"
            label="Confirm New Password *"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <PrimaryButton type="submit" disabled={changingPassword} className="py-2 text-xs">
            {changingPassword ? "Updating..." : hasPassword ? "Change Password" : "Set Password"}
          </PrimaryButton>
        </form>
      </section>
    );
  }

  if (section === "connected-accounts") {
    const accountsList = connectedAccounts.length > 0 ? connectedAccounts : account?.connectedAccounts || [];
    const googleLink = accountsList.find((a) => a.provider.toLowerCase() === "google");
    const linkedinLink = accountsList.find((a) => a.provider.toLowerCase() === "linkedin");

    return (
      <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-5 max-w-2xl">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Connected OAuth Accounts</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Manage verified Google and LinkedIn logins bound to your RATVIC identity.
          </p>
        </div>

        {(
          [
            { id: "google" as const, label: "Google", link: googleLink },
            { id: "linkedin" as const, label: "LinkedIn", link: linkedinLink },
          ]
        ).map(({ id, label, link }) => (
          <div
            key={id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-[#E8EDF2]">{label}</p>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    link ? "bg-[#3DDC97]/15 text-[#3DDC97]" : "bg-[#26313B] text-[#94A3B8]"
                  }`}
                >
                  {link ? "CONNECTED" : "NOT CONNECTED"}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {link
                  ? `${link.email || "Verified identity"} · Linked ${new Date(link.linkedAt).toLocaleDateString()}`
                  : `Link a verified ${label} account to switch sign-in providers cleanly without creating duplicate workspaces.`}
              </p>
            </div>

            {link ? (
              <SecondaryButton
                type="button"
                className="py-1.5 px-3 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
                onClick={async () => {
                  try {
                    await apiClient.disconnectOAuthAccount(id);
                    await refetchConnected();
                    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                    onToast({ variant: "success", title: `${label} disconnected.` });
                  } catch (err) {
                    onToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : `Could not disconnect ${label}.`,
                    });
                  }
                }}
              >
                Disconnect
              </SecondaryButton>
            ) : (
              <a
                href={apiClient.getOAuthLinkUrl(id)}
                className="inline-flex min-h-[36px] items-center rounded-full border border-[#007A74] bg-[#007A74]/15 px-4 py-1.5 text-xs font-medium text-[#3DDC97] hover:bg-[#007A74]/25"
              >
                Connect {label}
              </a>
            )}
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#E8EDF2]">Active Sessions ({sessions.length})</h2>
          <p className="text-xs text-[#94A3B8]">
            {sessionSummary
              ? `${sessionSummary.distinctIpCount} distinct IPs · ${sessionSummary.distinctDeviceCount} devices · ${sessionSummary.advisory}`
              : "Review signed-in browsers and revoke inactive refresh token families."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            disabled={sessions.length <= 1}
            onClick={async () => {
              const res = await apiClient.revokeOtherSessions();
              await qc.invalidateQueries({ queryKey: ["auth"] });
              onToast({ variant: "success", title: `Revoked ${res.revokedCount} other session(s).` });
            }}
          >
            Revoke Other Sessions
          </SecondaryButton>
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            onClick={async () => {
              await apiClient.revokeAllSessions();
              await qc.invalidateQueries({ queryKey: ["auth"] });
              onToast({ variant: "success", title: "All active sessions revoked." });
            }}
          >
            Revoke All Sessions
          </SecondaryButton>
        </div>
      </div>
      <div className="divide-y divide-[#26313B] overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
        {sessions.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium text-[#E8EDF2]">{s.userAgent || "Browser Session"}</p>
                {s.current && (
                  <span className="rounded-full border border-[#3DDC97]/40 bg-[#3DDC97]/10 px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                    CURRENT
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                IP: {s.ipAddress || "Unknown"} · Expires: {new Date(s.expiresAt).toLocaleDateString()}
              </p>
            </div>
            {!s.current && (
              <button
                type="button"
                onClick={async () => {
                  await apiClient.revokeSession(s.id);
                  await qc.invalidateQueries({ queryKey: ["auth"] });
                  onToast({ variant: "success", title: "Session revoked." });
                }}
                className="rounded border border-[#EF4444]/60 px-2.5 py-1 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                Revoke
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
