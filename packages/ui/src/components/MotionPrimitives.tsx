// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";

export function AnimatedText({
  children,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

const WIREFRAME_TO_PHOTO_MAP: Record<string, string> = {
  "/assets/images/ai-document-intelligence.webp": "/assets/images/hero-operations-facility.webp",
  "/assets/images/service-agents.webp": "/assets/images/service-agents-photo.webp",
  "/assets/images/service-bpa.webp": "/assets/images/service-bpa-photo.webp",
  "/assets/images/service-integration.webp": "/assets/images/service-integration-photo.webp",
  "/assets/images/service-engineering.webp": "/assets/images/service-engineering-photo.webp",
  "/assets/images/service-documents.webp": "/assets/images/service-documents-photo.webp",
  "/assets/images/service-governance.webp": "/assets/images/service-governance-photo.webp",
  "/assets/images/solution-reconciliation.webp": "/assets/images/solution-reconciliation-photo.webp",
  "/assets/images/solution-export.webp": "/assets/images/industry-supply-chain-photo.webp",
  "/assets/images/invoice-reconciliation-dashboard.webp": "/assets/images/solution-reconciliation-photo.webp",
  "/assets/images/industry-manufacturing.webp": "/assets/images/industry-manufacturing-photo.webp",
  "/assets/images/industry-supply-chain.webp": "/assets/images/industry-supply-chain-photo.webp",
  "/assets/images/industry-financial-operations.webp": "/assets/images/industry-financial-operations-photo.webp",
  "/assets/images/industry-logistics.webp": "/assets/images/industry-logistics-photo.webp",
  "/assets/images/industry-professional-services.webp": "/assets/images/industry-professional-services-photo.webp",
  "/assets/images/case-reconciliation.webp": "/assets/images/solution-reconciliation-photo.webp",
  "/assets/images/case-export.webp": "/assets/images/industry-supply-chain-photo.webp",
  "/assets/images/case-procurement.webp": "/assets/images/service-governance-photo.webp",
  "/assets/images/insight-architecture.webp": "/assets/images/service-engineering-photo.webp",
  "/assets/images/insight-security.webp": "/assets/images/service-governance-photo.webp",
  "/assets/images/insight-operations.webp": "/assets/images/industry-manufacturing-photo.webp",
  "/assets/images/about-control-plane.webp": "/assets/images/hero-operations-facility.webp",
};

/**
 * Resolves any legacy wireframe asset path to its editorial photographic WebP equivalent.
 */
export function resolveEditorialImagePath(src: string): string {
  return WIREFRAME_TO_PHOTO_MAP[src] || src;
}

function buildResponsiveSrcSet(src: string): string | undefined {
  if (src.startsWith("/assets/images/") && src.endsWith(".webp") && !src.endsWith("-400.webp")) {
    return `${src.replace(/\.webp$/, "-400.webp")} 400w, ${src} 800w`;
  }
  return undefined;
}

export function ImageReveal({
  src,
  alt,
  className = "",
  lazy = true,
  priority = false,
  width = 800,
  height = 450,
  sizes = "(max-width: 640px) 92vw, 400px",
}: {
  src: string;
  alt: string;
  className?: string;
  lazy?: boolean;
  priority?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
}) {
  const eager = priority || !lazy;
  const resolvedSrc = resolveEditorialImagePath(src);
  const srcSet = buildResponsiveSrcSet(resolvedSrc);

  return (
    <div className="overflow-hidden rounded-md bg-[#141A20]">
      <img
        src={resolvedSrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? "eager" : "lazy"}
        decoding={eager ? "sync" : "async"}
        fetchPriority={priority ? "high" : undefined}
        className={`block h-auto w-full object-cover ${className}`}
      />
    </div>
  );
}

export function StaggerGroup({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}
