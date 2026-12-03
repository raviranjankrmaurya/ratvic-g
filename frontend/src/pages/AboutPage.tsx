import { Link } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { SectionHeader } from "../components/ui/SectionHeader";
import { useSeo } from "../lib/seo";

export default function AboutPage() {
  useSeo({
    title: "About RATVIC",
    description: "RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.",
    path: "/about",
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">ABOUT RATVIC</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Built for operations teams that require inspectable, deterministic software.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            RATVIC (ratvic.in) is an enterprise AI and automation engineering practice. We combine
            Java 21 transactional backends, Rust verification engines, and modern TypeScript portals
            so high-stakes operational workflows stay fast and auditable.
          </p>

          <div className="mt-12 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="border border-[#26313B] bg-[#141A20] p-2">
                <img
                  src="/assets/images/about-control-plane.webp"
                  alt="RATVIC control-plane architecture blueprint"
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
              </div>
            </div>
            <div className="space-y-6 lg:col-span-6">
              <div className="border border-[#26313B] bg-[#141A20] p-6">
                <p className="font-mono text-xs text-[#3DDC97]">01 // DETERMINISM FIRST</p>
                <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
                  No probabilistic guesswork in financial math
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  AI models handle unstructured parsing and routing proposals. Financial arithmetic,
                  tolerance enforcement, and approval gates execute in deterministic Rust code.
                </p>
              </div>
              <div className="border border-[#26313B] bg-[#141A20] p-6">
                <p className="font-mono text-xs text-[#3DDC97]">02 // ZERO-TRUST SESSIONS</p>
                <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
                  Enterprise security without friction
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Every operational portal uses HttpOnly cookie authentication, rotating refresh
                  token families, BCrypt(12) hashing, and immutable PostgreSQL audit logs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="OPERATING PRINCIPLES"
            title="Build. Integrate. Automate. Govern."
            rightSlot={
              <Link
                to="/book-consultation"
                className="inline-block border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-[#E8EDF2]"
              >
                Book Consultation
              </Link>
            }
          />
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { t: "Typed Contracts", d: "Every service boundary enforces explicit JSON schemas and database constraints." },
              { t: "Human Escalation", d: "Exceptions above tolerance pause automatically with line-level variance explanations." },
              { t: "Maintainable Handoff", d: "Containerized deployments, Flyway migrations, and Testcontainers coverage included." },
            ].map((item) => (
              <div key={item.t} className="border border-[#26313B] bg-[#141A20] p-6">
                <h3 className="text-base font-medium text-[#E8EDF2]">{item.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{item.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
