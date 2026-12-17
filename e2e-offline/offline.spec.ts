import { expect, test } from "@playwright/test";

/**
 * Acceptance criterion 15: once the app is available in the browser, gameplay
 * works without internet. This test uses a production build so the service
 * worker is active. It starts a brand-new game while fully offline and plays
 * it through to the result page using the cached offline fallback shells.
 */
test("gameplay lengkap berjalan offline mulai dari dashboard hingga hasil", async ({
  page,
  context,
}) => {
  await page.goto("/dashboard", { waitUntil: "networkidle" });

  const serviceWorkerReady = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 5000);
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });
    }
    return Boolean(registration.active && navigator.serviceWorker.controller);
  });
  expect(serviceWorkerReady).toBe(true);

  await context.setOffline(true);

  // Navigate via full-page cached shell because RSC requests are unavailable.
  await page.getByRole("link", { name: "Mulai Permainan Baru", exact: true }).click();
  await page.waitForURL(/\/game\/setup/);
  await page.getByTestId("setup-question-seed-q-daud").waitFor();

  await page.getByTestId("round-count").click();
  await page.getByRole("option", { name: "1 ronde", exact: true }).click();
  await page.getByTestId("team-a-name").fill("Offline A");
  await page.getByTestId("team-b-name").fill("Offline B");
  await page.getByTestId("setup-question-seed-q-daud").click();
  await page.getByTestId("start-game").click();

  // The fallback shell is used for a freshly-created game id.
  await page.waitForURL(/\/game\/setup\/play\?id=/);
  await page.getByTestId("open-judge").click();
  await page.waitForURL(/\/game\/judge\/play\?id=/);
  await expect(page.getByTestId("current-question")).toContainText(
    "Sebutkan 1 kata kunci yang paling menggambarkan sosok Daud!",
  );
  await expect(page.getByTestId("answer-input")).toBeVisible();

  async function check(text: string) {
    await page.getByTestId("answer-input").fill(text);
    await page.getByTestId("check-answer").click();
    await page.getByTestId("confirm-answer").waitFor();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("check-answer")).toBeDisabled();
  }

  await check("Lawan Goliat");
  await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");
  await check("Gembala Domba");
  await page.getByTestId("start-main-play").click();
  await page.getByTestId("add-strike").waitFor();
  await check("Raja Israel");
  await expect(page.getByTestId("round-points")).toContainText("58");

  for (let index = 0; index < 3; index += 1) {
    await page.getByTestId("add-strike").click();
  }
  await expect(page.getByTestId("turn-indicator")).toContainText("Kesempatan Steal");

  await check("Umban dan Batu Licin");
  await expect(page.getByTestId("round-complete-dialog")).toBeVisible();
  await expect(page.getByTestId("round-winner-name")).toHaveText("Offline B");

  await page.getByTestId("confirm-round").click();
  await expect(page.getByTestId("next-round")).toBeVisible();
  await page.getByTestId("next-round").click();

  await page.waitForURL(/\/game\/result\/play\?id=/);
  await expect(page.getByTestId("result-page")).toBeVisible();
  await expect(page.getByTestId("winner-title")).toContainText("Offline B menang!");
  await expect(page.getByTestId("final-score-team-b")).toContainText("66");

  // Offline refresh still works from the active shell.
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("result-page")).toBeVisible();

  // The result page can start a rematch fully offline.
  await page.getByTestId("play-again").click();
  await page.waitForURL(/\/game\/setup\?rematch=/);
  await expect(page.getByTestId("team-a-name")).toHaveValue("Offline A");
});
