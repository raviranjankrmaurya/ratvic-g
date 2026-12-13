import { test, expect } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/services",
  "/services/artificial-intelligence",
  "/services/ai-agent-development",
  "/services/business-process-automation",
  "/services/ai-integration",
  "/services/software-engineering",
  "/services/document-intelligence",
  "/services/ai-governance-operations",
  "/solutions",
  "/solutions/invoice-po-reconciliation",
  "/solutions/document-processing",
  "/solutions/approval-workflows",
  "/solutions/enterprise-workflow-automation",
  "/industries",
  "/industries/manufacturing",
  "/industries/export-supply-chain",
  "/industries/financial-operations",
  "/industries/logistics",
  "/industries/professional-services",
  "/case-studies",
  "/case-studies/deterministic-three-way-invoice-reconciliation",
  "/insights",
  "/insights/why-ai-workflows-need-deterministic-verification",
  "/contact",
  "/book-consultation",
  "/legal/privacy-policy",
  "/legal/terms",
  "/legal/cookie-policy",
];

const AUTH_ROUTES = [
  "/login",
  "/signup",
  "/verify-email",
  "/verification-success",
  "/forgot-password",
  "/reset-password",
  "/account-pending",
  "/auth-error",
  "/onboarding",
];

test.describe("RATVIC Platform E2E", () => {
  test("all public routes render cleanly without errors", async ({ page }) => {
    test.setTimeout(60_000);
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator("h1").first(), `Expected visible <h1> on ${route}`).toBeVisible();
    }
  });

  test("all auth and onboarding routes render cleanly", async ({ page }) => {
    for (const route of AUTH_ROUTES) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
    }
  });

  test("interactive reconciliation preview evaluates scenarios", async ({ page }) => {
    await page.goto("/solutions/invoice-po-reconciliation");
    await expect(page.getByText("6-STAGE DETERMINISTIC EXECUTION PIPELINE")).toBeVisible();
    await expect(page.getByText("PO-to-Invoice Deterministic Evaluator")).toBeVisible();
    await page.getByRole("button", { name: "Exact 3-Way Match" }).click();
    await expect(page.locator("span").filter({ hasText: /^AUTO_APPROVE$/ })).toBeVisible();
    await page.getByRole("button", { name: "Unapproved Surcharge Line" }).click();
    await expect(page.locator("span").filter({ hasText: /^HOLD_FOR_HUMAN_APPROVAL$/ })).toBeVisible();
  });

  test("new service, solution, and industry detail pages render custom diagrams and accuracy disclosures", async ({
    page,
  }) => {
    await page.goto("/services/artificial-intelligence");
    await expect(page.getByRole("heading", { name: "Artificial Intelligence", exact: true })).toBeVisible();
    await expect(page.getByText("CONTROLLED ENTERPRISE AI PIPELINE")).toBeVisible();

    await page.goto("/solutions/document-processing");
    await expect(page.getByRole("heading", { name: "Document Processing", exact: true })).toBeVisible();
    await expect(page.getByText("SCHEMA-BOUNDED DOCUMENT PROCESSING PIPELINE")).toBeVisible();

    await page.goto("/solutions/approval-workflows");
    await expect(page.getByRole("heading", { name: "Approval Workflows", exact: true })).toBeVisible();

    await page.goto("/solutions/enterprise-workflow-automation");
    await expect(page.getByRole("heading", { name: "Enterprise Workflow Automation", exact: true })).toBeVisible();

    await page.goto("/industries/logistics");
    await expect(page.getByText("CARRIER FREIGHT BILL VS RATE-CARD AUDIT")).toBeVisible();
  });

  test("service detail tabs switch between capabilities, governance, and deliverables", async ({
    page,
  }) => {
    await page.goto("/services/software-engineering");
    await expect(page.getByText("Java 21 Spring Boot transactional APIs")).toBeVisible();
    await page.getByRole("tab", { name: "Governance Controls" }).click();
    await expect(page.getByText("Testcontainers database integration suites")).toBeVisible();
    await page.getByRole("tab", { name: "Production Deliverables" }).click();
    await expect(page.getByText("API OpenAPI contract documentation")).toBeVisible();
  });

  test("case studies filter switches between demonstrations and concept projects", async ({
    page,
  }) => {
    await page.goto("/case-studies");
    await page.getByRole("tab", { name: "Product Demonstrations" }).click();
    await expect(
      page.getByText("Deterministic Three-Way PO & Invoice Reconciliation Engine"),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Concept Projects" }).click();
    await expect(
      page.getByText("Pre-Customs Export Document Parity & Compliance Gate"),
    ).toBeVisible();
  });

  test("insights category filter and article navigation work cleanly", async ({ page }) => {
    await page.goto("/insights");
    await page.getByRole("tab", { name: "Security" }).click();
    await expect(page.getByText("Implementing Rotating Refresh Token Families")).toBeVisible();

    await page.goto("/insights/rotating-refresh-tokens-and-httponly-sessions");
    await expect(page.getByText("NEXT ARTICLE")).toBeVisible();
    await page.getByText("NEXT ARTICLE").click();
    await expect(page.getByText("PREVIOUS ARTICLE")).toBeVisible();
  });

  test("contact and consultation forms submit or validate cleanly", async ({ page }) => {
    await page.goto("/contact");
    await page.fill("#fullName", "Rohan Kulkarni");
    await page.fill("#workEmail", "rohan@precision-mfg.in");
    await page.fill("#companyName", "Precision Mfg India");
    await page.fill("#message", "Need deterministic invoice reconciliation for SAP S/4HANA.");
    await page.getByRole("button", { name: "Send Engineering Enquiry" }).click();

    await page.goto("/book-consultation");
    await expect(page.locator("#c-date")).toHaveAttribute("min", /^\d{4}-\d{2}-\d{2}$/);
  });

  test("mobile responsive layout has zero horizontal overflow, visible capabilities, and clean console", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Intelligence.");
    await expect(page.getByRole("link", { name: "Explore Solutions" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Book a Demo" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Solutions/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Industries/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Company/ })).toBeVisible();

    for (const serviceHeading of [
      "AI Agent Development",
      "Business Process Automation",
      "AI Integration",
      "Document Intelligence",
      "Enterprise Software Engineering",
      "AI Governance & Operations",
    ]) {
      await expect(page.getByRole("heading", { name: serviceHeading })).toBeVisible();
    }

    for (const industryHeading of [
      "Manufacturing",
      "Export & Supply Chain",
      "Financial Operations",
      "Logistics",
      "Professional Services",
    ]) {
      await expect(page.getByRole("heading", { name: industryHeading })).toBeVisible();
    }

    for (const width of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("Artificial Intelligence").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Unexpected horizontal overflow at ${width}px`).toBe(false);
    }

    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toHaveAttribute("href", "#main-content");
    const homeLd = await page.locator("#ratvic-route-jsonld").textContent();
    expect(homeLd || "").toContain("FAQPage");

    await page.goto("/solutions/invoice-po-reconciliation");
    const solLd = await page.locator("#ratvic-route-jsonld").textContent();
    expect(solLd || "").toContain("SoftwareApplication");

    await page.goto("/");
    await page.setViewportSize({ width: 375, height: 812 });
    const toggle = page.getByRole("button", { name: "Toggle navigation menu" });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator("#mobile-nav-drawer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-nav-drawer")).toBeHidden();
    expect(consoleErrors, "Homepage produced unexpected console errors").toEqual([]);
  });

  test("OAuth authorization endpoints emit deterministic frontend callback redirect_uri and signed cookie", async ({
    request,
  }) => {
    for (const provider of ["google", "linkedin"]) {
      const res = await request.get(`/oauth2/authorization/${provider}`, {
        maxRedirects: 0,
      });
      expect(res.status()).toBe(302);
      const location = res.headers()["location"] || "";
      const decoded = decodeURIComponent(location);
      expect(decoded).toContain(`/login/oauth2/code/${provider}`);
      expect(decoded).not.toContain("ratvic-g.onrender.com");
      const setCookie = res.headers()["set-cookie"] || "";
      expect(setCookie).toContain("ratvic_oauth2_auth_req=");
      expect(setCookie).toContain("HttpOnly");
    }
  });

  test("Backend health reports Rust UP and contact/consultation forms enforce accessible validation", async ({
    page,
    request,
  }) => {
    const health = await request.get("/api/v1/health");
    expect(health.status()).toBe(200);
    const healthJson = await health.json();
    expect(healthJson.status).toBe("UP");
    expect(healthJson.rustEngineUp).toBe(true);

    const rec = await request.post("/api/v1/public/reconcile-preview", {
      data: {
        tenantId: "pw-e2e",
        purchaseOrderNumber: "PO-PW-1",
        invoiceNumber: "INV-PW-1",
        currency: "INR",
        poLines: [{ sku: "VALVE-1", description: "Valve", quantity: 10, unitPrice: 100 }],
        invoiceLines: [{ sku: "VALVE-1", description: "Valve", quantity: 10, unitPrice: 100 }],
        poTaxTotal: 180,
        invoiceTaxTotal: 180,
      },
    });
    expect(rec.status()).toBe(200);
    const recJson = await rec.json();
    expect(recJson.executionMode).toBe("RUST_ENGINE");

    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto("/contact");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await expect(page.getByText("Fields marked with * are required.")).toBeVisible();
    await expect(page.locator("#fullName")).toHaveAttribute("aria-required", "true");
    await page.getByRole("button", { name: "Send Engineering Enquiry" }).click();
    await expect(page.locator("#fullName-error")).toBeVisible();

    await page.goto("/book-consultation");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await expect(page.getByText("Fields marked with * are required.")).toBeVisible();
    await page.fill("#c-email", "not-an-email");
    await page.getByRole("button", { name: "Confirm Consultation Request" }).click();
    await expect(page.locator("#c-email-err")).toBeVisible();
  });
});
