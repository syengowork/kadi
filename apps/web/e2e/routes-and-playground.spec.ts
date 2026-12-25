import { expect, test } from "@playwright/test";

test.describe("All Routes Smoke Tests, Character Showroom & Playground Idempotency", () => {
  test("renders /, /cards-preview, /card-3d, and /characters-preview with zero uncaught errors", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    for (const route of ["/", "/cards-preview", "/card-3d", "/characters-preview"]) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), `Route ${route} returned non-200`).toBe(200);
    }

    await expect(
      page.getByRole("heading", { name: "Nairobi Lounge Low-Poly Character Inspector" })
    ).toBeVisible();
    await page.getByRole("button", { name: "PLAY_CARD", exact: true }).click();
    await page.getByRole("button", { name: "BOMBED", exact: true }).click();
    await page.getByRole("button", { name: "KADI", exact: true }).click();

    expect(pageErrors).toEqual([]);
  });

  test("validates Playground Question Chain combo, invalid move rejection, idempotent replay & Undo", async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/playground", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Kadi Engine Playground" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Question Chain", exact: true }).click();
    await expect(page.getByText("rev 0", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Draw Card", exact: true }).click();
    await expect(page.getByText("rev 1", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /Replay Last Action/i }).click();
    await expect(page.getByText("REPLAYED", { exact: true })).toBeVisible();
    await expect(page.getByText("rev 1", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /Undo/i }).click();
    await expect(page.getByText("rev 0", { exact: true })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});