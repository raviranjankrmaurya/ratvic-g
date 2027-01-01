// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { SUPPORTED_LOCALES, usePublicLocale } from "../../lib/i18n";

/**
 * Antigravity-inspired language selector dropdown showing active locale code pill
 * and native locale names with checkmark selection.
 */
export function LanguageSelector({ align = "right" }: { align?: "left" | "right" }) {
  const { locale, localeOption, setLocale } = usePublicLocale();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Language: ${localeOption.label} (${localeOption.shortLabel})`}
        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-full border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] xl:gap-1.5 xl:px-3"
      >
        <Languages className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" strokeWidth={1.75} />
        <span className="font-mono text-[11px] font-medium">{localeOption.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#94A3B8] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Select Language"
          className={`absolute top-12 z-50 w-72 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-1.5 shadow-xl ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="max-h-72 overflow-y-auto space-y-0.5">
            {SUPPORTED_LOCALES.map((opt) => {
              const selected = opt.code === locale;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    setLocale(opt.code);
                    setOpen(false);
                    buttonRef.current?.focus();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                    selected
                      ? "bg-[#007A74]/15 text-[#007A74] font-semibold"
                      : "text-[#E8EDF2] hover:bg-[#1B232B]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    {selected && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                    <span className="rounded bg-[#0B0F14] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#94A3B8]">
                      {opt.shortLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
