// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React from "react";
import { motion } from "framer-motion";

export interface MegaMenuLink {
  to: string;
  title: string;
  desc: string;
}

export function MegaMenu({
  links,
  columns = 3,
  renderLink,
  introSlot,
  contentSlot,
}: {
  links?: MegaMenuLink[];
  columns?: 2 | 3;
  renderLink?: (item: MegaMenuLink) => React.ReactNode;
  introSlot?: React.ReactNode;
  contentSlot?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.88, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="hidden rounded-b-3xl border-b border-[#26313B] bg-[#141A20] shadow-xl lg:block"
    >
      <div className="mx-auto max-w-7xl px-6 py-8">
        {introSlot && contentSlot ? (
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">{introSlot}</div>
            <div className="border-l border-[#26313B]/70 pl-10 lg:col-span-8">{contentSlot}</div>
          </div>
        ) : (
          <div className={`grid gap-3 ${columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
            {links && renderLink ? links.map((item) => renderLink(item)) : null}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function MobileNavigation({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="absolute inset-x-0 top-full z-50 px-3 pt-2 sm:px-6 lg:hidden">
      <div className="mx-auto max-h-[calc(100dvh-5.25rem)] max-w-4xl overflow-y-auto rounded-2xl border border-[#26313B] bg-[#141A20] p-4 shadow-xl sm:p-5">
        {children}
      </div>
    </div>
  );
}

export function Navbar({
  brandSlot,
  navSlot,
  actionsSlot,
  mobileToggleSlot,
  megaMenuSlot,
  mobileNavSlot,
  containerRef,
}: {
  brandSlot: React.ReactNode;
  navSlot: React.ReactNode;
  actionsSlot: React.ReactNode;
  mobileToggleSlot: React.ReactNode;
  megaMenuSlot?: React.ReactNode;
  mobileNavSlot?: React.ReactNode;
  containerRef?: React.RefObject<HTMLElement>;
}) {
  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-40 border-b border-[#26313B]/50 bg-[#0B0F14]/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:gap-3 xl:gap-4">
        <div className="flex min-w-0 items-center gap-3 lg:gap-4 xl:gap-7">
          {brandSlot}
          {navSlot}
        </div>
        {actionsSlot}
        {mobileToggleSlot}
      </div>
      {megaMenuSlot}
      {mobileNavSlot}
    </header>
  );
}

export function Footer({
  brandColumn,
  columns,
  bottomLeft,
  bottomRight,
}: {
  brandColumn: React.ReactNode;
  columns: React.ReactNode;
  bottomLeft: React.ReactNode;
  bottomRight: React.ReactNode;
}) {
  return (
    <footer className="bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">{brandColumn}</div>
          {columns}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-4 pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
          {bottomLeft}
          {bottomRight}
        </div>
      </div>
    </footer>
  );
}
