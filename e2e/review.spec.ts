import type { Prisma, Word } from "@prisma/client"
import { expect, test, type Page } from "@playwright/test"

import { prisma } from "@/lib/dal"

const PASS_WORD = {
  english: "ubiquitous",
  vietnamese: "có ở khắp nơi",
}

const FAIL_WORD = {
  english: "ephemeral",
  vietnamese: "phù du",
}

const PHRASE_WORD = {
  english: "give up",
  vietnamese: "từ bỏ",
}

test.describe("review flow", () => {
  // The server retries Gemini up to 3 attempts of 20s with backoff, so a
  // degraded API can take over a minute to settle into a result or "busy".
  test.describe.configure({ timeout: 120_000 })

  test.skip(
    !process.env.DATABASE_URL?.trim(),
    "Set DATABASE_URL to run review e2e tests."
  )

  let seededWordId: string | undefined
  let originalWordSnapshot: Word | null = null

  async function seedWord(data: { english: string; vietnamese: string }) {
    const existing = await prisma.word.findUnique({
      where: { english: data.english },
    })

    if (existing) {
      // User already has this word: snapshot it so we can restore it completely.
      originalWordSnapshot = existing
      seededWordId = existing.id
      // Align meaning and reset lastReviewedAt so review page renders the review card.
      await prisma.word.update({
        where: { id: existing.id },
        data: {
          vietnamese: data.vietnamese,
          lastReviewedAt: null,
        },
      })
      return existing
    }

    // Word did not exist: create it as a temporary test record.
    originalWordSnapshot = null
    const word = await prisma.word.create({
      data: {
        english: data.english,
        vietnamese: data.vietnamese,
        lastReviewedAt: null,
      },
    })
    seededWordId = word.id
    return word
  }

  test.afterEach(async () => {
    if (originalWordSnapshot) {
      // Restore user's real word and all study history
      await prisma.word.update({
        where: { id: originalWordSnapshot.id },
        data: {
          vietnamese: originalWordSnapshot.vietnamese,
          example: originalWordSnapshot.example,
          timesReviewed: originalWordSnapshot.timesReviewed,
          timesCorrect: originalWordSnapshot.timesCorrect,
          timesWrong: originalWordSnapshot.timesWrong,
          lastSentence: originalWordSnapshot.lastSentence,
          lastPassed: originalWordSnapshot.lastPassed,
          lastReviewedAt: originalWordSnapshot.lastReviewedAt,
          issues: (originalWordSnapshot.issues ?? []) as Prisma.InputJsonValue,
        },
      })
      originalWordSnapshot = null
      seededWordId = undefined
    } else if (seededWordId) {
      // Created by this test; delete it
      await prisma.word.deleteMany({ where: { id: seededWordId } })
      seededWordId = undefined
    }
  })

  test.afterAll(async () => {
    await prisma.$disconnect()
  })

  async function openSeededReview(page: Page) {
    if (!seededWordId) {
      throw new Error("No seeded word available to open.")
    }
    await page.goto(`/review?word=${seededWordId}`)
  }

  test("passing review flow persists lastReviewedAt", async ({ page }) => {
    test.skip(
      !process.env.GEMINI_API_KEY?.trim(),
      "Set GEMINI_API_KEY to check usage."
    )
    await seedWord(PASS_WORD)
    await openSeededReview(page)

    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible()
    await expect(
      page.getByText(PASS_WORD.english, { exact: true })
    ).toBeVisible()
    await expect(
      page.getByText(`Vietnamese meaning: ${PASS_WORD.vietnamese}`)
    ).toBeHidden()

    const checkButton = page.getByRole("button", { name: "Check usage" })
    await expect(checkButton).toBeHidden()
    await page.getByRole("button", { name: "Reveal meaning" }).click()
    await expect(
      page.getByText(`Vietnamese meaning: ${PASS_WORD.vietnamese}`)
    ).toBeVisible()

    await page
      .getByLabel("Write a sentence using this word")
      .fill("Smartphones have become ubiquitous in modern daily life.")
    await page.getByLabel("LanguageTool").check()
    await expect(checkButton).toBeEnabled()
    await checkButton.click()

    // Live API call; assert on the settled result, not the Checking… state.
    // Allow more than the server's 3x20s + backoff retry budget.
    // Exact text: the busy alert says "Try again in a moment.", which would
    // otherwise substring-match these filters.
    await expect(
      page
        .getByRole("alert")
        .filter({ has: page.getByText("Passed", { exact: true }) })
    ).toBeVisible({ timeout: 90_000 })
    await expect(
      page
        .getByRole("alert")
        .filter({ has: page.getByText("LanguageTool", { exact: true }) })
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Next word" })).toBeVisible()

    // lastReviewedAt persisted: the same URL now renders the congrats card.
    await page.reload()
    await expect(page.getByText("All caught up on this word")).toBeVisible()

    // Re-review button is visible on congrats card and allows practicing again
    const reviewAgainButton = page.getByRole("button", { name: "Review again" })
    await expect(reviewAgainButton).toBeVisible()
    await reviewAgainButton.click()
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Reveal meaning" }).click()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeVisible()
  })

  test("failed check shows feedback and try again resets the form", async ({
    page,
  }) => {
    test.skip(
      !process.env.GEMINI_API_KEY?.trim(),
      "Set GEMINI_API_KEY to check usage."
    )
    await seedWord(FAIL_WORD)
    await openSeededReview(page)

    await expect(
      page.getByText(FAIL_WORD.english, { exact: true })
    ).toBeVisible()

    await page.getByRole("button", { name: "Reveal meaning" }).click()
    await page
      .getByLabel("Write a sentence using this word")
      .fill("The weather is nice today.")
    await page.getByLabel("LanguageTool").check()
    await page.getByRole("button", { name: "Check usage" }).click()

    await expect(
      page
        .getByRole("alert")
        .filter({ has: page.getByText("Try again", { exact: true }) })
    ).toBeVisible({ timeout: 90_000 })
    await expect(
      page.getByText("The target word was not found in your sentence.")
    ).toBeVisible()

    await page.getByRole("button", { name: "Try again" }).click()

    const sentence = page.getByLabel("Write a sentence using this word")
    await expect(sentence).toBeEditable()
    // The sentence is kept so the learner can edit it and resubmit.
    await expect(sentence).toHaveValue("The weather is nice today.")
    await expect(page.getByRole("button", { name: "VI→EN" })).toBeDisabled()
  })

  test("receptive recall hides spoilers until reveal without recording an attempt", async ({
    page,
  }) => {
    const word = await seedWord(PASS_WORD)
    await prisma.word.update({
      where: { id: word.id },
      data: {
        example: "This word appears everywhere.",
        issues: [
          {
            source: "meaning",
            severity: "error",
            message: "Use the intended sense.",
          },
        ],
      },
    })
    await openSeededReview(page)

    await expect(page.getByRole("button", { name: "EN→VI" })).toBeEnabled()
    await expect(
      page.getByText(PASS_WORD.english, { exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Listen to pronunciation" })
    ).toBeVisible()
    await expect(page.getByText(PASS_WORD.vietnamese)).toBeHidden()
    await expect(
      page.getByText("Your note: This word appears everywhere.")
    ).toBeHidden()
    await expect(page.getByText("Last time")).toBeHidden()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeHidden()

    await page.getByRole("button", { name: "Reveal meaning" }).click()

    await expect(page.getByText(PASS_WORD.vietnamese)).toBeVisible()
    await expect(
      page.getByText("Your note: This word appears everywhere.")
    ).toBeVisible()
    await expect(page.getByText("Last time")).toBeVisible()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeFocused()
    await expect(page.getByRole("button", { name: "VI→EN" })).toBeDisabled()
    await expect(page.getByText(`Reviewed ${word.timesReviewed}`)).toBeVisible()
  })

  test("productive recall lets the learner retry, use a spaced hint, and unlock on a normalized answer", async ({
    page,
  }) => {
    const word = await seedWord(PHRASE_WORD)
    await openSeededReview(page)
    await page.getByRole("button", { name: "VI→EN" }).click()

    const cardTitle = page
      .locator('[data-slot="card-title"]')
      .filter({ hasText: PHRASE_WORD.vietnamese })
    const guess = page.getByRole("textbox", { name: "English word" })
    await expect(cardTitle).toBeVisible()
    await expect(
      page.getByText(PHRASE_WORD.english, { exact: true })
    ).toBeHidden()
    await expect(
      page.getByRole("button", { name: "Listen to pronunciation" })
    ).toBeHidden()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeHidden()

    await guess.fill("let go")
    await page.getByRole("button", { name: "Check word" }).click()
    await expect(page.getByText("Not quite, try again")).toBeVisible()
    await expect(guess).toBeEditable()
    await expect(page.getByText(`Wrong ${word.timesWrong}`)).toBeVisible()
    await expect(page.getByRole("button", { name: "EN→VI" })).toBeEnabled()

    await page.getByRole("button", { name: "Show hint" }).click()
    await expect(page.getByText(/g _ _ _  _ _ \(6 letters\)/)).toBeVisible()
    await guess.fill("  GIVE   UP  ")
    await page.getByRole("button", { name: "Check word" }).click()

    await expect(page.getByText("Correct!")).toBeVisible()
    await expect(
      page.getByText(PHRASE_WORD.english, { exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Listen to pronunciation" })
    ).toBeVisible()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeFocused()
    await expect(page.getByRole("button", { name: "EN→VI" })).toBeDisabled()
    await expect(page.getByText(`Reviewed ${word.timesReviewed}`)).toBeVisible()
  })

  test("productive recall supports progressive hints revealing letters incrementally", async ({
    page,
  }) => {
    await seedWord(PHRASE_WORD)
    await openSeededReview(page)
    await page.getByRole("button", { name: "VI→EN" }).click()

    const hintButton = page.getByRole("button", { name: "Show hint" })
    await expect(hintButton).toBeVisible()
    await hintButton.click()
    await expect(page.getByText(/g _ _ _  _ _ \(6 letters\)/)).toBeVisible()

    const nextHintButton = page.getByRole("button", { name: "Next hint" })
    await expect(nextHintButton).toBeVisible()
    await nextHintButton.click()
    await expect(page.getByText(/g i _ _  _ _ \(6 letters\)/)).toBeVisible()

    await nextHintButton.click()
    await expect(page.getByText(/g i v _  _ _ \(6 letters\)/)).toBeVisible()

    await nextHintButton.click()
    await nextHintButton.click()
    await expect(page.getByText(/g i v e  u _ \(6 letters\)/)).toBeVisible()
    await expect(nextHintButton).toBeHidden()
  })

  test("revealing the productive answer does not penalize the learner, and direction survives reload", async ({
    page,
  }) => {
    const word = await seedWord(PHRASE_WORD)
    await openSeededReview(page)
    await page.getByRole("button", { name: "VI→EN" }).click()
    await page.getByRole("button", { name: "I don't know / Reveal" }).click()

    await expect(
      page.getByText(PHRASE_WORD.english, { exact: true })
    ).toBeVisible()
    await expect(
      page.getByText(/Pretesting primes your memory trace/)
    ).toBeVisible()
    await expect(page.getByText(`Wrong ${word.timesWrong}`)).toBeVisible()
    await expect(
      page.getByLabel("Write a sentence using this word")
    ).toBeFocused()
    await expect(page.getByRole("button", { name: "Mixed" })).toBeDisabled()

    await page.reload()
    await expect(page.getByRole("button", { name: "VI→EN" })).toBeEnabled()
    await expect(
      page
        .locator('[data-slot="card-title"]')
        .filter({ hasText: PHRASE_WORD.vietnamese })
    ).toBeVisible()
    await expect(
      page.getByText(PHRASE_WORD.english, { exact: true })
    ).toBeHidden()
  })

  test("invalid saved direction falls back to receptive recall", async ({
    page,
  }) => {
    await seedWord(PASS_WORD)
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "vocab.preferences.reviewDirection",
        JSON.stringify("invalid")
      )
    })
    await openSeededReview(page)

    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await expect(
      page.getByText(PASS_WORD.english, { exact: true })
    ).toBeVisible()
    await expect(page.getByText(PASS_WORD.vietnamese)).toBeHidden()
  })

  test("mixed direction rolls without exposing either side of the word", async ({
    page,
  }) => {
    await seedWord(PASS_WORD)
    await openSeededReview(page)
    // Pause only once the card has hydrated; a paused clock can stall rendering.
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"))
    await page.getByRole("button", { name: "Mixed" }).click()
    await expect(page.getByText("Rolling direction…")).toBeVisible()

    await expect(
      page.getByText(PASS_WORD.english, { exact: true })
    ).toBeHidden()
    await expect(page.getByText(PASS_WORD.vietnamese)).toBeHidden()
    await expect(
      page.getByRole("button", { name: "Listen to pronunciation" })
    ).toBeHidden()

    await page.clock.runFor(500)
    const reveal = page.getByRole("button", { name: "Reveal meaning" })
    const check = page.getByRole("button", { name: "Check word" })
    await expect(reveal.or(check)).toHaveCount(1)
    if (await reveal.isVisible()) {
      await expect(
        page.getByText(PASS_WORD.english, { exact: true })
      ).toBeVisible()
      await expect(page.getByText(PASS_WORD.vietnamese)).toBeHidden()
    } else {
      await expect(
        page
          .locator('[data-slot="card-title"]')
          .filter({ hasText: PASS_WORD.vietnamese })
      ).toBeVisible()
      await expect(
        page.getByText(PASS_WORD.english, { exact: true })
      ).toBeHidden()
    }
    await expect(page.getByRole("button", { name: "Mixed" })).toBeEnabled()
  })

  test("switching away from mixed cancels the roll", async ({ page }) => {
    await seedWord(PASS_WORD)
    await openSeededReview(page)
    // Pause only once the card has hydrated; a paused clock can stall rendering.
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"))
    await page.getByRole("button", { name: "Mixed" }).click()
    await expect(page.getByText("Rolling direction…")).toBeVisible()
    await expect(
      page.getByText(PASS_WORD.english, { exact: true })
    ).toBeHidden()

    await page.getByRole("button", { name: "EN→VI" }).click()
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await page.clock.runFor(500)
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await expect(page.getByText(PASS_WORD.vietnamese)).toBeHidden()
  })

  test("reduced motion resolves mixed direction without a long roll", async ({
    page,
  }) => {
    await seedWord(PASS_WORD)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await openSeededReview(page)
    // Pause only once the card has hydrated; a paused clock can stall rendering.
    await expect(
      page.getByRole("button", { name: "Reveal meaning" })
    ).toBeVisible()
    await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"))
    await page.getByRole("button", { name: "Mixed" }).click()
    await expect(page.getByText("Rolling direction…")).toBeVisible()
    await page.clock.runFor(1)

    await expect(
      page
        .getByRole("button", { name: "Reveal meaning" })
        .or(page.getByRole("button", { name: "Check word" }))
    ).toHaveCount(1)
  })

  test("word card review button on home page navigates to review for that word", async ({
    page,
  }) => {
    const word = await seedWord(PASS_WORD)
    await page.goto("/")
    const card = page
      .locator('[data-slot="card"]')
      .filter({ has: page.getByText(word.english, { exact: true }) })
    await expect(card).toBeVisible()

    const reviewButton = card.getByRole("link", {
      name: `Review ${word.english}`,
    })
    await expect(reviewButton).toBeVisible()
    await reviewButton.click()
    await expect(page).toHaveURL(`/review?word=${word.id}`)
    await expect(page.getByText(word.english, { exact: true })).toBeVisible()
  })
})
