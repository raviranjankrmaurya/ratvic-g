// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export interface SectorShowcaseItem {
  slug: string;
  title: string;
  eyebrow: string;
  headline: string;
  summary: string;
  image: string;
  image400: string;
  alt: string;
}

const SECTORS: SectorShowcaseItem[] = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    eyebrow: "MANUFACTURING OPERATIONS",
    headline: "Three-way matching across vendor invoices, plant purchase orders, and receiving logs.",
    summary: "Three-way procurement matching against purchase orders, goods receipts, and supplier invoices.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "Industrial manufacturing facility representing procurement and invoice automation",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    eyebrow: "TRADE & SUPPLY CHAIN",
    headline: "Structured extraction and cross-verification for commercial invoices and packing records.",
    summary: "Document normalization and cross-verification architectures for commercial invoices and packing records.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Maritime container terminal representing export and supply chain document verification",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    eyebrow: "FINANCE & PAYABLES",
    headline: "Fixed-point decimal invoice checks, tax variance flags, and role-scoped approval gates.",
    summary: "Fixed-point decimal invoice checks, tax variance flags, and role-scoped approval workflows.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Financial operations office building representing accounts payable verification",
  },
  {
    slug: "logistics",
    title: "Logistics",
    eyebrow: "FREIGHT & LOGISTICS",
    headline: "Structured verification comparing carrier freight bills against contracted lane rates.",
    summary: "Structured extraction and variance review for carrier bills and contracted rate schedules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Freight logistics facility representing billing and rate audit workflows",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    eyebrow: "ADVISORY & SERVICES",
    headline: "Vendor billing verification, milestone review queues, and tenant-isolated audit trails.",
    summary: "Vendor billing verification, milestone review queues, and tenant-isolated audit trails.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Professional services office representing milestone and vendor invoice approval",
  },
];

/**
 * BILL-inspired peeking horizontal sector architecture carousel plus direct
 * accessible industry headings for fast scanning across viewports.
 */
export function SectorShowcaseCarousel({
  title,
  allIndustriesLabel,
}: {
  title: string;
  allIndustriesLabel: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const selectSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + SECTORS.length) % SECTORS.length;
    setActiveSlide(wrapped);
    const el = trackRef.current;
    if (!el) return;
    const target = el.children.item(wrapped) as HTMLElement | null;
    if (target && typeof el.scrollTo === "function") {
      el.scrollTo({
        left: Math.max(0, target.offsetLeft - 16),
        behavior: "smooth",
      });
    }
  };

  return (
    <section className="bg-[#0B0F14] py-16 sm:py-20" aria-labelledby="industries-section-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#007A74]">Target Sector Blueprints</p>
            <h2
              id="industries-section-heading"
              className="mt-1.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl"
            >
              {title}
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-[#94A3B8]">
              Applied document extraction, invoice matching, and workflow governance across five target operating sectors.
            </p>
          </div>
          <Link
            to="/industries"
            className="text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {allIndustriesLabel} &rarr;
          </Link>
        </div>

        {/* Peeking Wide Showcase Carousel (BILL Customers Succeed rhythm) */}
        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Target industry architectures"
          className="ratvic-no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {SECTORS.map((sector, idx) => (
            <div
              key={sector.slug}
              className={`ratvic-media-surface relative flex min-h-[340px] w-[88%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border p-6 sm:min-h-[380px] sm:w-[76%] sm:p-10 lg:w-[66%] ${
                idx === activeSlide ? "border-[#007A74]" : "border-[#26313B]"
              }`}
            >
              <img
                src={sector.image}
                srcSet={`${sector.image400} 400w, ${sector.image} 800w`}
                sizes="(max-width: 767px) 88vw, 66vw"
                alt={sector.alt}
                width={800}
                height={450}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14]/92 via-[#0B0F14]/76 to-[#0B0F14]/35"
              />

              <div className="relative z-10 max-w-xl">
                <p className="font-mono text-[11px] font-semibold tracking-wide text-[#8AB4F8]">
                  {sector.eyebrow}
                </p>
                <p className="mt-3 font-heading text-xl font-semibold leading-snug text-white sm:text-2xl">
                  “{sector.headline}”
                </p>
                <p className="mt-3 text-xs font-medium text-[#CBD5E1]">{sector.title}</p>
              </div>

              <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={`/industries/${sector.slug}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#111820] transition-colors hover:bg-[#EAF1FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <span>Explore {sector.title}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <a
                  href="#reconciliation-sandbox"
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-white/30 bg-[#0B0F14]/65 px-4 py-2 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-[#0B0F14]/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Inspect Live Sandbox
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Centered Circular Carousel Controls */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => selectSlide(activeSlide - 1)}
            aria-label="Previous industry architecture"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#141A20] text-[#007A74] transition-colors hover:bg-[#007A74] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="font-mono text-xs text-[#94A3B8]">
            0{activeSlide + 1} / 0{SECTORS.length}
          </span>
          <button
            type="button"
            onClick={() => selectSlide(activeSlide + 1)}
            aria-label="Next industry architecture"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#007A74] text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Semantic 5-Sector Direct Access Grid */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SECTORS.map((ind, idx) => (
            <Link
              key={ind.slug}
              to={`/industries/${ind.slug}`}
              onMouseEnter={() => setActiveSlide(idx)}
              className="group flex flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-4 transition-colors hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <div>
                <h3 className="text-base font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                  {ind.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{ind.summary}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#007A74]">
                <span>View workflow</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
