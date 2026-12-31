// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useQueryClient } from "@tanstack/react-query";
import { TwoFactorSecurityPanel } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import { AdminPageHeader } from "../components/AdminPrimitives";

export function AccountSecurityPage() {
  const qc = useQueryClient();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Control Plane Security"
        title="Administrator Two-Factor Authentication"
        description="Protect privileged Console access with an RFC 6238 authenticator app and single-use recovery codes."
      />
      <TwoFactorSecurityPanel
        client={apiClient}
        onStatusChanged={() => qc.invalidateQueries({ queryKey: ["admin-me"] })}
      />
    </div>
  );
}
