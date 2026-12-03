import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { useToast, type ToastVariant } from "../../context/ToastContext";

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: "border-[#22C55E]/50 bg-[#141A20] text-[#E8EDF2]",
  warning: "border-[#F59E0B]/50 bg-[#141A20] text-[#E8EDF2]",
  error: "border-[#EF4444]/50 bg-[#141A20] text-[#E8EDF2]",
  info: "border-[#26313B] bg-[#141A20] text-[#E8EDF2]",
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === "success") return <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" />;
  if (variant === "warning") return <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />;
  if (variant === "error") return <AlertCircle className="h-4 w-4 text-[#EF4444] shrink-0" />;
  return <Info className="h-4 w-4 text-[#3DDC97] shrink-0" />;
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`flex items-start gap-3 border p-4 shadow-lg ${VARIANT_STYLES[toast.variant]}`}
        >
          <ToastIcon variant={toast.variant} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#E8EDF2]">{toast.title}</p>
            {toast.description && (
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
