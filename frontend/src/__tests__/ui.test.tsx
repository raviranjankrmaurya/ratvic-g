import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  Accordion,
  Breadcrumb,
  Drawer,
  EmptyState,
  ErrorState,
  Modal,
  PrimaryButton,
  SectionHeading,
  Tabs,
  ThemeSwitcher,
  WorkflowVisualization,
  readThemePreference,
  useSystemThemeSync,
  writeThemePreference,
} from "../../../packages/ui/src";
import { RATVIC_DARK_COLORS, RATVIC_LIGHT_COLORS } from "../../../packages/design-tokens/src";
import {
  agentCreateSchema,
  crmDealSchema,
  otpSchema,
  signUpSchema,
} from "../../../packages/validation/src";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { AiSearchModal } from "../components/interactive/AiSearchModal";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { INDUSTRY_EXTENSIONS, SERVICE_DIAGRAMS, SOLUTION_DETAILS } from "../data/detailCatalogExtensions";
import { resolveBrowserApiBaseUrl } from "../../../packages/api-client/src";

describe("RATVIC Phase 2 Design System & Interactive Components", () => {
  it("renders PrimaryButton and SectionHeading", () => {
    render(
      <div>
        <SectionHeading eyebrow="ARCHITECTURE" title="Control Plane" description="Verified" />
        <PrimaryButton type="button">Execute</PrimaryButton>
      </div>
    );
    expect(screen.getByText("ARCHITECTURE")).toBeInTheDocument();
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
      bg: "#F5F7F9",
      surface: "#FFFFFF",
      primary: "#007A74",
      accent: "#168B68",
      textPrimary: "#18232D",
      textSecondary: "#647383",
      border: "#DCE3E9",
    });
    expect(RATVIC_DARK_COLORS).toMatchObject({
      bg: "#0B0F14",
      surface: "#141A20",
      primary: "#007A74",
      accent: "#3DDC97",
      textPrimary: "#E8EDF2",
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
          <button type="button" onClick={() => setPreference("system")}>
            Set System
          </button>
        </div>
      );
    }

    try {
      render(<ThemeHarness />);
      expect(readThemePreference()).toBe("system");
      expect(screen.getByTestId("eff")).toHaveTextContent("light");
      expect(document.documentElement.classList.contains("light")).toBe(true);
      expect(meta.getAttribute("content")).toBe("#F5F7FA");

      // Live OS toggle from light -> dark while open
      act(() => {
        isDark = true;
        listeners.forEach((fn) => fn({ matches: true } as MediaQueryListEvent));
      });
      expect(screen.getByTestId("eff")).toHaveTextContent("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(meta.getAttribute("content")).toBe("#111820");

      // Explicit Light override persists across OS dark mode
      fireEvent.click(screen.getByRole("button", { name: "Set Light" }));
      expect(readThemePreference()).toBe("light");
      expect(screen.getByTestId("eff")).toHaveTextContent("light");
      expect(document.documentElement.classList.contains("light")).toBe(true);

      // Re-selecting System immediately resolves current OS Dark preference
      fireEvent.click(screen.getByRole("button", { name: "Set System" }));
      expect(readThemePreference()).toBe("system");
      expect(screen.getByTestId("eff")).toHaveTextContent("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);

      writeThemePreference("system");
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: origMatchMedia,
      });
      meta.remove();
    }
  });

  it("renders ThemeSwitcher radiogroup and AiSearchModal grounded suggestions", async () => {
    expect(RATVIC_DARK_COLORS.background).toBe("#111820");
    expect(RATVIC_LIGHT_COLORS.background).toBe("#F5F7FA");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("offline test fallback"));

    try {
      render(
        <MemoryRouter>
          <ThemeSwitcher compact />
          <AiSearchModal open={true} onClose={() => undefined} />
        </MemoryRouter>
      );

      expect(screen.getByRole("radiogroup", { name: "Theme preference" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /Light/i })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /Dark/i })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: /System/i })).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: /How does RATVIC automate invoice reconciliation/i })
      );
      expect(await screen.findByText(/SOURCE PAGES/i)).toBeInTheDocument();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
