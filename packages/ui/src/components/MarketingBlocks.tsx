import React from "react";
import { ArrowRight } from "lucide-react";
import { Icon3DBadge } from "./Cards3D";
import { AnimatedText, ImageReveal } from "./MotionPrimitives";

export function Hero({
  eyebrow,
  headline,
  supportingText,
  primaryAction,
  secondaryAction,
  visualSlot,
}: {
  eyebrow: string;
  headline: string;
  supportingText: string;
  primaryAction: React.ReactNode;
  secondaryAction?: React.ReactNode;
  visualSlot: React.ReactNode;
}) {
  return (
    <section className="hairline-grid border-b border-[#26313B] bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <AnimatedText className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3DDC97]">
              {eyebrow}
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-5xl sm:leading-[1.1]">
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
  index,
  title,
  summary,
  category,
  deliveryModel,
  imagePath,
  footerSlot,
}: {
  index: string;
  title: string;
  summary: string;
  category: string;
  deliveryModel: string;
  imagePath?: string;
  footerSlot?: React.ReactNode;
}) {
  return (
    <div className="ratvic-card-3d group flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]">
      <div>
        {imagePath && (
          <ImageReveal
            src={imagePath}
            alt={`${title} engineering capability`}
            className="mb-5 aspect-video rounded-lg"
          />
        )}
        <div className="flex items-center justify-between gap-2 font-mono text-xs text-[#94A3B8]">
          <div className="flex items-center gap-2.5">
            <Icon3DBadge hint={`${title} ${category}`} size="sm" />
            <span>{index}</span>
          </div>
          <span>{category}</span>
        </div>
        <h3 className="mt-3 line-clamp-1 text-lg font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
          {title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#E8EDF2]">
        <span>{deliveryModel}</span>
        {footerSlot || <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />}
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
}: {
  domain: string;
  title: string;
  summary: string;
  imagePath: string;
  ctaLabel: string;
}) {
  return (
    <div className="ratvic-card-3d group flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} visual`} className="mb-5 aspect-video rounded-lg" />
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-xs text-[#3DDC97]">{domain}</p>
          <Icon3DBadge hint={`${title} ${domain}`} size="sm" />
        </div>
        <h3 className="mt-2 line-clamp-1 text-xl font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
        <span>{ctaLabel}</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </div>
  );
}

export function IndustryCard({
  title,
  summary,
  imagePath,
  footerLabel = "Explore Sector Architecture",
}: {
  title: string;
  summary: string;
  imagePath: string;
  footerLabel?: string;
}) {
  return (
    <div className="ratvic-card-3d group flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} operations`} className="mb-5 aspect-video rounded-lg" />
        <div className="flex items-center justify-between gap-2">
          <h3 className="line-clamp-1 text-lg font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">{title}</h3>
          <Icon3DBadge hint={title} size="sm" />
        </div>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
        <span>{footerLabel}</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </div>
  );
}

export function CaseStudyCard({
  classificationLabel,
  industrySlug,
  title,
  summary,
  stack,
  imagePath,
}: {
  classificationLabel: string;
  industrySlug: string;
  title: string;
  summary: string;
  stack: string[];
  imagePath: string;
}) {
  return (
    <div className="ratvic-card-3d group flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} visual`} className="mb-5 aspect-video rounded-lg" />
        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
          <span className="border border-[#007A74]/60 bg-[#0B0F14] px-2.5 py-0.5 uppercase text-[#3DDC97]">
            {classificationLabel}
          </span>
          <Icon3DBadge hint={`${industrySlug} ${title}`} size="sm" />
        </div>
        <h3 className="mt-3 line-clamp-1 text-base font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{summary}</p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
        <span>{stack.slice(0, 3).join(" · ")}</span>
        <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97] transition-transform duration-200 group-hover:translate-x-1" />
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
}: {
  category: string;
  readTimeMinutes: number;
  title: string;
  excerpt: string;
  publishedDate: string;
  imagePath: string;
}) {
  return (
    <div className="ratvic-card-3d group flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]">
      <div>
        <ImageReveal src={imagePath} alt={`${title} cover`} className="mb-5 aspect-video rounded-lg" />
        <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <Icon3DBadge hint={category} size="sm" />
            <span className="text-[#3DDC97]">{category}</span>
          </div>
          <span>{readTimeMinutes} MIN READ</span>
        </div>
        <h3 className="mt-2 line-clamp-1 text-base font-medium text-[#E8EDF2]">{title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">{excerpt}</p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
        <span>{publishedDate}</span>
        <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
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
    <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">{label}</p>
        <Icon3DBadge hint={role} size="sm" />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">&ldquo;{quote}&rdquo;</p>
      <div className="mt-4 border-t border-[#26313B] pt-3 font-mono text-xs text-[#94A3B8]">
        <span className="text-[#E8EDF2]">{author}</span> — {role}
      </div>
    </div>
  );
}

export function LogoCloud({
  title = "Supported Infrastructure & Integration Ecosystem",
  subtitle = "Technologies and ERP adapters supported by RATVIC engineering (independent integrations, no implied endorsements).",
  items,
}: {
  title?: string;
  subtitle?: string;
  items: { name: string; category: string }[];
}) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">{title}</p>
      <p className="mt-2 text-sm text-[#94A3B8]">{subtitle}</p>
      <div className="mt-6 grid grid-cols-2 gap-px border border-[#26313B] bg-[#26313B] sm:grid-cols-3 lg:grid-cols-6">
        {items.map((item) => (
          <div key={item.name} className="bg-[#0B0F14] p-4">
            <p className="font-mono text-xs font-medium text-[#E8EDF2]">{item.name}</p>
            <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">{item.category}</p>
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
    <div className="grid gap-px border border-[#26313B] bg-[#26313B] sm:grid-cols-2 lg:grid-cols-4">
      {items.map((cell) => (
        <div key={cell.label} className="bg-[#0B0F14] p-6">
          <p className="font-mono text-[11px] text-[#3DDC97]">{cell.label}</p>
          <p className="mt-2 font-mono text-lg font-semibold text-[#E8EDF2]">{cell.value}</p>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{cell.note}</p>
        </div>
      ))}
    </div>
  );
}

export function CTASection({
  eyebrow = "NEXT STEP",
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
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">{eyebrow}</p>
          <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">{headline}</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#94A3B8]">{description}</p>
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
    <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
      {steps.map((step, idx) => (
        <div key={step.id} className="ratvic-card-3d group relative rounded-xl border border-[#26313B] bg-[#141A20] p-4 hover:border-[#007A74]">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#3DDC97]">
            <Icon3DBadge hint={step.label} size="sm" />
            <span>0{idx + 1} {idx < steps.length - 1 ? "→" : ""}</span>
          </div>
          <p className="mt-2.5 text-xs font-semibold text-[#E8EDF2] group-hover:text-[#3DDC97]">{step.label}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">{step.detail}</p>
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
    <div className="border border-[#26313B] bg-[#141A20]">
      <div className="flex items-center justify-between border-b border-[#26313B] px-4 py-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3DDC97]">{title}</p>
          {subtitle && <p className="mt-0.5 text-xs text-[#94A3B8]">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#3DDC97]">
          <span className="inline-block h-2 w-2 bg-[#3DDC97]" />
          <span>RUST_VERIFIED</span>
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}
