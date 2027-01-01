// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  Accordion,
  Breadcrumb,
  Drawer,
  EmptyState,
  ErrorState,
  Icon3DBadge,
  Modal,
  PrimaryButton,
  RatvicBrand,
  SectionHeading,
  Tabs,
  ThemeSwitcher,
  TotpChallengeForm,
  TwoFactorSecurityPanel,
  WorkflowVisualization,
  readThemePreference,
  useSystemThemeSync,
  writeThemePreference,
} from "../../../packages/ui/src";
import {
  RATVIC_DARK_COLORS,
  RATVIC_LIGHT_COLORS,
  RATVIC_TYPOGRAPHY,
} from "../../../packages/design-tokens/src";
import {
  agentCreateSchema,
  crmDealSchema,
  loginSchema,
  otpSchema,
  signUpSchema,
} from "../../../packages/validation/src";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import LoginPage from "../pages/auth/LoginPage";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { AiSearchModal } from "../components/interactive/AiSearchModal";
import { LanguageSelector } from "../components/interactive/LanguageSelector";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { INDUSTRY_EXTENSIONS, SERVICE_DIAGRAMS, SOLUTION_DETAILS } from "../data/detailCatalogExtensions";
import { ARTICLE_AEO_GUIDES } from "../data/aeoArticles";
import { FALLBACK_ARTICLES } from "../data/catalogFallback";
import { buildSitemapXml, buildStaticRouteSnapshots } from "../seo/staticRoutes";
import { useSeo, resolveOgImagePath, PUBLISHER_ORGANIZATION, ORGANIZATION_ID } from "../lib/seo";
import {
  acceptAnalyticsConsent,
  declineAnalyticsConsent,
  isGa4Configured,
  resetAnalyticsDeduplicationForTest,
  trackPublicEvent,
  trackPublicPageView,
} from "../lib/analytics";
import { ProtectedEmail } from "../components/interactive/ProtectedEmail";
import { CookieConsentBanner } from "../components/interactive/CookieConsentBanner";
import { HeroWorkflowStage } from "../components/interactive/HeroWorkflowStage";
import { AnnouncementBar } from "../components/interactive/AnnouncementBar";
import { DocumentWorkflowStage } from "../components/interactive/DocumentWorkflowStage";
import { FeatureCarouselSection } from "../components/interactive/FeatureCarouselSection";
import { TrustArchitectureSection } from "../components/interactive/TrustArchitectureSection";
import { CapabilityFlipCards } from "../components/interactive/CapabilityFlipCards";
import { SectorShowcaseCarousel } from "../components/interactive/SectorShowcaseCarousel";
import { AnimatedHowItWorks } from "../components/interactive/AnimatedHowItWorks";
import indexHtmlRaw from "../../index.html?raw";
import sitemapXml from "../../public/sitemap.xml?raw";
import publicRobots from "../../public/robots-public.txt?raw";
import privateRobots from "../../public/robots-private.txt?raw";
import llmsTxt from "../../public/llms.txt?raw";
import vercelConfigRaw from "../../vercel.json?raw";
import { resolveBrowserApiBaseUrl } from "../../../packages/api-client/src";

describe("RATVIC Phase 2 Design System & Interactive Components", () => {
  it("renders PrimaryButton and SectionHeading cleanly", () => {
    render(
      <div>
        <SectionHeading title="Control Plane" description="Verified" />
        <PrimaryButton type="button">Execute</PrimaryButton>
      </div>
    );
    expect(screen.getByRole("heading", { name: "Control Plane" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Execute" })).toBeInTheDocument();
  });

  it("renders WorkflowVisualization with all 6 reconciliation stages", () => {
    render(
      <WorkflowVisualization
        steps={[
          { id: "1", label: "Purchase Order", detail: "PO" },
          { id: "2", label: "Invoice", detail: "INV" },
          { id: "3", label: "AI Extraction", detail: "JSON" },
          { id: "4", label: "Matching Engine", detail: "Rust" },
          { id: "5", label: "Exception Detection", detail: "Rules" },
          { id: "6", label: "Human Approval", detail: "Gate" },
        ]}
      />
    );
    expect(screen.getByText("Purchase Order")).toBeInTheDocument();
    expect(screen.getByText("Human Approval")).toBeInTheDocument();
  });

  it("toggles Accordion, Tabs, Modal, EmptyState, and ErrorState", () => {
    let selected = "a";
    render(
      <div>
        <Tabs
          items={[
            { id: "a", label: "Tab A" },
            { id: "b", label: "Tab B" },
          ]}
          activeId={selected}
          onChange={(id) => {
            selected = id;
          }}
        />
        <Accordion
          items={[
            { id: "q1", title: "Question 1", content: "Answer 1" },
            { id: "q2", title: "Question 2", content: "Answer 2" },
          ]}
        />
        <Modal open title="Confirm Gate" onClose={() => undefined}>
          <p>Modal content</p>
        </Modal>
        <EmptyState title="Empty" description="Nothing here" />
        <ErrorState description="Load failed" />
      </div>
    );

    fireEvent.click(screen.getByRole("tab", { name: "Tab B" }));
    expect(selected).toBe("b");
    fireEvent.click(screen.getByRole("button", { name: /Question 2/i }));
    expect(screen.getByText("Answer 2")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Confirm Gate" })).toBeInTheDocument();
  });

  it("switches ReconciliationPreview scenarios deterministically", () => {
    render(<ReconciliationPreview />);
    fireEvent.click(screen.getByRole("button", { name: "Exact 3-Way Match" }));
    expect(screen.getByText("AUTO_APPROVE")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Unapproved Surcharge Line" }));
    expect(screen.getByText("HOLD_FOR_HUMAN_APPROVAL")).toBeInTheDocument();
  });

  it("renders Breadcrumb and Drawer primitives and validates shared Zod schemas", () => {
    render(
      <div>
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Solutions" }]} />
        <Drawer open title="Line Variance Inspector" onClose={() => undefined}>
          <p>Drawer diff payload</p>
        </Drawer>
      </div>
    );
    expect(screen.getByText("Solutions")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Line Variance Inspector" })).toBeInTheDocument();

    expect(otpSchema.safeParse({ email: "ops@ratvic.in", otpCode: "123456" }).success).toBe(true);
    expect(otpSchema.safeParse({ email: "ops@ratvic.in", otpCode: "12ab" }).success).toBe(false);
    expect(
      signUpSchema.safeParse({
        fullName: "Ananya Rao",
        email: "ananya@precision.in",
        companyName: "Precision Mfg",
        password: "StrongPassword#2026",
      }).success
    ).toBe(true);
    expect(
      agentCreateSchema.safeParse({
        name: "Verifier",
        purpose: "Deterministic line check",
        modelProvider: "Spring AI Gateway",
        requireHumanApproval: true,
        allowedTools: ["reconcile_invoice"],
        maxSpendPerRunUsd: 25,
      }).success
    ).toBe(true);
    expect(
      crmDealSchema.safeParse({
        title: "SAP Integration Pod",
        companyName: "Bharat Forgings",
        stage: "PROPOSAL",
        amountUsd: 48000,
      }).success
    ).toBe(true);
  });

  it("renders custom ArchitectureDiagram specs with unique diagram IDs for services, solutions, and industries", () => {
    const aiDiagram = SERVICE_DIAGRAMS["artificial-intelligence"];
    const reconSolution = SOLUTION_DETAILS[0];
    const logisticsExt = INDUSTRY_EXTENSIONS["logistics"];

    render(
      <div>
        <ArchitectureDiagram spec={aiDiagram} />
        <ArchitectureDiagram spec={reconSolution.diagram} />
        <ArchitectureDiagram spec={logisticsExt.diagram} />
      </div>
    );

    expect(screen.getByText("CONTROLLED ENTERPRISE AI PIPELINE")).toBeInTheDocument();
    expect(screen.getByText("DETERMINISTIC PO & INVOICE RECONCILIATION FLOW")).toBeInTheDocument();
    expect(screen.getByText("CARRIER FREIGHT BILL VS RATE-CARD AUDIT")).toBeInTheDocument();

    const allIds = [
      ...Object.values(SERVICE_DIAGRAMS).map((d) => d.id),
      ...SOLUTION_DETAILS.map((s) => s.diagram.id),
      ...Object.values(INDUSTRY_EXTENSIONS).map((i) => i.diagram.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("normalizes browser API base URLs safely across ratvic.in portals and localhost", () => {
    const origLoc = window.location;
    try {
      Object.defineProperty(window, "location", {
        value: { hostname: "app.ratvic.in" },
        configurable: true,
      });
      expect(resolveBrowserApiBaseUrl("https://api.ratvic.in")).toBe("");
      expect(resolveBrowserApiBaseUrl("https://ratvic-g.onrender.com")).toBe("");

      Object.defineProperty(window, "location", {
        value: { hostname: "localhost" },
        configurable: true,
      });
      expect(resolveBrowserApiBaseUrl("http://localhost:8080/")).toBe("http://localhost:8080");
    } finally {
      Object.defineProperty(window, "location", {
        value: origLoc,
        configurable: true,
      });
    }
  });

  it("synchronizes theme automatically with OS preference and supports System/Light/Dark overrides without localStorage", () => {
    expect(RATVIC_LIGHT_COLORS).toMatchObject({
      bg: "#F6F8FC",
      surface: "#FFFFFF",
      primary: "#0B57D0",
      accent: "#0B57D0",
      textPrimary: "#202124",
      textSecondary: "#5F6368",
      border: "#E5E7EB",
    });
    expect(RATVIC_DARK_COLORS).toMatchObject({
      bg: "#1B1C1F",
      surface: "#24262B",
      primary: "#1A73E8",
      accent: "#8AB4F8",
      textPrimary: "#F1F3F4",
    });

    const origMatchMedia = window.matchMedia;
    let isDark = false;
    const listeners = new Set<(e: MediaQueryListEvent) => void>();

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: () => ({
        get matches() {
          return isDark;
        },
        media: "(prefers-color-scheme: dark)",
        addEventListener: (_evt: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
        removeEventListener: (_evt: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });

    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
    document.cookie = "ratvic_theme=; Path=/; Max-Age=0";

    function ThemeHarness() {
      const { preference, effectiveTheme, setPreference } = useSystemThemeSync();
      return (
        <div>
          <span data-testid="pref">{preference}</span>
          <span data-testid="eff">{effectiveTheme}</span>
          <button type="button" onClick={() => setPreference("light")}>
            Set Light
          </button>
          <button type="button" onClick={() => setPreference("dark")}>
            Set Dark
          </button>
        </div>
      );
    }

    try {
      render(<ThemeHarness />);
      expect(readThemePreference()).toBe("light");
      expect(screen.getByTestId("eff")).toHaveTextContent("light");
      expect(document.documentElement.classList.contains("light")).toBe(true);
      expect(meta.getAttribute("content")).toBe("#F6F8FC");

      // Unpinned tab still follows OS light -> dark switch cleanly when no cookie is set
      act(() => {
        isDark = true;
        listeners.forEach((fn) => fn({ matches: true } as MediaQueryListEvent));
      });
      expect(screen.getByTestId("eff")).toHaveTextContent("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(meta.getAttribute("content")).toBe("#1B1C1F");

      // Explicit Light selection persists across OS dark mode
      fireEvent.click(screen.getByRole("button", { name: "Set Light" }));
      expect(readThemePreference()).toBe("light");
      expect(screen.getByTestId("eff")).toHaveTextContent("light");
      expect(document.documentElement.classList.contains("light")).toBe(true);

      // Explicit Dark selection switches directly back to Dark (no System mode)
      fireEvent.click(screen.getByRole("button", { name: "Set Dark" }));
      expect(readThemePreference()).toBe("dark");
      expect(screen.getByTestId("eff")).toHaveTextContent("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);

      writeThemePreference("dark");
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: origMatchMedia,
      });
      meta.remove();
    }
  });

  it("renders ThemeSwitcher dark/light toggle and AiSearchModal grounded suggestions", async () => {
    expect(RATVIC_DARK_COLORS.bg).toBe("#1B1C1F");
    expect(RATVIC_LIGHT_COLORS.bg).toBe("#F6F8FC");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("offline test fallback"));

    try {
      render(
        <MemoryRouter>
          <ThemeSwitcher compact />
          <Icon3DBadge variant="reconciliation" />
          <AiSearchModal open={true} onClose={() => undefined} />
        </MemoryRouter>
      );

      const themeBtn = screen.getByRole("button", { name: /Theme:/i });
      expect(themeBtn).toHaveAttribute("data-theme-pref", "dark");
      fireEvent.click(themeBtn);
      expect(themeBtn).toHaveAttribute("data-theme-pref", "light");
      fireEvent.click(themeBtn);
      expect(themeBtn).toHaveAttribute("data-theme-pref", "dark");

      fireEvent.click(
        screen.getByRole("button", { name: /How does RATVIC automate invoice reconciliation/i })
      );
      expect(await screen.findByText(/SOURCE PAGES/i)).toBeInTheDocument();

      // Clear search resets back to suggested prompts
      fireEvent.click(screen.getByRole("button", { name: /Clear search/i }));
      expect(screen.getByText(/SUGGESTED QUESTIONS/i)).toBeInTheDocument();

      // Unmatched query enters clean zero-citation empty state without inventing sources
      fireEvent.change(screen.getByPlaceholderText(/Ask a question or search/i), {
        target: { value: "zzzzunmatched9912xyz" },
      });
      fireEvent.click(screen.getByRole("button", { name: /Ask AI/i }));
      expect(await screen.findByText(/No direct matches found for/i)).toBeInTheDocument();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("switches UI language cleanly via Antigravity-style LanguageSelector", () => {
    document.cookie = "ratvic_locale=; Path=/; Max-Age=0";
    render(<LanguageSelector />);
    const trigger = screen.getByRole("button", { name: /Language: English \(United States\)/i });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Deutsch/i }));
    expect(document.documentElement.lang).toBe("de-DE");
    expect(screen.getByRole("button", { name: /Language: Deutsch/i })).toBeInTheDocument();
  });

  it("enforces self-hosted Lexend Deca, Open Sans, and Roboto Mono typography stacks without Inter, JetBrains Mono, or Instrument Serif", () => {
    expect(RATVIC_TYPOGRAPHY.display).toContain("Lexend Deca Variable");
    expect(RATVIC_TYPOGRAPHY.heading).toContain("Lexend Deca Variable");
    expect(RATVIC_TYPOGRAPHY.label).toContain("Open Sans Variable");
    expect(RATVIC_TYPOGRAPHY.body).toContain("Open Sans Variable");
    expect(RATVIC_TYPOGRAPHY.sans).toContain("Open Sans Variable");
    expect(RATVIC_TYPOGRAPHY.caption).toContain("Open Sans Variable");
    expect(RATVIC_TYPOGRAPHY.button).toContain("Open Sans Variable");
    expect(RATVIC_TYPOGRAPHY.code).toContain("Roboto Mono Variable");
    expect(RATVIC_TYPOGRAPHY.tech).toContain("Roboto Mono Variable");

    for (const stack of Object.values(RATVIC_TYPOGRAPHY)) {
      expect(stack).not.toMatch(/\bInter\b/i);
      expect(stack).not.toMatch(/JetBrains/i);
      expect(stack).not.toMatch(/Instrument Serif/i);
    }
  });

  it("accepts trimmed custom business emails in schemas and renders inline login error alert", async () => {
    const corpAddresses = [
      "employee@company.com",
      "  accounts@company.in  ",
      "admin@manufacturing-company.com",
      "  Finance@ExportCompany.in ",
      "user@custom-domain.org",
    ];
    for (const email of corpAddresses) {
      const parsedLogin = loginSchema.safeParse({ email, password: "StrongPass#2026" });
      expect(parsedLogin.success, `loginSchema rejected ${email}`).toBe(true);
      const parsedSignup = signUpSchema.safeParse({
        fullName: "Corporate Operator",
        email,
        companyName: "Export Corp",
        password: "StrongPass#2026",
      });
      expect(parsedSignup.success, `signUpSchema rejected ${email}`).toBe(true);
    }

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 401,
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      )
    );

    try {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={qc}>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/login"]}>
                <LoginPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      );

      fireEvent.change(screen.getByLabelText(/Work Email/i), {
        target: { value: "  Finance@ExportCompany.in  " },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), {
        target: { value: "WrongPass#2026" },
      });
      fireEvent.click(screen.getByRole("button", { name: /^Log in$/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
      const loginCall = fetchSpy.mock.calls.find(([url]) => String(url).includes("/api/v1/auth/login"));
      expect(loginCall).toBeDefined();
      expect(String(loginCall?.[1]?.body)).toContain('"email":"Finance@ExportCompany.in"');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("renders interactive landing workflow stages, trust architecture pillars, and accessible flip cards", () => {
    cleanup();
    const view = render(
      <MemoryRouter>
        <div>
          <AnnouncementBar />
          <HeroWorkflowStage />
          <FeatureCarouselSection />
          <DocumentWorkflowStage />
          <TrustArchitectureSection />
          <CapabilityFlipCards />
          <SectorShowcaseCarousel title="Industries" allIndustriesLabel="View industries" />
          <AnimatedHowItWorks />
        </div>
      </MemoryRouter>
    );

    const container = within(view.container);
    expect(container.getByText(/PO-2026-1042 ↔ INV-99813 ↔ GRN-8841/i)).toBeInTheDocument();
    fireEvent.click(container.getByRole("tab", { name: /Human Approval/i }));
    expect(container.getByText(/Stage 04: Human Approval/i)).toBeInTheDocument();

    fireEvent.click(container.getByRole("button", { name: "Next platform feature" }));
    expect(container.getByText(/Features engineered for financial verification/i)).toBeInTheDocument();

    expect(
      container.getByRole("heading", { name: "Built for Trust. Designed for Enterprise Operations." })
    ).toBeInTheDocument();
    expect(container.getByText(/Tenant Isolation/i)).toBeInTheDocument();

    const flipBtn = container.getByRole("button", { name: /Three-Way Matching:/i });
    const initialPressed = flipBtn.getAttribute("aria-pressed");
    fireEvent.click(flipBtn);
    expect(flipBtn.getAttribute("aria-pressed")).toBe(initialPressed === "true" ? "false" : "true");

    expect(container.getByRole("heading", { name: "Manufacturing" })).toBeInTheDocument();
    expect(container.getByText(/Upload business documents/i)).toBeInTheDocument();
    expect(container.getByText(/Route exceptions for human review/i)).toBeInTheDocument();
  });
});

function SeoProbe(props: Parameters<typeof useSeo>[0]) {
  useSeo(props);
  return <div>seo-probe</div>;
}

describe("RATVIC SEO, GEO/AEO & Crawler Policy", () => {
  it("matches sitemap.xml URLs 1-to-1 with indexable static routes and excludes private URLs", () => {
    const locs = Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);

    expect(locs.length).toBeGreaterThanOrEqual(35);
    expect(new Set(locs).size).toBe(locs.length);

    for (const loc of locs) {
      expect(loc.startsWith("https://ratvic.in/")).toBe(true);
      expect(loc).not.toMatch(/\/(login|signup|onboarding|dashboard|api|verify-email|reset-password)/);
    }

    const snapshots = buildStaticRouteSnapshots("https://ratvic.in");
    const indexablePaths = snapshots
      .filter((s) => !s.noindex)
      .map((s) => (s.path === "/" ? "https://ratvic.in/" : `https://ratvic.in${s.path}`));

    expect(locs.sort()).toEqual(indexablePaths.sort());

    const notFoundSnap = snapshots.find((s) => s.outFile === "404.html");
    expect(notFoundSnap?.noindex).toBe(true);
    expect(notFoundSnap?.jsonLdGraph).toEqual([]);
  });

  it("enforces differentiated AI search and training rules in robots files", () => {

    for (const agent of [
      "User-agent: Googlebot",
      "User-agent: OAI-SearchBot",
      "User-agent: ChatGPT-User",
      "User-agent: PerplexityBot",
      "User-agent: Claude-SearchBot",
      "User-agent: GPTBot",
      "User-agent: ClaudeBot",
      "User-agent: Google-Extended",
      "User-agent: CCBot",
      "User-agent: Bytespider",
    ]) {
      expect(publicRobots).toContain(agent);
    }
    expect(publicRobots).toContain("Disallow: /dashboard");
    expect(publicRobots).toContain("Sitemap: https://ratvic.in/sitemap.xml");
    expect(privateRobots).toContain("Disallow: /");
  });

  it("provides complete GEO/AEO guide sections and FAQs for every article", () => {
    expect(FALLBACK_ARTICLES.length).toBe(8);
    for (const art of FALLBACK_ARTICLES) {
      const guide = ARTICLE_AEO_GUIDES[art.slug];
      expect(guide, `Missing AEO guide for ${art.slug}`).toBeDefined();
      expect(guide.question.length).toBeGreaterThan(15);
      expect(guide.directAnswer.length).toBeGreaterThan(50);
      expect(guide.workflowSteps.length).toBeGreaterThanOrEqual(4);
      expect(guide.benefits.length).toBeGreaterThanOrEqual(2);
      expect(guide.limitations.length).toBeGreaterThanOrEqual(1);
      expect(guide.faqs.length).toBeGreaterThanOrEqual(1);
      expect(guide.relatedLinks.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("sets canonical + article metadata and removes canonical when noindex is true", () => {
    const { rerender } = render(
      <SeoProbe
        title="Invoice Guide"
        description="Deterministic invoice reconciliation architecture."
        path="/insights/invoice-and-purchase-order-reconciliation-guide"
        type="article"
        image="/assets/images/solution-reconciliation-photo.webp"
        publishedTime="2026-12-08"
        modifiedTime="2026-12-08"
        jsonLd={{ "@type": "BlogPosting", headline: "Invoice Guide" }}
      />
    );

    expect(document.title).toBe("Invoice Guide | RATVIC");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://ratvic.in/insights/invoice-and-purchase-order-reconciliation-guide"
    );
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("index,follow");
    expect(document.querySelector('meta[property="article:published_time"]')?.getAttribute("content")).toBe(
      "2026-12-08"
    );
    expect(document.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
      "https://ratvic.in/og/og-reconciliation.jpg"
    );
    expect(document.querySelector('meta[property="og:image:width"]')?.getAttribute("content")).toBe("1200");
    expect(document.querySelector('meta[property="og:image:height"]')?.getAttribute("content")).toBe("630");
    expect(resolveOgImagePath("/assets/images/unknown.webp")).toBe("/og/og-default.jpg");
    expect(document.getElementById("ratvic-route-jsonld")?.textContent).toContain("BlogPosting");

    rerender(
      <SeoProbe
        title="Page Not Found"
        description="Missing route."
        path="/404"
        noindex
      />
    );

    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex,nofollow");
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.getElementById("ratvic-route-jsonld")).toBeNull();
  });

  it("synchronizes buildSitemapXml with public/sitemap.xml, deduplicates Organization JSON-LD, and protects private portals", () => {
    expect(sitemapXml.trim()).toBe(buildSitemapXml("https://ratvic.in").trim());

    expect(PUBLISHER_ORGANIZATION).toEqual({ "@id": ORGANIZATION_ID });
    const snapshots = buildStaticRouteSnapshots("https://ratvic.in");
    for (const snap of snapshots) {
      if (snap.noindex) continue;
      for (const node of snap.jsonLdGraph) {
        expect(node["@type"], `Unexpected duplicate Organization node in ${snap.path}`).not.toBe("Organization");
      }
      if (snap.path.startsWith("/services/") || snap.path.startsWith("/solutions/") || snap.path.startsWith("/industries/")) {
        expect(snap.sections && snap.sections.length > 0, `Missing static sections for ${snap.path}`).toBe(true);
      }
    }

    const vercelConfig = JSON.parse(vercelConfigRaw) as {
      cleanUrls?: boolean;
      trailingSlash?: boolean;
      rewrites?: Array<{ source: string }>;
      headers?: Array<{ source: string }>;
    };
    expect(vercelConfig.cleanUrls).toBe(true);
    expect(vercelConfig.trailingSlash).toBe(false);
    expect(vercelConfig.rewrites?.some((r) => r.source === "/insights/(.*)")).toBe(false);
    expect(vercelConfig.rewrites?.some((r) => r.source === "/case-studies/(.*)")).toBe(false);
    expect(vercelConfig.headers?.some((h) => h.source === "/api/(.*)")).toBe(true);

    expect(publicRobots).toContain("Disallow: /404");
    expect(llmsTxt).toContain("Sitemap: https://ratvic.in/sitemap.xml");
    expect(llmsTxt).toContain("rust_decimal");
  });

  it("renders CookieConsentBanner and persists ratvic_consent cookie on decision", () => {
    document.cookie = "ratvic_consent=; Path=/; Max-Age=0";
    render(
      <MemoryRouter>
        <CookieConsentBanner />
      </MemoryRouter>
    );

    expect(screen.getByRole("complementary", { name: /Cookie and Privacy Preferences/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Essential Only/i }));
    expect(document.cookie).toContain("ratvic_consent=essential");
    expect(
      screen.queryByRole("complementary", { name: /Cookie and Privacy Preferences/i })
    ).not.toBeInTheDocument();
    document.cookie = "ratvic_consent=; Path=/; Max-Age=0";
  });

  it("matches inline theme-init script SHA-256 hash in index.html to vercel.json CSP header", async () => {
    const scriptMatch = indexHtmlRaw.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    const scriptBody = scriptMatch![1];
    expect(indexHtmlRaw).not.toContain("/theme-init.js");

    const hashBuffer = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(scriptBody)
    );
    const expectedHash = `'sha256-${btoa(String.fromCharCode(...new Uint8Array(hashBuffer)))}'`;

    const vercelConfig = JSON.parse(vercelConfigRaw) as {
      headers?: Array<{ headers: Array<{ key: string; value: string }> }>;
    };
    const cspHeader = vercelConfig.headers
      ?.flatMap((rule) => rule.headers)
      .find((h) => h.key === "Content-Security-Policy");
    expect(cspHeader?.value).toContain(expectedHash);
  });

  it("gates GA4 tracking on consent and deduplicates page_view and conversion events", () => {
    document.cookie = "ratvic_consent=; Path=/; Max-Age=0";
    delete window.gtag;
    delete window.dataLayer;
    document.getElementById("ratvic-ga4-script")?.remove();
    resetAnalyticsDeduplicationForTest();
    vi.stubEnv("VITE_GA4_MEASUREMENT_ID", "G-TEST123456");

    try {
      expect(isGa4Configured()).toBe(true);
      declineAnalyticsConsent();
      trackPublicEvent("contact_submit", { form_name: "contact" }, "lead-1");
      expect(document.getElementById("ratvic-ga4-script")).toBeNull();
      expect(window.dataLayer).toBeUndefined();

      acceptAnalyticsConsent();
      expect(document.getElementById("ratvic-ga4-script")).not.toBeNull();
      trackPublicPageView("/solutions", "Solutions | RATVIC");
      trackPublicPageView("/solutions", "Solutions | RATVIC");
      trackPublicEvent("contact_submit", { form_name: "contact" }, "lead-1");
      trackPublicEvent("contact_submit", { form_name: "contact" }, "lead-1");

      const events = ((window.dataLayer ?? []) as unknown[]).filter(
        (entry): entry is unknown[] => Array.isArray(entry) && entry[0] === "event"
      );
      const solutionViews = events.filter(
        (e) => e[1] === "page_view" && (e[2] as { page_path?: string } | undefined)?.page_path === "/solutions"
      );
      expect(solutionViews).toHaveLength(1);
      expect(events.filter((e) => e[1] === "contact_submit")).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
      document.getElementById("ratvic-ga4-script")?.remove();
      delete window.gtag;
      delete window.dataLayer;
      document.cookie = "ratvic_consent=; Path=/; Max-Age=0";
      resetAnalyticsDeduplicationForTest();
    }
  });

  it("hides plain-text @ratvic.in addresses in initial DOM with ProtectedEmail and reveals on user click", () => {
    const { container } = render(<ProtectedEmail local="operations" domain="ratvic.in" />);
    expect(container.innerHTML).not.toContain("operations@ratvic.in");
    expect(screen.getByRole("button", { name: /Reveal/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reveal/i }));
    const link = screen.getByRole("link", { name: "operations@ratvic.in" });
    expect(link).toHaveAttribute("href", "mailto:operations@ratvic.in");
  });

  it("renders canonical RATVIC horizontal brand without single-letter R fallback and supports collapsed monogram", () => {
    cleanup();
    const { container } = render(<RatvicBrand variant="horizontal" portalTag="Console" />);
    expect(within(container).getByText("RATVIC")).toBeInTheDocument();
    expect(within(container).getByText("Console")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();

    const { container: monoContainer } = render(<RatvicBrand variant="monogram" />);
    expect(monoContainer.textContent?.trim()).toBe("");
    expect(monoContainer.querySelector("svg")).not.toBeNull();
  });

  it("transitions LoginPage cleanly into RFC 6238 two-factor verification on MFA_REQUIRED", async () => {
    cleanup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/login")) {
        return new Response(
          JSON.stringify({
            status: "MFA_REQUIRED",
            message: "Enter the 6-digit code from your authenticator app or a recovery code.",
            mfaRequired: true,
            challengeToken: "totp-challenge-123",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({}), { status: 401 });
    });

    try {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const view = render(
        <QueryClientProvider client={qc}>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/login"]}>
                <LoginPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      );

      fireEvent.change(within(view.container).getByLabelText(/Work Email/i), {
        target: { value: "operator@company.in" },
      });
      fireEvent.change(within(view.container).getByLabelText(/Password/i), {
        target: { value: "StrongPass#2026" },
      });
      fireEvent.click(within(view.container).getByRole("button", { name: /^Log in$/i }));

      expect(await within(view.container).findByText(/Two-factor authentication required/i)).toBeInTheDocument();
      expect(within(view.container).getByLabelText(/6-digit authenticator code/i)).toBeInTheDocument();

      fireEvent.click(within(view.container).getByRole("button", { name: /Use a recovery code instead/i }));
      expect(within(view.container).getByLabelText(/Single-use recovery code/i)).toBeInTheDocument();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("supports TOTP QR enrollment and recovery code issuance in TwoFactorSecurityPanel", async () => {
    cleanup();
    const fakeClient = {
      getTotpStatus: vi.fn().mockResolvedValue({
        enabled: false,
        pendingSetup: false,
        remainingRecoveryCodes: 0,
        passwordConfigured: true,
      }),
      setupTotp: vi.fn().mockResolvedValue({
        qrCodeDataUri: "data:image/png;base64,iVBORw0KGgo=",
        manualKey: "JBSWY3DPEHPK3PXP",
        issuer: "RATVIC",
        accountLabel: "operator@company.in",
        expiresInMinutes: 15,
      }),
      confirmTotp: vi.fn().mockResolvedValue({
        enabled: true,
        recoveryCodes: ["ABCD-EFGH", "JKLM-NPQR"],
      }),
      regenerateRecoveryCodes: vi.fn(),
      disableTotp: vi.fn(),
    };

    const view = render(<TwoFactorSecurityPanel client={fakeClient} />);
    const enableBtn = await within(view.container).findByRole("button", { name: /Enable two-factor authentication/i });
    fireEvent.click(enableBtn);

    expect(await within(view.container).findByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
    fireEvent.change(within(view.container).getByLabelText(/Enter the 6-digit code/i), {
      target: { value: "123456" },
    });
    fireEvent.click(within(view.container).getByRole("button", { name: /Verify & Activate/i }));

    expect(await within(view.container).findByText("ABCD-EFGH")).toBeInTheDocument();
    expect(within(view.container).getByText("JKLM-NPQR")).toBeInTheDocument();
    expect(fakeClient.confirmTotp).toHaveBeenCalledWith("123456");
  });

  it("submits TOTP code or 16-char recovery code cleanly in TotpChallengeForm and honors OAuth mfa=required over cached session", async () => {
    cleanup();
    const onVerify = vi.fn();
    const view = render(<TotpChallengeForm onVerify={onVerify} onCancel={() => {}} />);

    fireEvent.change(within(view.container).getByLabelText(/6-digit authenticator code/i), {
      target: { value: "654321" },
    });
    fireEvent.click(within(view.container).getByRole("button", { name: /Verify & Log in/i }));
    expect(onVerify).toHaveBeenCalledWith({ code: "654321" });

    fireEvent.click(within(view.container).getByRole("button", { name: /Use a recovery code instead/i }));
    fireEvent.change(within(view.container).getByLabelText(/Single-use recovery code/i), {
      target: { value: "abcd-efgh-jklm-npqr" },
    });
    fireEvent.click(within(view.container).getByRole("button", { name: /Verify & Log in/i }));
    expect(onVerify).toHaveBeenCalledWith({ recoveryCode: "ABCD-EFGH-JKLM-NPQR" });

    cleanup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({
            id: "u1",
            email: "cached-user@company.in",
            fullName: "Cached Operator",
            role: "MEMBER",
            accountStatus: "ACTIVE",
            emailVerified: true,
            onboardingCompleted: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/v1/auth/mfa-challenge") && !url.includes("/cancel")) {
        return new Response(
          JSON.stringify({ pending: true, loginMethod: "OAUTH_GOOGLE", expiresAt: "2026-12-31T18:00:00Z" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/v1/auth/verify-totp")) {
        return new Response(
          JSON.stringify({ status: "AUTHENTICATED", message: "Verified", user: null }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    try {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const oauthView = render(
        <QueryClientProvider client={qc}>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/login?mfa=required"]}>
                <LoginPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      );

      // Pending OAuth MFA challenge takes precedence over cached user session
      expect(await within(oauthView.container).findByText(/Two-factor authentication required/i)).toBeInTheDocument();
      expect(within(oauthView.container).queryByText(/Open Customer Dashboard/i)).not.toBeInTheDocument();

      fireEvent.change(within(oauthView.container).getByLabelText(/6-digit authenticator code/i), {
        target: { value: "654321" },
      });
      fireEvent.click(within(oauthView.container).getByRole("button", { name: /^Verify & Log in$/i }));
      await within(oauthView.container).findByText(/Work Email/i).catch(() => undefined);
      const verifyCall = fetchSpy.mock.calls.find(([url]) => String(url).includes("/api/v1/auth/verify-totp"));
      expect(verifyCall).toBeDefined();
      const bodyJson = JSON.parse(String((verifyCall?.[1] as RequestInit | undefined)?.body || "{}"));
      expect(bodyJson.code).toBe("654321");
      expect(bodyJson.challengeToken).toBeUndefined();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("renders interactive landing workflow stages, trust architecture pillars, and accessible flip cards", () => {
    cleanup();
    const view = render(
      <MemoryRouter>
        <div>
          <AnnouncementBar />
          <HeroWorkflowStage />
          <FeatureCarouselSection />
          <DocumentWorkflowStage />
          <TrustArchitectureSection />
          <CapabilityFlipCards />
          <SectorShowcaseCarousel title="Industries" allIndustriesLabel="View industries" />
          <AnimatedHowItWorks />
        </div>
      </MemoryRouter>
    );

    const container = within(view.container);
    expect(container.getByText(/PO-2026-1042 ↔ INV-99813 ↔ GRN-8841/i)).toBeInTheDocument();
    fireEvent.click(container.getByRole("tab", { name: /Human Approval/i }));
    expect(container.getByText(/Stage 04: Human Approval/i)).toBeInTheDocument();

    fireEvent.click(container.getByRole("button", { name: "Next platform feature" }));
    expect(container.getByText(/Features engineered for financial verification/i)).toBeInTheDocument();

    expect(
      container.getByRole("heading", { name: "Built for Trust. Designed for Enterprise Operations." })
    ).toBeInTheDocument();
    expect(container.getByText(/Tenant Isolation/i)).toBeInTheDocument();

    const flipBtn = container.getByRole("button", { name: /Three-Way Matching:/i });
    const initialPressed = flipBtn.getAttribute("aria-pressed");
    fireEvent.click(flipBtn);
    expect(flipBtn.getAttribute("aria-pressed")).toBe(initialPressed === "true" ? "false" : "true");

    expect(container.getByRole("heading", { name: "Manufacturing" })).toBeInTheDocument();
    expect(container.getByText(/Upload business documents/i)).toBeInTheDocument();
    expect(container.getByText(/Route exceptions for human review/i)).toBeInTheDocument();
  });
});
