import { test, expect } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/services",
  "/services/ai-agent-development",
  "/services/business-process-automation",
  "/services/ai-integration",
  "/services/software-engineering",
  "/services/document-intelligence",
  "/services/ai-governance-operations",
  "/solutions",
  "/solutions/invoice-po-reconciliation",
  "/industries",
  "/industries/manufacturing",
  "/industries/export-supply-chain",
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
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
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
    await expect(page.getByText("PO-to-Invoice Deterministic Evaluator")).toBeVisible();
    await page.getByRole("button", { name: "Exact 3-Way Match" }).click();
    await expect(page.getByText("AUTO_APPROVE")).toBeVisible();
    await page.getByRole("button", { name: "Unapproved Surcharge Line" }).click();
    await expect(page.getByText("HOLD_FOR_HUMAN_APPROVAL")).toBeVisible();
  });

  test("insights category filter updates visible articles", async ({ page }) => {
    await page.goto("/insights");
    await page.getByRole("button", { name: "Security" }).click();
    await expect(page.getByText("Implementing Rotating Refresh Token Families")).toBeVisible();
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
});
