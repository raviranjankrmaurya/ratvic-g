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
          <p className="font-mono text-xs text-[#3DDC97]">HTTP 404</p>
          <h1 className="mt-3 text-3xl font-semibold text-[#E8EDF2]">Route not found</h1>
          <p className="mt-3 text-sm text-[#94A3B8]">
            The requested path does not exist on ratvic.in.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]"
          >
            Return Home
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
