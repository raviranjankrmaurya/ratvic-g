// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";

export function GoogleIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function LinkedInIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <rect width="24" height="24" rx="5" fill="#0A66C2" />
      <path
        fill="#FFFFFF"
        d="M7.63 9.75H5.16v8.28h2.47V9.75zM6.4 6.12a1.43 1.43 0 1 0 0 2.86 1.43 1.43 0 0 0 0-2.86zm12.44 7.05c0-2.46-1.31-3.6-3.06-3.6-1.41 0-2.04.77-2.4 1.32V9.75h-2.46c.03.7 0 8.28 0 8.28h2.46v-4.62c0-.25.02-.5.09-.67.2-.5.66-1.01 1.43-1.01 1.01 0 1.41.76 1.41 1.88v4.42h2.53v-4.86z"
      />
    </svg>
  );
}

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
