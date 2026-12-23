// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";
import { ArrowRight } from "lucide-react";
import { AnimatedText, ImageReveal } from "./MotionPrimitives";

export function Hero({
  headline,
  supportingText,
  primaryAction,
  secondaryAction,
  visualSlot,
}: {
  eyebrow?: string;
  headline: string;
  supportingText: string;
  primaryAction: React.ReactNode;
  secondaryAction?: React.ReactNode;
  visualSlot: React.ReactNode;
}) {
  return (
    <section className="bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <AnimatedText className="lg:col-span-6">
            <h1 className="text-3xl font-semibold text-[#E8EDF2] sm:text-5xl sm:leading-[1.12]">
              {headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8]">
              {supportingText}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {primaryAction}
              {secondaryAction}
            </div>
          </AnimatedText>
          <div className="lg:col-span-6">{visualSlot}</div>
        </div>
      </div>
    </section>
  );
}

export function ServiceCard({
  title,
  summary,
  category,
  deliveryModel,
  imagePath,
  footerSlot,
}: {
  index?: string;
  title: string;
  summary: string;
  category: string;
  deliveryModel: string;
  imagePath?: string;
  footerSlot?: React.ReactNode;
}) {
  return (
    <div className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]">
      <div>
        {imagePath && (
          <ImageReveal
            src={imagePath}
            alt={`${title} engineering capability`}
            className="mb-5 aspect-video rounded"
          />
        )}
        <p className="text-xs font-medium text-[#94A3B8]">{category}</p>
        <h3 className="mt-2 line-clamp-1 text-lg font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
          {title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between pt-4 text-xs font-medium text-[#E8EDF2]">
        <span>{deliveryModel}</span>
        {footerSlot || <ArrowRight className="h-4 w-4 text-[#007A74]" />}
      </div>
    </div>
  );
}

export function SolutionCard({
  domain,
  title,
  summary,
  imagePath,
  ctaLabel,
  imagePriority = false,
}: {
  domain: string;
  title: string;
  summary: string;
  imagePath: string;
  ctaLabel: string;
  imagePriority?: boolean;
}) {
  return (
    <div className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} visual`} className="mb-5 aspect-video rounded" lazy={!imagePriority} priority={imagePriority} />
        <p className="text-xs font-medium text-[#94A3B8]">{domain}</p>
        <h3 className="mt-2 line-clamp-1 text-xl font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between pt-4 text-xs font-semibold text-[#007A74]">
        <span>{ctaLabel}</span>
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </div>
  );
}

export function IndustryCard({
  title,
  summary,
  imagePath,
  footerLabel = "Explore Sector Architecture",
  imagePriority = false,
}: {
  title: string;
  summary: string;
  imagePath: string;
  footerLabel?: string;
  imagePriority?: boolean;
}) {
  return (
    <div className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} operations`} className="mb-5 aspect-video rounded" lazy={!imagePriority} priority={imagePriority} />
        <h3 className="line-clamp-1 text-lg font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between pt-4 text-xs font-semibold text-[#007A74]">
        <span>{footerLabel}</span>
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </div>
  );
}

export function CaseStudyCard({
  classificationLabel,
  title,
  summary,
  stack,
  imagePath,
  imagePriority = false,
}: {
  classificationLabel: string;
  industrySlug: string;
  title: string;
  summary: string;
  stack: string[];
  imagePath: string;
  imagePriority?: boolean;
}) {
  return (
    <div className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} visual`} className="mb-5 aspect-video rounded" lazy={!imagePriority} priority={imagePriority} />
        <p className="text-xs font-medium text-[#94A3B8]">{classificationLabel}</p>
        <h3 className="mt-2 line-clamp-1 text-base font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between pt-4 text-xs text-[#94A3B8]">
        <span>{stack.slice(0, 3).join(", ")}</span>
        <ArrowRight className="h-4 w-4 text-[#007A74] transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </div>
  );
}

export function ArticleCard({
  category,
  readTimeMinutes,
  title,
  excerpt,
  publishedDate,
  imagePath,
  imagePriority = false,
}: {
  category: string;
  readTimeMinutes: number;
  title: string;
  excerpt: string;
  publishedDate: string;
  imagePath: string;
  imagePriority?: boolean;
}) {
  return (
    <div className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} cover`} className="mb-5 aspect-video rounded" lazy={!imagePriority} priority={imagePriority} />
        <div className="flex items-center justify-between text-xs text-[#94A3B8]">
          <span className="font-medium text-[#007A74]">{category}</span>
          <span>{readTimeMinutes} min read</span>
        </div>
        <h3 className="mt-2 line-clamp-1 text-base font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{excerpt}</p>
      </div>
      <div className="mt-6 flex items-center justify-between pt-4 text-xs text-[#94A3B8]">
        <span>{publishedDate}</span>
        <ArrowRight className="h-4 w-4 text-[#007A74]" />
      </div>
    </div>
  );
}

export function TestimonialCard({
  quote,
  author,
  role,
  label = "Architecture Review Note",
}: {
  quote: string;
  author: string;
  role: string;
  label?: string;
}) {
  return (
    <div className="rounded-md bg-[#141A20] p-6">
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">&ldquo;{quote}&rdquo;</p>
      <div className="mt-4 pt-3 text-xs text-[#94A3B8]">
        <span className="font-medium text-[#E8EDF2]">{author}</span> — {role}
      </div>
    </div>
  );
}

export function LogoCloud({
  title = "Supported Infrastructure and Integration Ecosystem",
  subtitle = "Technologies and ERP adapters supported by RATVIC engineering (independent integrations, no implied endorsements).",
  items,
}: {
  title?: string;
  subtitle?: string;
  items: { name: string; category: string }[];
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-[#E8EDF2]">{title}</h3>
      <p className="mt-2 text-sm text-[#94A3B8]">{subtitle}</p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((item) => (
          <div key={item.name} className="rounded-md bg-[#141A20] p-4">
            <p className="text-xs font-semibold text-[#E8EDF2]">{item.name}</p>
            <p className="mt-1 text-xs text-[#94A3B8]">{item.category}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatsSection({
  items,
}: {
  items: { label: string; value: string; note: string }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((cell) => (
        <div key={cell.label} className="rounded-md bg-[#141A20] p-6">
          <p className="text-xs font-medium text-[#94A3B8]">{cell.label}</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-[#E8EDF2]">{cell.value}</p>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{cell.note}</p>
        </div>
      ))}
    </div>
  );
}

export function CTASection({
  headline,
  description,
  primaryAction,
  secondaryAction,
}: {
  eyebrow?: string;
  headline: string;
  description: string;
  primaryAction: React.ReactNode;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <section className="bg-[#141A20] py-16 sm:py-20">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">{headline}</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">{description}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {primaryAction}
          {secondaryAction}
        </div>
      </div>
    </section>
  );
}

export function WorkflowVisualization({ steps }: { steps: { id: string; label: string; detail: string }[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
      {steps.map((step) => (
        <div key={step.id} className="rounded-md bg-[#141A20] p-5">
          <p className="text-sm font-semibold text-[#E8EDF2]">{step.label}</p>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{step.detail}</p>
        </div>
      ))}
    </div>
  );
}

export function DashboardPreview({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md bg-[#141A20] p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#E8EDF2]">{title}</h3>
        {subtitle && <p className="mt-1 text-xs text-[#94A3B8]">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
