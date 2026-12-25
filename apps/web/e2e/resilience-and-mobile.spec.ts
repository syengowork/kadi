import { expect, test } from "@playwright/test";

test.describe("Rendering Resilience, 2D Fallback, Reduced Motion & 375px Mobile QA", () => {
  test("survives WebGL context loss or switches smoothly between 3D and playable 2D Table Mode", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/table", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await page.getByRole("button", { name: "Deal Match" }).click();
    await expect(
      page.getByRole("button", { name: /^Draw (Card|\+\d+)$/ })
    ).toBeVisible();

    await page.getByRole("button", { name: "Settings and diagnostics" }).click();
    const is3D = await page.getByRole("button", { name: /3D WebGL/i }).isVisible();

    if (is3D) {
      const perfToggle = page
        .locator("div", { hasText: /^3D Perf Monitor/ })
        .getByRole("button");
      await perfToggle.click();
      await page.keyboard.press("Escape");

      await expect(page.getByText("3D PERF MONITOR", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Test Loss", exact: true }).click();

      await expect(page.getByText("WEBGL CONTEXT PAUSED", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Play in 2D Mode", exact: true }).click();
    } else {
      await page.keyboard.press("Escape");
    }

    await expect(page.getByText("2D TABLE MODE", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Draw (Card|\+\d+)$/ })
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("respects prefers-reduced-motion OS preference", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/table", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await page.getByRole("button", { name: "Deal Match" }).click();

    await page.getByRole("button", { name: "Settings and diagnostics" }).click();
    await expect(page.getByRole("button", { name: /REDUCED/i })).toBeVisible();
  });

  test("maintains zero horizontal overflow and usable controls on 375px mobile portrait", async ({
    page
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/table", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Configure Kadi Table" })
    ).toBeVisible();

    const setupOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(setupOverflow).toBeLessThanOrEqual(2);

    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await page.getByRole("button", { name: "Deal Match" }).click();

    await expect(
      page.getByRole("button", { name: /^Draw (Card|\+\d+)$/ })
    ).toBeVisible();
    const arenaOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(arenaOverflow).toBeLessThanOrEqual(2);
    expect(pageErrors).toEqual([]);
  });
});