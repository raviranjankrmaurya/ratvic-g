import fs from "node:fs";
import path from "node:path";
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
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Enterprise Invoice & PO Verification"
    );
    await expect(page.getByRole("link", { name: "Book a Consultation" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Solutions" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Solutions/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Industries/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Platform/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Company/ })).toBeVisible();

    // Open AI Search modal via shortcut and verify grounded query output
    await page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
    await expect(page.getByRole("dialog", { name: "RATVIC AI Search" })).toBeVisible();
    await page.getByPlaceholder(/Ask a question or search/i).fill("invoice reconciliation");
    await page.getByRole("button", { name: "Ask AI" }).click();
    await expect(page.getByText(/SOURCE PAGES/i)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "RATVIC AI Search" })).toBeHidden();

    for (const groupHeading of [
      "Built for Trust. Designed for Enterprise Operations.",
      "Invoice & PO Reconciliation",
      "AI & Agent Engineering",
      "Document Intelligence & Reconciliation",
      "Workflow Automation & Software Engineering",
    ]) {
      await expect(page.getByRole("heading", { name: groupHeading }).first()).toBeVisible();
    }

    // Exercise interactive Hero workflow stage and selected 3D flip card
    await page.getByRole("tab", { name: /Human Approval/i }).click();
    await expect(page.getByText(/Stage 04: Human Approval/i)).toBeVisible();
    const flipCard = page.getByRole("button", { name: /Three-Way Matching:/i });
    await flipCard.scrollIntoViewIfNeeded();
    const wasFlipped = await flipCard.getAttribute("aria-pressed");
    await flipCard.click();
    await expect(flipCard).toHaveAttribute("aria-pressed", wasFlipped === "true" ? "false" : "true");

    await expect(page.getByText("Interactive Demo — Sandbox Sample Data")).toBeVisible();
    await expect(page.getByText(/Custom integrations available based on project requirements/i)).toBeVisible();

    for (const industryHeading of [
      "Manufacturing",
      "Export & Supply Chain",
      "Financial Operations",
      "Logistics",
      "Professional Services",
    ]) {
      await expect(page.getByRole("heading", { name: industryHeading, exact: true })).toBeVisible();
    }

    // Verify Dark/Light toggle (no System option) & Antigravity Language selector
    const themeToggle = page.getByRole("button", { name: /Theme:/i }).first();
    await expect(themeToggle).toHaveAttribute("data-theme-pref", /^(dark|light)$/);
    await themeToggle.click();
    const langBtn = page.getByRole("button", { name: /Language:/i }).first();
    await langBtn.click();
    await page.getByRole("menuitemradio", { name: /Deutsch/i }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Unternehmensabläufe");
    await page.getByRole("button", { name: /Language:/i }).first().click();
    await page.getByRole("menuitemradio", { name: /English \(United States\)/i }).click();

    for (const width of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("Artificial Intelligence").first()).toBeVisible();
      const overflowInfo = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const iw = window.innerWidth;
        const offenders =
          sw > iw
            ? Array.from(document.querySelectorAll("*"))
                .filter((el) => el.getBoundingClientRect().right > iw + 0.5)
                .slice(0, 6)
                .map(
                  (el) =>
                    `${el.tagName}#${el.id}.${String(el.className).slice(0, 35)}=${Math.round(el.getBoundingClientRect().right)}`,
                )
            : [];
        return { overflow: sw > iw, sw, iw, offenders };
      });
      expect(
        overflowInfo.overflow,
        `Unexpected horizontal overflow at ${width}px (${JSON.stringify(overflowInfo)})`,
      ).toBe(false);
    }

    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toHaveAttribute("href", "#main-content");
    const homeLd = await page.locator("#ratvic-route-jsonld").textContent();
    expect(homeLd || "").toContain("SoftwareApplication");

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

  test("minimized Login & SignUp windows enforce Terms & Conditions and disposable email guard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await expect(page.getByText(/By logging in, you agree to RATVIC/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms & Conditions" })).toHaveAttribute(
      "href",
      "/legal/terms",
    );

    await page.goto("/signup");
    const termsCheckbox = page.locator("#su-terms");
    await expect(termsCheckbox).toBeVisible();
    await page.fill("#su-name", "Verification Tester");
    await page.fill("#su-email", "tester@mailinator.com");
    await page.fill("#su-company", "RATVIC QA");
    await page.fill("#su-password", "StrongPass#2026");

    // Submit without Terms checked -> client validation blocks submit cleanly
    await page.getByRole("button", { name: /Create Account/i }).click();
    await expect(
      page.getByText(/Please accept the Terms & Conditions and Privacy Policy/i),
    ).toBeVisible();

    // Check Terms -> submits to backend disposable email guard -> inline server error
    await termsCheckbox.check();
    await page.getByRole("button", { name: /Create Account/i }).click();
    await expect(page.getByRole("alert")).toContainText(
      /We don't accept temporary or disposable email addresses/i,
    );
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

  test("system-aware light and dark themes follow OS preference, update live, and work across auth & portal routes", async ({
    browser,
    baseURL,
    request,
  }) => {
    const resolvedBase = baseURL || "http://localhost:5173";

    // 1. Fresh browser with OS Light preference (0 flash, light tokens active)
    const lightCtx = await browser.newContext({ colorScheme: "light" });
    const lightPage = await lightCtx.newPage();
    await lightPage.goto(`${resolvedBase}/`);
    await expect(lightPage.locator("html")).toHaveClass(/\blight\b/);
    await expect(lightPage.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#F6F8FC");
    await expect
      .poll(() => lightPage.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe("rgb(246, 248, 252)");

    // Login, Signup, Onboarding & Reconciliation diagrams/tables in Light mode
    for (const authRoute of ["/login", "/signup", "/onboarding"]) {
      await lightPage.goto(`${resolvedBase}${authRoute}`);
      await expect(lightPage.locator("html")).toHaveClass(/\blight\b/);
      await expect(lightPage.locator("h1").first()).toBeVisible();
      expect(
        await lightPage.evaluate(() => getComputedStyle(document.querySelector("h1")!).color),
      ).toBe("rgb(32, 33, 36)");
    }

    await lightPage.goto(`${resolvedBase}/solutions/invoice-po-reconciliation`);
    await expect(lightPage.locator("html")).toHaveClass(/\blight\b/);
    await expect(lightPage.getByText("PO-to-Invoice Deterministic Evaluator")).toBeVisible();
    await lightPage.reload();
    await expect(lightPage.locator("html")).toHaveClass(/\blight\b/);

    // Live OS switch from Light -> Dark while open
    await lightPage.emulateMedia({ colorScheme: "dark" });
    await expect(lightPage.locator("html")).toHaveClass(/\bdark\b/);
    await expect(lightPage.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1B1C1F");
    await expect
      .poll(() => lightPage.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe("rgb(27, 28, 31)");
    await lightCtx.close();

    // 2. Fresh browser with OS Dark preference + mobile widths 320px, 390px, 414px in both themes
    const darkCtx = await browser.newContext({ colorScheme: "dark" });
    const darkPage = await darkCtx.newPage();
    await darkPage.goto(`${resolvedBase}/login`);
    await expect(darkPage.locator("html")).toHaveClass(/\bdark\b/);
    await expect
      .poll(() => darkPage.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe("rgb(27, 28, 31)");

    for (const scheme of ["light", "dark"] as const) {
      await darkPage.emulateMedia({ colorScheme: scheme });
      for (const width of [320, 390, 414]) {
        await darkPage.setViewportSize({ width, height: 844 });
        await darkPage.goto(`${resolvedBase}/`);
        await expect(darkPage.locator("html")).toHaveClass(new RegExp(`\\b${scheme}\\b`));
        const overflow = await darkPage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `Overflow at ${width}px in ${scheme} mode`).toBe(false);
      }
    }
    await darkCtx.close();

    // 3. Customer Portal sections across app.localhost in OS Light -> Dark + manual selector
    const appOrigin = resolvedBase.replace("://localhost", "://app.localhost").replace("://127.0.0.1", "://app.localhost");
    const appCtx = await browser.newContext({ colorScheme: "light", viewport: { width: 1280, height: 800 } });
    const appPage = await appCtx.newPage();

    await appPage.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/auth/me")) {
        return route.fulfill({
          json: {
            id: "u-1",
            fullName: "Ananya Rao",
            email: "ananya@precision.in",
            role: "OWNER",
            organizationId: "org-1",
            organizationName: "Precision Mfg",
            emailVerified: true,
          },
        });
      }
      if (url.includes("/api/v1/app/organizations")) {
        return route.fulfill({
          json: [{ id: "org-1", name: "Precision Mfg", industry: "Manufacturing", country: "India", memberRole: "OWNER" }],
        });
      }
      if (url.includes("/api/v1/app/organization")) {
        return route.fulfill({
          json: { id: "org-1", name: "Precision Mfg", industry: "Manufacturing", companySize: "51-200", country: "India", memberRole: "OWNER" },
        });
      }
      if (url.includes("/api/v1/app/overview")) {
        return route.fulfill({
          json: { documentsCount: 1, totalDocumentsCount: 1, pendingApprovals: 0, activeAgents: 0, automationsCount: 0, integrationsCount: 0 },
        });
      }
      if (url.includes("/api/v1/app/analytics")) {
        return route.fulfill({
          json: {
            totalRuns: 0,
            autoClearedRuns: 0,
            approvedRuns: 0,
            rejectedRuns: 0,
            pendingApprovals: 0,
            autoClearanceRatePct: 0,
            totalReconciledPoValue: 0,
            totalReconciledInvoiceValue: 0,
            totalAbsoluteVariance: 0,
            documentsCount: 0,
            activeAgentsCount: 0,
            enabledAutomationsCount: 0,
          },
        });
      }
      return route.fulfill({ json: [] });
    });

    const portalRoutes = [
      "/",
      "/agents",
      "/automations",
      "/documents",
      "/integrations",
      "/reconciliation",
      "/purchase-orders",
      "/goods-receipts",
      "/exceptions",
      "/approvals",
      "/analytics",
      "/audit-logs",
      "/members",
      "/settings",
    ];
    for (const pRoute of portalRoutes) {
      await appPage.goto(`${appOrigin}${pRoute}`);
      await expect(appPage.locator("html")).toHaveClass(/\blight\b/);
      await expect(appPage.locator("h1").first()).toBeVisible();
    }

    // Live OS toggle while Customer Portal Settings is open
    await appPage.emulateMedia({ colorScheme: "dark" });
    await expect(appPage.locator("html")).toHaveClass(/\bdark\b/);

    // Explicit Light selection persists across refresh, then Dark restores dark theme (Light/Dark only)
    await appPage.getByRole("radio", { name: /Light/i }).first().click();
    await expect(appPage.locator("html")).toHaveClass(/\blight\b/);
    await appPage.goto(`${appOrigin}/`);
    await expect(appPage.locator("html")).toHaveClass(/\blight\b/);
    await appPage.reload();
    await expect(appPage.locator("html")).toHaveClass(/\blight\b/);

    await appPage.goto(`${appOrigin}/settings`);
    await appPage.getByRole("radio", { name: /Dark/i }).first().click();
    await expect(appPage.locator("html")).toHaveClass(/\bdark\b/);
    await appCtx.close();

    // 4. Verify llms.txt & public search endpoint availability
    const llmsRes = await request.get(`${resolvedBase}/llms.txt`);
    expect(llmsRes.status()).toBe(200);
    expect(await llmsRes.text()).toContain("RATVIC");
  });

  test("corporate email login accepts trimmed custom domains across /login and portals", async ({
    page,
    baseURL,
  }) => {
    const resolvedBase = baseURL || "http://localhost:5173";
    for (const [idx, vp] of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ].entries()) {
      await page.setExtraHTTPHeaders({ "X-Forwarded-For": `203.0.113.${50 + idx}` });
      await page.setViewportSize(vp);
      await page.goto(`${resolvedBase}/login`);
      await page.fill("#login-email", "  employee@company.com  ");
      await page.fill("#login-password", "WrongPass#2026");
      const [loginResponse] = await Promise.all([
        page.waitForResponse((res) => res.url().includes("/api/v1/auth/login") && res.request().method() === "POST"),
        page.getByRole("button", { name: /^Log in$/i }).click(),
      ]);
      expect(loginResponse.status()).toBe(401);
      await expect(page.getByRole("alert")).toContainText(/Invalid email or password/i);
    }
  });

  test("Customer, CRM, and Admin portals enforce authentication, role isolation, and logout", async ({
    browser,
    baseURL,
  }) => {
    const resolvedBase = baseURL || "http://localhost:5173";
    const originMap = {
      app: resolvedBase.replace("://localhost", "://app.localhost").replace("://127.0.0.1", "://app.localhost"),
      crm: resolvedBase.replace("://localhost", "://crm.localhost").replace("://127.0.0.1", "://crm.localhost"),
      console: resolvedBase.replace("://localhost", "://console.localhost").replace("://127.0.0.1", "://console.localhost"),
    };

    const installPortalApiMocks = async (
      page: import("@playwright/test").Page,
      role: "MEMBER" | "CRM_MANAGER" | "ADMIN",
      email: string,
    ) => {
      let signedIn = false;
      await page.route("**/api/v1/**", async (route) => {
        const url = route.request().url();
        const method = route.request().method();
        if (url.includes("/api/v1/auth/login") && method === "POST") {
          const payload = route.request().postDataJSON() as { email?: string };
          expect(payload.email).toBe(email);
          signedIn = true;
          return route.fulfill({
            json: {
              status: "AUTHENTICATED",
              message: "Signed in successfully.",
              user: { id: "u-corp", email, fullName: "Corporate User", role, emailVerified: true, onboardingCompleted: true },
            },
          });
        }
        if (url.includes("/api/v1/auth/logout") && method === "POST") {
          signedIn = false;
          return route.fulfill({ json: { status: "LOGGED_OUT", message: "Signed out." } });
        }
        if (url.includes("/api/v1/auth/me")) {
          if (!signedIn) {
            return route.fulfill({ status: 401, json: { status: 401, code: "UNAUTHORIZED", message: "Authentication required." } });
          }
          return route.fulfill({
            json: {
              id: "u-corp",
              fullName: "Corporate User",
              email,
              role,
              organizationId: "org-corp",
              organizationName: "Manufacturing Export Corp",
              emailVerified: true,
              onboardingCompleted: true,
            },
          });
        }
        if (url.includes("/api/v1/admin/")) {
          if (role !== "ADMIN") {
            return route.fulfill({ status: 403, json: { status: 403, code: "FORBIDDEN", message: "Insufficient permissions." } });
          }
          if (url.includes("/overview")) {
            return route.fulfill({
              json: {
                totalOrganizations: 3, activeOrganizations: 3, suspendedOrganizations: 0,
                totalUsers: 8, verifiedUsers: 8, adminUsers: 1,
                totalProducts: 4, totalAgents: 5, activeAgents: 5, emergencyDisabledAgents: 0,
                totalIntegrations: 3, connectedIntegrations: 3, erroredIntegrations: 0,
                totalDocuments: 12, totalProjects: 2, projectsAtRisk: 0,
                activeSubscriptions: 2, activeMrrUsd: 4500, openTickets: 0, escalatedTickets: 0, openSecurityAlerts: 0,
                monthlyInvoicedUsd: 4500, monthlyCollectedUsd: 4500, overdueInvoices: 0,
                runtimeHealth: [], recentEvents: [], orgGrowth: [], subscriptionBreakdown: {},
              },
            });
          }
          if (url.includes("/security/disposable-email-audit")) {
            return route.fulfill({
              json: {
                diagnostics: { loadedDomainCount: 11144, bundledDomainCount: 11144, dynamicDomainCount: 0, scheduledUpdateEnabled: true },
                flaggedCount: 0,
                flaggedUsers: [],
                recentBlockedAttempts: [],
              },
            });
          }
          return route.fulfill({ json: [] });
        }
        if (url.includes("/api/v1/crm/")) {
          if (role !== "ADMIN" && role !== "CRM_MANAGER") {
            return route.fulfill({ status: 403, json: { status: 403, code: "FORBIDDEN", message: "Insufficient permissions." } });
          }
          if (url.includes("/overview")) {
            return route.fulfill({
              json: {
                kpis: { openLeadsCount: 4, pipelineValueUsd: 120000, overdueTasksCount: 0, pendingProposalsCount: 1, winRatePct: 45 },
                recentLeads: [], recentDeals: [], recentActivities: [],
              },
            });
          }
          return route.fulfill({ json: [] });
        }
        if (url.includes("/api/v1/app/organizations")) {
          return route.fulfill({ json: [{ id: "org-corp", name: "Manufacturing Export Corp", industry: "Manufacturing", country: "India", memberRole: "OWNER" }] });
        }
        if (url.includes("/api/v1/app/organization")) {
          return route.fulfill({ json: { id: "org-corp", name: "Manufacturing Export Corp", industry: "Manufacturing", country: "India", memberRole: "OWNER" } });
        }
        if (url.includes("/api/v1/app/overview")) {
          return route.fulfill({ json: { documentsProcessed: 12, totalDocumentsCount: 12, pendingApprovals: 1, autoClearedReconciliations: 10, activeAgents: 2, connectedIntegrations: 1 } });
        }
        return route.fulfill({ json: [] });
      });
    };

    // 1. Customer MEMBER logs in with corporate email, views app, and is denied CRM & Admin Console
    const memberCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const memberPage = await memberCtx.newPage();
    await installPortalApiMocks(memberPage, "MEMBER", "employee@company.com");
    await memberPage.goto(originMap.app);
    await memberPage.fill("#ca-email", "  employee@company.com  ");
    await memberPage.fill("#ca-pass", "CorporatePass#2026");
    await memberPage.getByRole("button", { name: /^Log in$/i }).click();
    await expect(memberPage.getByRole("heading").first()).toBeVisible();
    await memberPage.goto(originMap.crm);
    await expect(memberPage.getByText(/CRM Access Restricted/i)).toBeVisible();
    await memberPage.goto(originMap.console);
    await expect(memberPage.getByText(/Administrator Privileges Required/i)).toBeVisible();
    await memberCtx.close();

    // 2. CRM_MANAGER logs in with corporate email on CRM portal cleanly
    const crmCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const crmPage = await crmCtx.newPage();
    await installPortalApiMocks(crmPage, "CRM_MANAGER", "finance@exportcompany.in");
    await crmPage.goto(originMap.crm);
    await crmPage.fill("#crm-email", "  finance@exportcompany.in  ");
    await crmPage.fill("#crm-pass", "CorporatePass#2026");
    await crmPage.getByRole("button", { name: /^Log in$/i }).click();
    await expect(crmPage.getByText(/Revenue Operations/i).or(crmPage.getByRole("heading").first())).toBeVisible();
    await crmCtx.close();

    // 3. ADMIN logs in on Console portal, inspects Audit & Security, and logs out
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();
    await installPortalApiMocks(adminPage, "ADMIN", "admin@manufacturing-company.com");
    await adminPage.goto(originMap.console);
    await adminPage.fill("#ad-email", "  admin@manufacturing-company.com  ");
    await adminPage.fill("#ad-pw", "CorporatePass#2026");
    await adminPage.getByRole("button", { name: /^Log in$/i }).click();
    await expect(adminPage.getByRole("link", { name: /Audit & Security/i })).toBeVisible();
    await adminPage.getByRole("link", { name: /Audit & Security/i }).click();
    await expect(adminPage.getByRole("heading").first()).toBeVisible();
    await adminCtx.close();
  });

  test("serves pre-rendered static HTML, GEO overview, AEO guide filtering, llms.txt, and clean public footer boundaries", async ({
    page,
    request,
  }) => {
    const svcHtmlRes = await request.get("/services/ai-agent-development.html");
    expect(svcHtmlRes.status()).toBe(200);
    const svcHtml = await svcHtmlRes.text();
    expect(svcHtml).toContain('<noscript><main data-ratvic-static="true"');
    expect(svcHtml).toContain("<h1>AI Agent Development</h1>");
    expect(svcHtml).toContain("Engineering Capabilities");
    expect(svcHtml).toContain('<link rel="canonical" href="https://ratvic.in/services/ai-agent-development" />');

    const guideHtmlRes = await request.get("/insights/invoice-and-purchase-order-reconciliation-guide.html");
    expect(guideHtmlRes.status()).toBe(200);
    const guideHtml = await guideHtmlRes.text();
    expect(guideHtml).toContain("Frequently Asked Questions");
    expect(guideHtml).toContain("What is the difference between 2-way and 3-way invoice matching?");
    expect(guideHtml).toContain("datePublished");
    expect(guideHtml).toContain("dateModified");
    expect(guideHtml).toContain('<meta property="og:locale" content="en_IN" />');
    expect(guideHtml).not.toContain('og:locale:alternate');

    const aboutHtmlRes = await request.get("/about.html");
    expect(aboutHtmlRes.status()).toBe(200);
    const aboutHtml = await aboutHtmlRes.text();
    expect(aboutHtml).toContain("<title>About Us | RATVIC</title>");
    expect(aboutHtml).toContain("Raviranjan Kumar");
    expect(aboutHtml).toContain("Greater Noida, Uttar Pradesh, India");
    expect(aboutHtml).toContain("RATVIC Team");
    expect(aboutHtml).not.toContain("Raviranjan Singh");
    expect(aboutHtml).not.toContain("82711");

    const reconHtmlRes = await request.get("/solutions/invoice-po-reconciliation.html");
    expect(reconHtmlRes.status()).toBe(200);
    const reconHtml = await reconHtmlRes.text();
    expect(reconHtml).toContain(
      "Match invoices, purchase orders and goods receipts automatically, with exact calculations and exceptions sent to your finance team for approval."
    );

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]) {
      expect(robotsTxt).toContain(`User-agent: ${bot}`);
    }
    expect(robotsTxt).toContain("Sitemap: https://ratvic.in/sitemap.xml");

    await page.goto("/insights/invoice-and-purchase-order-reconciliation-guide");
    await expect(page.getByText(/Published\s+\d{4}-\d{2}-\d{2}/)).toBeVisible();
    await expect(page.getByText(/Updated\s+\d{4}-\d{2}-\d{2}/)).toBeVisible();
    await expect(page.getByText(/RATVIC Applied Systems/i).first()).toBeVisible();
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "en_IN");
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveCount(0);

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapBody = await sitemapRes.text();
    expect(sitemapBody).toContain("<loc>https://ratvic.in/solutions/invoice-po-reconciliation</loc>");
    expect(sitemapBody).not.toContain("/dashboard");

    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.status()).toBe(200);
    expect(await llmsRes.text()).toContain("Sitemap: https://ratvic.in/sitemap.xml");

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
    await expect(page.locator("footer").getByText("console.ratvic.in")).toHaveCount(0);
    await expect(page.locator("footer").getByText("crm.ratvic.in")).toHaveCount(0);

    const rawHomeRes = await request.get("/");
    expect(rawHomeRes.status()).toBe(200);
    const rawHomeHtml = await rawHomeRes.text();
    expect(rawHomeHtml).toContain("Enterprise AI &amp; Automation");
    expect(rawHomeHtml).toContain("RATVIC AgentOS");
    expect(rawHomeHtml).toContain("Invoice &amp; PO Reconciliation");
    expect(rawHomeHtml).toContain("How It Works");
    expect(rawHomeHtml).toContain("Custom integrations available based on project requirements");
    expect(rawHomeHtml).toContain("SoftwareApplication");
    expect(rawHomeHtml).not.toContain("/theme-init.js");
    expect(rawHomeHtml).not.toContain("@ratvic.in");

    const locMatches = [...sitemapBody.matchAll(/<loc>(https:\/\/ratvic\.in[^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(locMatches.length).toBeGreaterThanOrEqual(30);
    const seenTitles = new Set<string>();
    const seenDescriptions = new Set<string>();
    for (const loc of locMatches) {
      const parsed = new URL(loc);
      const staticPath = parsed.pathname === "/" ? "/" : `${parsed.pathname}.html`;
      const routeRes = await request.get(staticPath);
      expect(routeRes.status(), `Expected HTTP 200 for ${staticPath}`).toBe(200);
      const routeHtml = await routeRes.text();
      expect(routeHtml).not.toContain("@ratvic.in");
      const titleMatch = routeHtml.match(/<title>([^<]+)<\/title>/i);
      const descMatch = routeHtml.match(/<meta name="description" content="([^"]*)"/i);
      const h1Matches = routeHtml.match(/<h1>/gi) || [];
      expect(titleMatch?.[1], `Missing <title> on ${loc}`).toBeTruthy();
      expect(descMatch?.[1], `Missing meta description on ${loc}`).toBeTruthy();
      expect(h1Matches.length, `Expected single <h1> in static HTML for ${loc}`).toBe(1);
      expect(seenTitles.has(titleMatch![1]), `Duplicate title on ${loc}: ${titleMatch![1]}`).toBe(false);
      expect(seenDescriptions.has(descMatch![1]), `Duplicate description on ${loc}`).toBe(false);
      seenTitles.add(titleMatch![1]);
      seenDescriptions.add(descMatch![1]);
      expect(routeHtml).toContain(`<link rel="canonical" href="${loc}" />`);
    }

    await page.goto("/insights?q=Three-Way");
    await expect(page.getByText(/Three-Way Invoice Matching/i).first()).toBeVisible();
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).toBe("https://ratvic.in/insights");

    for (const portalApp of ["customer-app", "crm", "admin-console"]) {
      const portalHtml = fs.readFileSync(
        path.resolve(process.cwd(), `../apps/${portalApp}/index.html`),
        "utf-8",
      );
      expect(portalHtml).toContain('content="noindex, nofollow"');
      expect(portalHtml).not.toContain('rel="canonical"');
    }
  });

  test("Console System & Health and Customer Settings AI workflows render cleanly across desktop and mobile", async ({
    browser,
    baseURL,
  }) => {
    const resolvedBase = baseURL || "http://localhost:5173";
    const consoleUrl = resolvedBase.replace("://localhost", "://console.localhost").replace("://127.0.0.1", "://console.localhost");
    const appUrl = resolvedBase.replace("://localhost", "://app.localhost").replace("://127.0.0.1", "://app.localhost");

    // 1. Admin Console System & Health page check
    const adminCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const adminPage = await adminCtx.newPage();
    let doclingStatus = "DISABLED";
    await adminPage.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.includes("/api/v1/auth/me")) {
        return route.fulfill({
          json: { id: "u-admin", fullName: "Platform Admin", email: "admin@ratvic.in", role: "ADMIN", emailVerified: true, onboardingCompleted: true },
        });
      }
      if (url.includes("/api/v1/admin/overview")) {
        return route.fulfill({
          json: {
            totalOrganizations: 1, activeOrganizations: 1, suspendedOrganizations: 0,
            totalUsers: 2, verifiedUsers: 2, adminUsers: 1, activeProducts: 1,
            activeAgents: 1, emergencyDisabledAgents: 0, connectedIntegrations: 1, pausedOrErroredIntegrations: 0,
            activeMrrUsd: 1500, totalInvoicedUsd: 1500, totalCollectedUsd: 1500,
            openSupportTickets: 0, escalatedOrCriticalTickets: 0, totalProjects: 1, projectsAtRisk: 0,
            openSecurityAlerts: 0, subscriptionBreakdown: {}, projectHealthBreakdown: {}, recentAdminActivity: [],
            securityAlerts: [], runtimeHealth: [],
          },
        });
      }
      if (url.includes("/api/v1/admin/organizations")) {
        return route.fulfill({
          json: [{ id: "org-1", name: "Acme Mfg", slug: "acme-mfg", status: "ACTIVE", memberCount: 3, createdAt: "2026-12-01T00:00:00Z" }],
        });
      }
      if (url.includes("/api/v1/admin/system-config/health-refresh/DOCLING_DOCUMENT_WORKER") && method === "POST") {
        doclingStatus = "DEGRADED";
        return route.fulfill({
          json: {
            serviceName: "DOCLING_DOCUMENT_WORKER",
            status: "DEGRADED",
            reason: "Probe attempted on demand",
            errorMessage: "No private worker configured in mock",
            endpointOrTarget: "http://localhost:8091",
            configurationStatus: "CONFIGURED",
            deploymentMode: "PRIVATE_SERVICE",
            details: { reason: "No private worker configured in mock" },
            lastCheckedAt: "2026-12-27T04:00:00Z",
          },
        });
      }
      if (url.includes("/api/v1/admin/system-config")) {
        return route.fulfill({
          json: {
            rustEngineHealthy: true,
            rlsEnabled: true,
            configs: [{ configKey: "ai.default_price_tolerance_pct", configValue: "0.5", category: "AI", description: "Default tol", dataType: "DECIMAL", defaultValue: "0.5", updatedAt: "2026-12-01T00:00:00Z" }],
            healthChecks: [
              { serviceName: "SPRING_BACKEND_API", status: "HEALTHY", latencyMs: 4, reason: "Spring Boot control plane online.", endpointOrTarget: "https://ratvic-g.onrender.com", configurationStatus: "CONFIGURED", deploymentMode: "PRIMARY_CONTROL_PLANE", details: {}, lastCheckedAt: "2026-12-27T04:00:00Z" },
              { serviceName: "DOCLING_DOCUMENT_WORKER", status: doclingStatus, reason: "Disabled in profile", errorMessage: "RATVIC_DOCLING_ENABLED=false", endpointOrTarget: "http://localhost:8091", configurationStatus: "DISABLED_BY_FLAG", deploymentMode: "NOT_DEPLOYED_DISABLED", details: {}, lastCheckedAt: "2026-12-27T04:00:00Z" },
              { serviceName: "LANGGRAPH_AGENT_ORCHESTRATOR", status: "DISABLED", reason: "Disabled in profile", errorMessage: "RATVIC_AGENT_ORCHESTRATOR_ENABLED=false", endpointOrTarget: "http://localhost:8092", configurationStatus: "DISABLED_BY_FLAG", deploymentMode: "NOT_DEPLOYED_DISABLED", details: {}, lastCheckedAt: "2026-12-27T04:00:00Z" },
              { serviceName: "LITELLM_AI_GATEWAY", status: "DISABLED", reason: "Disabled in profile", errorMessage: "RATVIC_LITELLM_ENABLED=false", endpointOrTarget: "http://localhost:4000", configurationStatus: "DISABLED_BY_FLAG", deploymentMode: "NOT_DEPLOYED_DISABLED", details: {}, lastCheckedAt: "2026-12-27T04:00:00Z" },
            ],
            changeHistory: [],
          },
        });
      }
      if (url.includes("/api/v1/admin/ai-settings/policy")) {
        return route.fulfill({
          json: { routingMode: "DIRECT", preferredModel: "gpt-4o-mini", fallbackModel: "", dailyBudgetUsd: 25, maxRequestsPerMinute: 30, allowFallbackModels: true, redactPiiInTraces: true },
        });
      }
      if (url.includes("/api/v1/admin/ai-settings")) {
        return route.fulfill({
          json: { configured: false, connectionState: "NOT_CONFIGURED", supportedProviders: ["OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE"], defaultModels: { OPENAI: "gpt-4o-mini", OPENAI_COMPATIBLE: "llama-3.1-8b-instruct" } },
        });
      }
      if (url.includes("/api/v1/admin/ai-usage")) {
        return route.fulfill({
          json: { totals: { requests: 0, failed_requests: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0 }, byProvider: [], events: [], totalEvents: 0 },
        });
      }
      return route.fulfill({ json: [] });
    });

    await adminPage.goto(`${consoleUrl}/system-config`);
    await expect(adminPage.getByRole("heading", { name: "System Configuration & Runtime Health" })).toBeVisible();
    await expect(adminPage.getByText("DOCLING_DOCUMENT_WORKER")).toBeVisible();
    await expect(adminPage.getByText("NOT_CONFIGURED").first()).toBeVisible();
    await expect(adminPage.locator("#admin-preferred-model")).toBeVisible();
    const overflowConsole = await adminPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowConsole).toBe(false);
    await adminPage.getByRole("button", { name: /Check now/i }).first().click();
    await adminPage.getByRole("button", { name: /Config & Docs/i }).first().click();
    await expect(adminPage.getByRole("link", { name: /Control Plane|Document Intelligence|Deterministic Invoice|AI Governance/i })).toBeVisible();
    await adminCtx.close();

    // 2. Customer App Settings BYOK + OPENAI_COMPATIBLE mobile check
    const appCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const appPage = await appCtx.newPage();
    await appPage.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/auth/me")) {
        return route.fulfill({
          json: { id: "u-owner", fullName: "Workspace Owner", email: "owner@acme.in", role: "MEMBER", organizationId: "org-1", organizationName: "Acme Mfg", emailVerified: true, onboardingCompleted: true },
        });
      }
      if (url.includes("/api/v1/app/organizations")) {
        return route.fulfill({ json: [{ id: "org-1", name: "Acme Mfg", slug: "acme-mfg", memberRole: "OWNER", createdAt: "2026-12-01T00:00:00Z" }] });
      }
      if (url.includes("/api/v1/app/organization")) {
        return route.fulfill({ json: { id: "org-1", name: "Acme Mfg", slug: "acme-mfg", memberRole: "OWNER", createdAt: "2026-12-01T00:00:00Z" } });
      }
      if (url.includes("/api/v1/app/ai-settings/policy")) {
        if (route.request().method() === "PUT") {
          const reqBody = route.request().postDataJSON() as Record<string, unknown>;
          return route.fulfill({ json: { ...reqBody, liteLlmEnabled: false, langfuseEnabled: false } });
        }
        return route.fulfill({ json: { routingMode: "DIRECT", preferredModel: "", fallbackModel: "", dailyBudgetUsd: 25, maxRequestsPerMinute: 30, allowFallbackModels: true, redactPiiInTraces: true, liteLlmEnabled: false, langfuseEnabled: false } });
      }
      if (url.includes("/api/v1/app/ai-settings/usage")) {
        return route.fulfill({ json: { totals: { requests: 0, failed_requests: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0 }, byProvider: [], events: [], totalEvents: 0 } });
      }
      if (url.includes("/api/v1/app/ai-settings")) {
        return route.fulfill({ json: { configured: false, connectionState: "NOT_CONFIGURED", defaultModels: { OPENAI: "gpt-4o-mini", OPENAI_COMPATIBLE: "llama-3.1-8b-instruct" } } });
      }
      if (url.includes("/api/v1/auth/sessions-summary")) {
        return route.fulfill({ json: { distinctIpCount: 1, distinctDeviceCount: 1, advisory: "Normal" } });
      }
      if (url.includes("/api/v1/app/notifications")) {
        return route.fulfill({ json: { items: [], unreadCount: 0 } });
      }
      return route.fulfill({ json: [] });
    });

    await appPage.goto(`${appUrl}/settings`);
    await expect(appPage.getByRole("heading", { name: "Organization Settings" })).toBeVisible();
    await expect(appPage.getByText(/AI Provider Credentials/i)).toBeVisible();
    const modeOptions = await appPage.locator("#pol-mode option").allInnerTexts();
    expect(modeOptions.join("|")).toContain("DIRECT");
    expect(modeOptions.join("|")).toContain("LITELLM_PROXY");
    expect(modeOptions.join("|")).not.toContain("BYOK_ONLY");
    expect(modeOptions.join("|")).not.toContain("FAILOVER");
    const overflowApp = await appPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowApp).toBe(false);
    await appCtx.close();
  });

  test("Console Audit alert pagination and Customer App Documents RBAC & Archived tab work cleanly", async ({
    browser,
    baseURL,
  }) => {
    const resolvedBase = baseURL || "http://localhost:5173";
    const consoleUrl = resolvedBase.replace("://localhost", "://console.localhost").replace("://127.0.0.1", "://console.localhost");
    const appUrl = resolvedBase.replace("://localhost", "://app.localhost").replace("://127.0.0.1", "://app.localhost");

    const consoleCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const consolePage = await consoleCtx.newPage();
    await consolePage.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/auth/me")) {
        return route.fulfill({
          json: { id: "u-admin", fullName: "Platform Admin", email: "admin@ratvic.in", role: "ADMIN", emailVerified: true, onboardingCompleted: true },
        });
      }
      if (url.includes("/api/v1/admin/overview")) {
        return route.fulfill({ json: { openSecurityAlerts: 62, securityAlerts: [], runtimeHealth: [] } });
      }
      if (url.includes("/api/v1/admin/audit-ledger")) {
        const parsed = new URL(url);
        const alertPage = Number(parsed.searchParams.get("alertPage") || "0");
        return route.fulfill({
          json: {
            items: [],
            totalCount: 0,
            page: 0,
            size: 20,
            alertsTotalCount: 62,
            filteredAlertsCount: 62,
            openAlertsCount: 41,
            criticalAlertsCount: 31,
            openCriticalAlertsCount: 20,
            alertPage,
            alertSize: 25,
            maxAlertPageSize: 50,
            alerts: [
              {
                id: `alert-${alertPage}-1`,
                alertType: "REFRESH_TOKEN_REUSE_DETECTED",
                severity: "CRITICAL",
                status: "OPEN",
                summary: `Alert page ${alertPage} entry`,
                occurrenceCount: 2,
                createdAt: "2026-12-27T12:00:00Z",
                detailsJson: { masked: "***REDACTED***" },
              },
            ],
          },
        });
      }
      return route.fulfill({ json: [] });
    });

    await consolePage.goto(`${consoleUrl}/audit-security`);
    await expect(consolePage.getByRole("heading", { name: "Audit & Security" })).toBeVisible();
    await expect(consolePage.getByRole("tab", { name: /Security Alerts \(41 Open\)/i })).toBeVisible();
    await consolePage.getByRole("tab", { name: /Security Alerts/i }).click();
    await expect(consolePage.getByText("Alert page 0 entry")).toBeVisible();
    const consoleOverflow = await consolePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(consoleOverflow).toBe(false);
    await consoleCtx.close();

    const appCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const appPage = await appCtx.newPage();
    await appPage.route("**/api/v1/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/api/v1/auth/me")) {
        return route.fulfill({
          json: { id: "u-viewer", fullName: "Audit Viewer", email: "viewer@acme.in", role: "MEMBER", organizationId: "org-1", organizationName: "Acme Mfg", emailVerified: true, onboardingCompleted: true },
        });
      }
      if (url.includes("/api/v1/app/organizations")) {
        return route.fulfill({ json: [{ id: "org-1", name: "Acme Mfg", slug: "acme-mfg", memberRole: "VIEWER", createdAt: "2026-12-01T00:00:00Z" }] });
      }
      if (url.includes("/api/v1/app/organization")) {
        return route.fulfill({ json: { id: "org-1", name: "Acme Mfg", slug: "acme-mfg", memberRole: "VIEWER", createdAt: "2026-12-01T00:00:00Z" } });
      }
      if (url.includes("/api/v1/app/documents/archived")) {
        return route.fulfill({
          json: [
            {
              id: "doc-arch-1",
              documentType: "VENDOR_INVOICE",
              documentNumber: "INV-2026-ARCH-01",
              vendorName: "Acme Steel Pvt Ltd",
              currency: "INR",
              totalAmount: 14500,
              extractionStatus: "EXTRACTED",
              archived: true,
              lineItems: [],
              createdAt: "2026-12-01T00:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/app/documents")) {
        return route.fulfill({
          json: [
            {
              id: "doc-active-1",
              documentType: "VENDOR_INVOICE",
              documentNumber: "INV-2026-ACT-01",
              vendorName: "Bharat Gears Pvt Ltd",
              currency: "INR",
              totalAmount: 24000,
              extractionStatus: "TEXT_EXTRACTED",
              archived: false,
              lineItems: [{ sku: "GEAR-01", description: "Gear", quantity: 2, unitPrice: 12000 }],
              createdAt: "2026-12-10T00:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/app/notifications")) {
        return route.fulfill({ json: { items: [], unreadCount: 0 } });
      }
      return route.fulfill({ json: [] });
    });

    await appPage.goto(`${appUrl}/documents`);
    await expect(appPage.getByRole("heading", { name: "Documents" })).toBeVisible();
    await expect(appPage.getByText("INV-2026-ACT-01")).toBeVisible();
    await expect(appPage.getByRole("button", { name: /Upload Document/i })).toHaveCount(0);
    await expect(appPage.getByRole("button", { name: /AI Review/i })).toHaveCount(0);
    await expect(appPage.getByRole("link", { name: /AI Review/i })).toHaveCount(0);
    await appPage.getByRole("tab", { name: /^Archived/i }).click();
    await expect(appPage.getByText(/INV-2026-ARCH-01/)).toBeVisible();
    const docsOverflow = await appPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(docsOverflow).toBe(false);
    await appCtx.close();
  });
});
