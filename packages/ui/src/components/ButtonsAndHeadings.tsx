// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: "solid" | "outline";
}

export function PrimaryButton({ children, className = "", ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#007A74] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#006863] hover:shadow active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, className = "", ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-5 py-2 text-sm font-medium text-[#E8EDF2] transition-all duration-150 hover:bg-[#1B232B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function SectionHeading({
  title,
  description,
  rightSlot,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pb-2 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="mt-2.5 text-base leading-relaxed text-[#94A3B8]">{description}</p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function Breadcrumb({
  items,
  renderLink,
}: {
  items: { label: string; href?: string }[];
  renderLink?: (href: string, label: string) => React.ReactNode;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          {idx > 0 && <span aria-hidden="true" className="text-[#94A3B8]">/</span>}
          {item.href ? (
            renderLink ? (
              renderLink(item.href, item.label)
            ) : (
              <a href={item.href} className="hover:text-[#E8EDF2]">
                {item.label}
              </a>
            )
          ) : (
            <span className="font-medium text-[#E8EDF2]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}
