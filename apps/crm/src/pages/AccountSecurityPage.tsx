// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useQueryClient } from "@tanstack/react-query";
import { TwoFactorSecurityPanel } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import { CrmPageHeader } from "../components/CrmPrimitives";

export default function AccountSecurityPage() {
  const qc = useQueryClient();

  return (
    <div className="space-y-6">
      <CrmPageHeader
        eyebrow="Account Security"
        title="Two-Factor Authentication"
        description="Manage your RFC 6238 authenticator app and single-use recovery codes across RATVIC portals."
      />
      <TwoFactorSecurityPanel
        client={apiClient}
        onStatusChanged={() => qc.invalidateQueries({ queryKey: ["auth", "me"] })}
      />
    </div>
  );
}
