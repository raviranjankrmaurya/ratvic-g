// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";
import { EmptyState, ErrorState } from "../../../../packages/ui/src";

export function StatusMessage({
  type = "empty",
  title,
  description,
  action,
}: {
  type?: "error" | "empty";
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  if (type === "error") {
    return (
      <div>
        <ErrorState title={title} description={description} />
        {action && <div className="mt-4 text-center">{action}</div>}
      </div>
    );
  }
  return <EmptyState title={title} description={description} action={action} />;
}
