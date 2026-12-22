// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Toast } from "../../../../packages/ui/src";
import { useToast } from "../../context/ToastContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          variant={toast.variant}
          title={toast.title}
          description={toast.description}
          onDismiss={() => dismissToast(toast.id)}
        />
      ))}
    </div>
  );
}
