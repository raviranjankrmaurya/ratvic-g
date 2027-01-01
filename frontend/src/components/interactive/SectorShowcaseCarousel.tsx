// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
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
    headline: "Match supplier invoices against plant purchase orders and receiving logs in minutes.",
    summary: "Three-way procurement matching against purchase orders, goods receipts, and supplier invoices.",
    image: "/assets/images/sector-manufacturing-human.jpg",
    image400: "/assets/images/sector-manufacturing-human-400.jpg",
    alt: "Manufacturing plant supervisor checking receiving schedules on a rugged tablet by the assembly line",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    eyebrow: "TRADE & SUPPLY CHAIN",
    headline: "Verify commercial invoices, packing lists, and lane quantities before customs dispatch.",
    summary: "Document normalization and cross-verification architectures for commercial invoices and packing records.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "International container port terminal representing export and supply chain verification",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    eyebrow: "FINANCE & PAYABLES",
    headline: "Catch pricing variance and tax mismatches early while controllers keep final approval authority.",
    summary: "Fixed-point decimal invoice checks, tax variance flags, and role-scoped approval workflows.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Modern glass financial headquarters representing accounts payable operations",
  },
  {
    slug: "logistics",
    title: "Logistics",
    eyebrow: "FREIGHT & LOGISTICS",
    headline: "Audit carrier freight bills automatically against contracted rate schedules and lanes.",
    summary: "Structured extraction and variance review for carrier bills and contracted rate schedules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Freight logistics facility representing billing and rate audit workflows",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    eyebrow: "ADVISORY & SERVICES",
    headline: "Validate milestone billing against vendor statements of work with complete audit history.",
    summary: "Vendor billing verification, milestone review queues, and tenant-isolated audit trails.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Modern corporate advisory office representing milestone and statement-of-work verification",
  },
];

/**
 * BILL-inspired auto-sliding human & sector photography showcase with crisp
 * readable overlays, prev/next circular buttons, and direct sector links.
 */
export function SectorShowcaseCarousel({
  title,
  allIndustriesLabel,
}: {
  title: string;
  allIndustriesLabel: string;
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);

  useEffect(() => {
    if (hoverPaused) return;
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setActiveSlide((s) => (s + 1) % SECTORS.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [hoverPaused]);

  const prevSlide = () => setActiveSlide((s) => (s - 1 + SECTORS.length) % SECTORS.length);
  const nextSlide = () => setActiveSlide((s) => (s + 1) % SECTORS.length);

  return (
    <section className="bg-[#0B0F14] py-16 sm:py-20" aria-labelledby="industries-section-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2
              id="industries-section-heading"
              className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl"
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

        {/* Auto-Sliding Full-Bleed Photography Showcase */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Target industry architectures"
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
          className="ratvic-media-surface relative mt-8 h-[370px] overflow-hidden rounded-2xl ring-1 ring-[#26313B] sm:h-[420px]"
        >
          {SECTORS.map((sector, idx) => {
            const active = idx === activeSlide;
            return (
              <div
                key={sector.slug}
                aria-hidden={!active}
                className={`absolute inset-0 flex flex-col justify-between p-6 transition-all duration-700 ease-out sm:p-12 ${
                  active ? "opacity-100 translate-x-0" : "pointer-events-none opacity-0 translate-x-4"
                }`}
              >
                <img
                  src={sector.image}
                  srcSet={`${sector.image400} 400w, ${sector.image} 800w`}
                  sizes="(max-width: 767px) 92vw, 1200px"
                  alt={sector.alt}
                  width={800}
                  height={450}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />
                {/* Left-only scrim preserves full clarity on faces/people on the right */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F14]/90 via-[#0B0F14]/65 to-transparent"
                />

                <div className="relative z-10 max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8AB4F8]">
                    {sector.eyebrow}
                  </p>
                  <p className="mt-3 font-heading text-xl font-semibold leading-snug text-white sm:text-3xl">
                    “{sector.headline}”
                  </p>
                  <p className="mt-3 text-sm font-medium text-[#E8EDF2]">{sector.title}</p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-3">
                  <Link
                    to={`/industries/${sector.slug}`}
                    tabIndex={active ? undefined : -1}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#111820] transition-colors hover:bg-[#EAF1FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>Explore {sector.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <a
                    href="#reconciliation-sandbox"
                    tabIndex={active ? undefined : -1}
                    className="inline-flex min-h-[42px] items-center rounded-full border border-white/35 bg-[#0B0F14]/55 px-5 py-2 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-[#0B0F14]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    Inspect Live Sandbox
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Centered Circular Carousel Controls */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous industry architecture"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#141A20] text-[#007A74] transition-colors hover:bg-[#007A74] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-medium text-[#94A3B8]">
            {activeSlide + 1} / {SECTORS.length}
          </span>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next industry architecture"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#007A74] text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clean Minimal Direct Sector Links (no heavy bordered boxes) */}
        <div className="mt-10 grid gap-6 border-t border-[#26313B] pt-8 sm:grid-cols-2 lg:grid-cols-5">
          {SECTORS.map((ind, idx) => (
            <Link
              key={ind.slug}
              to={`/industries/${ind.slug}`}
              onMouseEnter={() => setActiveSlide(idx)}
              className="group flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <div>
                <h3 className="text-base font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                  {ind.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{ind.summary}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#007A74]">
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
