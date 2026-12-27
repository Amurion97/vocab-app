import { expect, test, type Page } from "@playwright/test"

import { prisma } from "@/lib/dal"

// Virtuoso infinite word list UI & Search filtering test suite.
// Seam under test: The rendered home page ('/') containing the search input
// and virtualized word list inside `components/infinite-word-list.tsx`.
// Verifies debounced searching (English/Vietnamese), clear interactions,
// contextual empty states, and infinite scrolling.

const hasDatabase = Boolean(process.env.DATABASE_URL?.trim())

function wordCard(page: Page, english: string) {
  return page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText(english, { exact: true }) })
}

test.describe("virtuoso infinite word list with search filter", () => {
  test.skip(
    !hasDatabase,
    "Set DATABASE_URL to run infinite word list e2e tests."
  )

  const seededWordIds: string[] = []
  const touchedEnglish: string[] = []

  function uniqueEnglish(label: string) {
    const english = `e2e-virtuoso-${label}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`
    touchedEnglish.push(english)
    return english
  }

  async function seedWord(label: string, vietnamese = "nghĩa kiểm thử") {
    const english = uniqueEnglish(label)
    const word = await prisma.word.create({
      data: { english, vietnamese, lastReviewedAt: null },
    })
    seededWordIds.push(word.id)
    return word
  }

  test.beforeAll(async () => {
    if (hasDatabase) {
      await prisma.word.deleteMany({
        where: { english: { startsWith: "e2e-virtuoso-" } },
      })
    }
  })

  test.afterEach(async () => {
    if (seededWordIds.length > 0 || touchedEnglish.length > 0) {
      await prisma.word.deleteMany({
        where: {
          OR: [
            ...(seededWordIds.length > 0
              ? [{ id: { in: seededWordIds } }]
              : []),
            ...(touchedEnglish.length > 0
              ? [{ english: { in: touchedEnglish } }]
              : []),
          ],
        },
      })
      seededWordIds.length = 0
      touchedEnglish.length = 0
    }
  })

  test.afterAll(async () => {
    if (hasDatabase) {
      await prisma.word.deleteMany({
        where: { english: { startsWith: "e2e-virtuoso-" } },
      })
      await prisma.$disconnect()
    }
  })

  test("renders search input under Saved words with placeholder", async ({
    page,
  }) => {
    await seedWord("placeholder-probe")
    await page.goto("/")

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    await expect(searchInput).toBeVisible()
    await expect(searchInput).toHaveValue("")
  })

  test("filters words by English text case-insensitively with debouncing", async ({
    page,
  }) => {
    const wordAlpha = await seedWord("ubiquitous-alpha", "có mặt ở khắp nơi")
    const wordBeta = await seedWord("pragmatic-beta", "thực tế thực tiễn")

    await page.goto("/")

    // Both words should be present initially
    await expect(wordCard(page, wordAlpha.english)).toBeVisible()
    await expect(wordCard(page, wordBeta.english)).toBeVisible()

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    // Search with uppercase query to verify case-insensitivity
    await searchInput.fill("UBIQUITOUS-ALPHA")

    // Filtered result should keep alpha and hide beta
    await expect(wordCard(page, wordAlpha.english)).toBeVisible({
      timeout: 10_000,
    })
    await expect(wordCard(page, wordBeta.english)).toHaveCount(0)
  })

  test("filters words by Vietnamese text case-insensitively", async ({
    page,
  }) => {
    const wordSpecial = await seedWord("special-item", "đặc trưng duy nhất")
    const wordCommon = await seedWord("common-item", "thông thường đại trà")

    await page.goto("/")

    await expect(wordCard(page, wordSpecial.english)).toBeVisible()
    await expect(wordCard(page, wordCommon.english)).toBeVisible()

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    await searchInput.fill("đặc trưng")

    await expect(wordCard(page, wordSpecial.english)).toBeVisible({
      timeout: 10_000,
    })
    await expect(wordCard(page, wordCommon.english)).toHaveCount(0)
  })

  test("shows clear (X) button when search input has text and clears on click", async ({
    page,
  }) => {
    const word = await seedWord("clear-test", "kiểm tra nút xoá")
    await page.goto("/")

    await expect(wordCard(page, word.english)).toBeVisible()

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    const clearButton = page.getByRole("button", { name: /clear search/i })

    // Initially clear button should not be visible
    await expect(clearButton).toHaveCount(0)

    // Type query
    await searchInput.fill("clear-test")
    await expect(clearButton).toBeVisible()

    // Click clear button
    await clearButton.click()

    // Input should be reset and clear button hidden
    await expect(searchInput).toHaveValue("")
    await expect(clearButton).toHaveCount(0)
    await expect(wordCard(page, word.english)).toBeVisible()
  })

  test("displays empty search state with clear search button when no words match query", async ({
    page,
  }) => {
    const word = await seedWord("match-target", "mục tiêu kiểm thử")
    await page.goto("/")

    await expect(wordCard(page, word.english)).toBeVisible()

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    const nonExistentQuery = "xyz-completely-unmatched-term"
    await searchInput.fill(nonExistentQuery)

    // Search input remains mounted and visible
    await expect(searchInput).toBeVisible()

    // Empty search state message and clear button
    await expect(
      page.getByText(
        new RegExp(`no words found matching "${nonExistentQuery}"`, "i")
      )
    ).toBeVisible({ timeout: 10_000 })

    const resetFilterButton = page.getByRole("button", {
      name: /clear search/i,
    })
    await expect(resetFilterButton.first()).toBeVisible()

    // Clicking clear search resets the query and restores the list
    await resetFilterButton.first().click()
    await expect(searchInput).toHaveValue("")
    await expect(wordCard(page, word.english)).toBeVisible()
  })

  test("loads additional pages of words on scroll (infinite scroll)", async ({
    page,
  }) => {
    // Page size is 10; seed 15 words so page 2 has 5 words
    const batchSize = 15
    const seededWords: string[] = []
    for (let i = 0; i < batchSize; i++) {
      const w = await seedWord(`scroll-batch-${i}`, `nghĩa số ${i}`)
      seededWords.push(w.english)
    }

    await page.goto("/")

    // The most recently seeded word should be in the initial view (page 1)
    const newestWord = seededWords[seededWords.length - 1]
    await expect(wordCard(page, newestWord)).toBeVisible()

    // The oldest word from the batch (created first) is on page 2
    const oldestWord = seededWords[0]

    // Scroll to the bottom to trigger Virtuoso endReached / fetchNextPage
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight)
    })

    // After scrolling, the next page should load and the oldest word should be visible
    await expect(wordCard(page, oldestWord)).toBeVisible({
      timeout: 15_000,
    })
  })

  test("adding a word via AddWordForm while search is active updates list and removes cleanly", async ({
    page,
  }) => {
    const existingWord = await seedWord("existing-card", "thẻ có sẵn")
    await page.goto("/")

    await expect(wordCard(page, existingWord.english)).toBeVisible()

    const searchInput = page.getByPlaceholder(
      /search words in english or vietnamese/i
    )
    const newEnglish = uniqueEnglish("created-live")
    const newVietnamese = "nghĩa thêm trực tiếp"

    await searchInput.fill("created-live")

    // Initially, no words match "created-live"
    await expect(
      page.getByText(new RegExp('no words found matching "created-live"', "i"))
    ).toBeVisible({ timeout: 10_000 })

    // Add word via AddWordForm
    await page.getByLabel("English").fill(newEnglish)
    await page.getByLabel("Vietnamese").fill(newVietnamese)
    await page.getByRole("button", { name: "Save word" }).click()

    // Under Strategy 1, active search query is invalidated so the newly added word appears in filtered results
    await expect(wordCard(page, newEnglish)).toBeVisible({
      timeout: 15_000,
    })

    // Clearing the search reveals the base list with both the new word and the existing word
    const clearButton = page.getByRole("button", { name: /clear search/i })
    await clearButton.first().click()
    await expect(wordCard(page, newEnglish)).toBeVisible()
    await expect(wordCard(page, existingWord.english)).toBeVisible()
  })
})
