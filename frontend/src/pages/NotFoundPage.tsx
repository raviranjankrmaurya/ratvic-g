// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { useSeo } from "../lib/seo";

export default function NotFoundPage() {
  useSeo({
    title: "Page Not Found",
    description: "The requested RATVIC route could not be found.",
    path: "/404",
    noindex: true,
  });

  return (
    <PublicLayout>
      <section className="py-24 text-center">
        <div className="mx-auto max-w-lg px-4">
          <h1 className="text-3xl font-semibold text-[#E8EDF2]">Route not found</h1>
          <p className="mt-3 text-sm text-[#94A3B8]">
            The requested path does not exist on ratvic.in.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006863]"
          >
            Return Home
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
