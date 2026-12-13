import React from "react";

export interface MegaMenuLink {
  to: string;
  title: string;
  desc: string;
}

export function MegaMenu({
  links,
  columns = 3,
  renderLink,
}: {
  links: MegaMenuLink[];
  columns?: 2 | 3;
  renderLink: (item: MegaMenuLink) => React.ReactNode;
}) {
  return (
    <div className="hidden border-t border-[#26313B] bg-[#141A20]/95 backdrop-blur-xl lg:block">
      <div className="mx-auto max-w-7xl px-6 py-6">
        <div className={`grid gap-4 ${columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {links.map((item) => renderLink(item))}
        </div>
      </div>
    </div>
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
      <div className="mx-auto max-h-[calc(100dvh-5.25rem)] max-w-4xl overflow-y-auto rounded-2xl border border-[#26313B] bg-[#141A20] p-4 shadow-2xl sm:p-5">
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
      className="ratvic-glass sticky top-0 z-40 border-b border-[#26313B]"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-7">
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
    <footer className="border-t border-[#26313B] bg-[#0B0F14]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">{brandColumn}</div>
          {columns}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#26313B] pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
          {bottomLeft}
          {bottomRight}
        </div>
      </div>
    </footer>
  );
}
