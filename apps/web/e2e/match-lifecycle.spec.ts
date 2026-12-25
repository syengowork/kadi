import { expect, test } from "@playwright/test";

test.describe("KADI Match Lifecycle, Rules Guide, Trace & Persistence", () => {
  test("completes Pre-Match Setup -> 6P Rules Check -> Deal -> Intro Skip -> Gameplay -> Trace Verify -> Rematch", async ({
    page
  }) => {
    test.setTimeout(120_000);

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/table", { waitUntil: "domcontentloaded" });

    // 1. Pre-Match Setup opens intentionally before any round deals
    await expect(
      page.getByRole("heading", { name: "Configure Kadi Table" })
    ).toBeVisible();

    // 2. Select 6P and confirm seat count updates
    await page.getByRole("button", { name: "6P", exact: true }).click();
    await expect(page.getByText(/6 Seats/i)).toBeVisible();

    // 3. Open Dynamic Rules Modal and verify Nairobi Street rules reflect live RulesConfig
    await page.getByRole("button", { name: /How to Play/i }).click();
    await expect(
      page.getByRole("heading", { name: "How to Play Kadi at This Table" })
    ).toBeVisible();
    await expect(page.getByText("Bomb ni Bomb", { exact: true })).toBeVisible();
    await expect(page.getByText("Special (2× A)", { exact: true })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("heading", { name: "How to Play Kadi at This Table" })
    ).toBeHidden();

    // 4. Pick 4P, Quick opener, and Deal Match
    await page.getByRole("button", { name: "4P", exact: true }).click();
    await page.getByRole("button", { name: "Quick", exact: true }).click();
    await page.getByRole("button", { name: "Deal Match" }).click();

    // 5. Intro overlay appears -> skip cleanly with Space
    await expect(page.getByRole("button", { name: /Skip Intro/i })).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Skip Intro/i })).toBeHidden();

    // 6. Active match HUD & Draw Card button are visible
    const drawBtn = page.getByRole("button", { name: /^Draw (Card|\+\d+)$/ });
    await expect(drawBtn).toBeVisible();

    // 7. Open Settings, toggle Direction Diagnostic ON, verify live Match Trace replay
    await page.getByRole("button", { name: "Settings and diagnostics" }).click();
    const dirToggle = page
      .locator("div", { hasText: /^Direction Diagnostic/ })
      .getByRole("button");
    await dirToggle.click();

    await expect(page.getByText("DIRECTION DIAGNOSTIC", { exact: true })).toBeVisible();
    await expect(page.getByText(/CLOCKWISE · \+1|COUNTER-CW · -1/)).toBeVisible();

    await page.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(page.getByText(/Verified \d+ actions · 0 drift/)).toBeVisible();

    await page.keyboard.press("Escape");

    // 8. Cycle Hand Sort via `S` shortcut & verify localStorage persistence
    await page.keyboard.press("s");
    const persistedRaw = await page.evaluate(() =>
      window.localStorage.getItem("kadi.arena.prefs.v1")
    );
    expect(persistedRaw).not.toBeNull();
    const persisted = JSON.parse(persistedRaw!) as {
      introSpeed: string;
      playerCount: number;
    };
    expect(persisted.introSpeed).toBe("QUICK");
    expect(persisted.playerCount).toBe(4);

    // 9. Trigger 3 consecutive rematches without uncaught errors
    const skipIntroBtn = page.getByRole("button", { name: /Skip Intro/i });
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole("button", { name: "Deal rematch" }).click();
      // Under Quick opener, intro may already transition to ACTIVE before click resolves
      if (await skipIntroBtn.isVisible()) {
        await page.keyboard.press("Space");
      }
      await expect(skipIntroBtn).toBeHidden();
      await expect(drawBtn).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });
});