// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="border border-[#26313B] bg-[#141A20] p-6 animate-pulse space-y-4"
        >
          <div className="h-3 w-24 bg-[#1B232B]" />
          <div className="h-5 w-3/4 bg-[#1B232B]" />
          <div className="space-y-2">
            <div className="h-3 w-full bg-[#1B232B]" />
            <div className="h-3 w-5/6 bg-[#1B232B]" />
          </div>
          <div className="h-4 w-28 bg-[#1B232B]" />
        </div>
      ))}
    </div>
  );
}

export function PageDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16 animate-pulse space-y-8">
      <div className="h-3 w-36 bg-[#141A20]" />
      <div className="h-10 w-2/3 bg-[#141A20]" />
      <div className="h-64 w-full border border-[#26313B] bg-[#141A20]" />
    </div>
  );
}
