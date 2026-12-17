import { expect, test, type Page } from "@playwright/test";

const DAUD_QUESTION = "setup-question-seed-q-daud";
const DAUD_PROMPT = "Sebutkan 1 kata kunci yang paling menggambarkan sosok Daud!";

async function chooseRoundCount(page: Page, label: string) {
  await page.getByTestId("round-count").click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

async function checkAnswer(page: Page, text: string) {
  await page.getByTestId("answer-input").fill(text);
  await page.getByTestId("check-answer").click();
}

async function startOneRoundGame(page: Page, options: { names?: boolean; mobile?: boolean } = {}) {
  await page.goto("/game/setup");
  await expect(page.getByTestId(DAUD_QUESTION)).toBeVisible();

  if (options.names !== false) {
    await page.getByTestId("team-a-name").fill("Tim Biru");
    await page.getByTestId("team-b-name").fill("Tim Emas");
  }

  await chooseRoundCount(page, "1 ronde");
  await page.getByTestId(DAUD_QUESTION).click();
  const start = page.getByTestId(options.mobile ? "start-game-mobile" : "start-game");
  await expect(start).toBeEnabled();
  await start.click();
  await page.waitForURL(/\/game\/game_[^/]+\/setup/);
  await page.getByTestId("open-judge").click();
  await page.waitForURL(/\/game\/game_[^/]+\/judge/);
  await expect(page.getByTestId("answer-input")).toBeVisible({ timeout: 30_000 });
}

test.describe("Family 100 gameplay", () => {
  test("menyelesaikan satu ronde lewat face off, tiga strike, steal, konfirmasi, hasil, riwayat, dan rematch", async ({
    page,
  }) => {
    await startOneRoundGame(page);

    await expect(page.getByTestId("current-question")).toContainText(
      DAUD_PROMPT,
    );
    await expect(page.getByTestId("turn-indicator")).toContainText("Giliran Face Off");
    await expect(page.getByTestId("turn-indicator")).toContainText("Tim Biru");

    // Face off: Team A answers with an alias, Team B with a canonical answer.
    await checkAnswer(page, "Lawan Goliat");
    await expect(page.getByTestId("match-result")).toContainText("Mengalahkan Goliat");
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");
    await expect(page.getByTestId("round-points")).toContainText("26");
    await expect(page.getByTestId("turn-indicator")).toContainText("Tim Emas");

    await checkAnswer(page, "Gembala Domba");
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-slot-2")).toHaveAttribute("data-revealed", "true");
    await expect(page.getByTestId("start-main-play")).toBeVisible();
    await expect(page.getByTestId("round-points")).toContainText("44");

    await page.getByTestId("start-main-play").click();
    await expect(page.getByTestId("add-strike")).toBeVisible();
    await expect(page.getByTestId("turn-indicator")).toContainText("Giliran Menjawab");

    // Team A finds one more answer; the score stays untouched until confirmation.
    await checkAnswer(page, "Raja Israel");
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-slot-3")).toHaveAttribute("data-revealed", "true");
    await expect(page.getByTestId("round-points")).toContainText("58");

    for (let index = 1; index <= 3; index += 1) {
      await page.getByTestId("add-strike").click();
      if (index < 3) {
        await expect(page.getByTestId(`strike-mark-${index}`)).toHaveAttribute("data-active", "true");
      }
    }

    await expect(page.getByTestId("turn-indicator")).toContainText("Kesempatan Steal");
    await expect(page.getByTestId("turn-indicator")).toContainText("Tim Emas");
    await expect(page.locator('[data-testid^="strike-mark-"]')).toHaveCount(3);

    // Team B steals with an alias of "Umban dan Batu Licin".
    await checkAnswer(page, "Ketapel");
    await page.getByTestId("confirm-answer").click();

    const dialog = page.getByTestId("round-complete-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("round-winner-name")).toHaveText("Tim Emas");
    await expect(dialog).toContainText("66");
    // Points are not on the team scores yet.
    await expect(dialog).toContainText("Skor Saat Ini");
    await expect(dialog).toContainText("Konfirmasi Hasil Ronde");

    await page.getByTestId("confirm-round").click();
    await expect(page.getByTestId("next-round")).toBeVisible();
    await expect(dialog).toContainText("Poin sudah ditambahkan");

    await page.getByTestId("next-round").click();
    await page.waitForURL(/\/game\/game_[^/]+\/result/);
    await expect(page.getByTestId("result-page")).toBeVisible();
    await expect(page.getByTestId("winner-title")).toContainText("Tim Emas menang!");
    await expect(page.getByTestId("final-score-team-a")).toContainText("0");
    await expect(page.getByTestId("final-score-team-b")).toContainText("66");
    await expect(page.getByTestId("round-row-1")).toContainText("Tim Emas");
    await expect(page.getByTestId("round-row-1")).toContainText("+66");
    await expect(page.getByTestId("result-page")).toContainText("Durasi");

    const resultUrl = page.url();

    // History lists the completed game and links to its result.
    await page.goto("/history");
    const historyRow = page.locator("article", { hasText: "Tim Biru" }).first();
    await expect(historyRow).toContainText("Tim Emas");
    await expect(historyRow).toContainText("66");
    await expect(historyRow.getByRole("link", { name: "Lihat Hasil" })).toBeVisible();
    await historyRow.getByRole("link", { name: "Lihat Hasil" }).click();
    await expect(page).toHaveURL(resultUrl);

    // Rematch pre-fills team names and the same question.
    await page.getByTestId("play-again").click();
    await page.waitForURL(/\/game\/setup\?rematch=/);
    await expect(page.getByTestId("team-a-name")).toHaveValue("Tim Biru");
    await expect(page.getByTestId("team-b-name")).toHaveValue("Tim Emas");
    await expect(page.getByTestId("round-count")).toContainText("1 ronde");
    await expect(page.getByTestId(DAUD_QUESTION)).toHaveAttribute("aria-checked", "true");

    // Desktop host layout does not scroll while playing.
    await startOneRoundGame(page);
    const overflow = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
    expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight + 1);
  });

  test("menyimpan progres setelah refresh, mendukung pause, undo, keluar, dan continue", async ({ page }) => {
    await startOneRoundGame(page);

    await checkAnswer(page, "Lawan Goliat");
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("round-points")).toContainText("26");

    // Refresh in the middle of Face Off.
    await page.reload();
    await expect(page.getByTestId("answer-input")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("current-question")).toContainText(
      DAUD_PROMPT,
    );
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");
    await expect(page.getByTestId("answer-slot-1")).toContainText("Mengalahkan Goliat");
    await expect(page.getByTestId("round-points")).toContainText("26");
    await expect(page.getByTestId("turn-indicator")).toContainText("Tim Emas");
    await expect(page.getByTestId("undo-button")).toHaveAttribute("aria-label", /1 tersedia/);

    // Pause, refresh while paused, then resume.
    await page.getByTestId("pause-button").click();
    await expect(page.getByTestId("paused-overlay")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("paused-overlay")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("resume-game").click();
    await expect(page.getByTestId("paused-overlay")).toBeHidden();
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");

    // Undo removes the last persisted answer and restores the input.
    await page.getByTestId("undo-button").click();
    await expect(page.getByTestId("round-points")).toContainText("0");
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "false");
    await expect(page.getByTestId("turn-indicator")).toContainText("Tim Biru");

    // Leave to the dashboard, reload, then continue from the saved game.
    await page.getByTestId("exit-game").click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Lanjutkan dari sini" })).toBeVisible();
    await page.reload();
    await page.waitForLoadState("networkidle");
    const continueLink = page.locator("#continue a", { hasText: "Lanjutkan" }).first();
    await expect(continueLink).toBeVisible();
    await continueLink.click();
    await page.waitForURL(/\/game\/game_[^/]+\/judge/);
    await expect(page.getByTestId("answer-input")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("round-points")).toContainText("0");
    await expect(page.getByTestId("current-question")).toContainText(
      DAUD_PROMPT,
    );
  });
});

test.describe("Judge Panel dan Public Display", () => {
  test("kunci jawaban hanya di Judge Panel dan jawaban yang diterima terbuka di display", async ({
    page,
    context,
  }) => {
    await startOneRoundGame(page);
    await expect(page.getByTestId("answer-key")).toBeVisible();
    await expect(page.getByTestId("answer-key-1")).toContainText("Mengalahkan Goliat");
    await expect(page.getByTestId("answer-key-1")).toContainText("Lawan Goliat");
    await expect(page.getByTestId("decision-log")).toBeVisible();

    const gameId = page.url().match(/\/game\/(game_[^/]+)\/judge/)?.[1];
    expect(gameId).toBeTruthy();

    const display = await context.newPage();
    await display.goto(`/game/${gameId}/display`);
    await expect(display.getByTestId("public-display")).toBeVisible({ timeout: 30_000 });
    await expect(display.getByTestId("current-question")).toContainText(
      DAUD_PROMPT,
    );
    await expect(display.getByTestId("answer-input")).toHaveCount(0);
    await expect(display.getByTestId("answer-key")).toHaveCount(0);
    await expect(display.getByTestId("decision-log")).toHaveCount(0);
    await expect(display.locator("body")).not.toContainText("Lawan Goliat");
    await expect(display.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "false");
    await expect(display.getByTestId("answer-slot-1")).not.toContainText("Mengalahkan Goliat");

    await checkAnswer(page, "Lawan Goliat");
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");
    await expect(display.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true", {
      timeout: 10_000,
    });
    await expect(display.getByTestId("answer-slot-1")).toContainText("Mengalahkan Goliat");
    await expect(display.getByTestId("round-points")).toContainText("26");

    await display.close();
    await expect(page.getByTestId("answer-input")).toBeVisible();

    const displayAgain = await context.newPage();
    await displayAgain.goto(`/game/${gameId}/display`);
    await expect(displayAgain.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true", {
      timeout: 30_000,
    });
    await displayAgain.close();
  });

  test("override manual membuka jawaban yang dipilih juri", async ({ page }) => {
    await startOneRoundGame(page);
    await checkAnswer(page, "kendaraan pribadi");
    await expect(page.getByTestId("manual-override")).toBeVisible();
    await page.getByTestId("override-answer-seed-a-daud-1").click();
    await page.getByTestId("manual-override").click();
    await expect(page.getByTestId("answer-slot-1")).toHaveAttribute("data-revealed", "true");
    await expect(page.getByTestId("decision-log")).toContainText("Override manual");
  });
});

test.describe("Question Bank dan Kategori", () => {
  test("CRUD kategori dan pertanyaan lewat UI, termasuk validasi jawaban duplikat", async ({ page }) => {
    await page.goto("/categories");
    await page.getByTestId("new-category").click();
    await page.getByTestId("category-name").fill("Kategori E2E");
    await page.getByTestId("category-description").fill("Kategori untuk pengujian.");
    await page.getByTestId("save-category").click();
    await expect(page.locator("article", { hasText: "Kategori E2E" })).toBeVisible();

    await page.goto("/questions");
    await expect(page.getByTestId("new-question")).toBeVisible();
    await page.getByTestId("new-question").click();
    await expect(page.getByTestId("question-text")).toBeVisible();

    await page.getByTestId("question-text").fill("Pertanyaan E2E yang baru?");
    await page.getByTestId("answer-text-0").fill("Jawaban Satu");
    await page.getByTestId("answer-points-0").fill("50");
    await page.getByTestId("answer-text-1").fill("Jawaban Dua");
    await page.getByTestId("answer-points-1").fill("30");
    await page.getByTestId("answer-text-2").fill("Jawaban Tiga");
    await page.getByTestId("answer-points-2").fill("20");
    await page.getByTestId("save-question").click();

    const card = page.locator("article", { hasText: "Pertanyaan E2E yang baru?" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Jawaban Satu");

    await card.getByRole("button", { name: /Edit pertanyaan/ }).click();
    await expect(page.getByTestId("question-text")).toBeVisible();
    await expect(page.getByTestId("question-text")).toHaveValue("Pertanyaan E2E yang baru?");
    await page.getByTestId("question-text").fill("Pertanyaan E2E yang diedit?");
    await page.getByTestId("save-question").click();
    await expect(page.locator("article", { hasText: "Pertanyaan E2E yang diedit?" })).toBeVisible();

    // Duplicate canonical answers are rejected with a readable error.
    await page.getByTestId("new-question").click();
    await expect(page.getByTestId("question-text")).toBeVisible();
    await page.getByTestId("question-text").fill("Soal duplikat");
    await page.getByTestId("answer-text-0").fill("Sama");
    await page.getByTestId("answer-points-0").fill("50");
    await page.getByTestId("answer-text-1").fill("sama");
    await page.getByTestId("answer-points-1").fill("30");
    await page.getByTestId("answer-text-2").fill("Berbeda");
    await page.getByTestId("answer-points-2").fill("20");
    await page.getByTestId("save-question").click();
    await expect(page.getByRole("alert")).toContainText(/bentrok/i);
    await page.keyboard.press("Escape");

    // Delete the question and verify the card is gone.
    await page.locator("article", { hasText: "Pertanyaan E2E yang diedit?" }).getByRole("button", { name: /Hapus pertanyaan/ }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "Hapus Pertanyaan" }).click();
    await expect(page.locator("article", { hasText: "Pertanyaan E2E yang diedit?" })).toHaveCount(0);

    // Delete the category that has no questions.
    await page.goto("/categories");
    const categoryCard = page.locator("article", { hasText: "Kategori E2E" });
    await expect(categoryCard).toBeVisible();
    await categoryCard.getByRole("button", { name: /Hapus kategori Kategori E2E/ }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "Hapus Kategori" }).click();
    await expect(page.locator("article", { hasText: "Kategori E2E" })).toHaveCount(0);
  });
});

test.describe("Responsive", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test("dashboard, bank soal, dan setup tetap nyaman di layar ponsel", async ({ page }) => {
    async function horizontalOverflow() {
      return page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    }

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

    await page.goto("/questions");
    await expect(page.getByTestId("question-search")).toBeVisible();
    expect(await horizontalOverflow()).toBeLessThanOrEqual(1);

    await page.goto("/game/setup");
    await expect(page.getByTestId(DAUD_QUESTION)).toBeVisible();
    await chooseRoundCount(page, "1 ronde");
    await page.getByTestId(DAUD_QUESTION).click();
    const mobileStart = page.getByTestId("start-game-mobile");
    await expect(mobileStart).toBeVisible();
    await mobileStart.click();
    await page.waitForURL(/\/game\/game_[^/]+\/setup/);
    await page.getByTestId("open-judge").click();
    await page.waitForURL(/\/game\/game_[^/]+\/judge/);
    await expect(page.getByTestId("answer-input")).toBeVisible({ timeout: 30_000 });
    expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("current-question")).toBeVisible();
  });
});
