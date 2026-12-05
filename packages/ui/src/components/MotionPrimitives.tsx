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
  const srcSet = buildResponsiveSrcSet(src);

  return (
    <div className="overflow-hidden border border-[#26313B] bg-[#141A20]">
      <img
        src={src}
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
