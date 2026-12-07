import { expect, test, type Page } from "@playwright/test"

import { prisma } from "@/lib/dal"

// Toast notifications are browser behavior, so they live here in Playwright,
// not in the node test runner (which has no DOM).
// Seam under test: the rendered home page — the add-word form, word cards,
// the delete dialog, and the Sonner toast region — what the user sees and
// clicks. Server actions and the DB stay behind the seam; the DB is only
// used to seed and clean up fixtures, mirroring e2e/review.spec.ts.

const hasDatabase = Boolean(process.env.DATABASE_URL?.trim())

// Sonner renders each toast as <li data-sonner-toast>; match on the title text.
function toast(page: Page, text: string) {
  return page.locator("[data-sonner-toast]").filter({ hasText: text })
}

// Cards are data-slot="card"; the add-word form is a card too, so filter by
// the word's exact title text (input values are not text and never match).
function wordCard(page: Page, english: string) {
  return page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText(english, { exact: true }) })
}

test.describe("toast notifications", () => {
  test.skip(!hasDatabase, "Set DATABASE_URL to run toast e2e tests.")

  // Every word these tests touch is unique per run, so a failed run can never
  // collide with real saved words or with leftovers from a previous run.
  const seededWordIds: string[] = []
  const touchedEnglish: string[] = []

  function uniqueEnglish(label: string) {
    const english = `e2e-toast-${label}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`
    touchedEnglish.push(english)
    return english
  }

  async function seedWord(label: string) {
    const english = uniqueEnglish(label)
    const word = await prisma.word.create({
      data: { english, vietnamese: "nghĩa kiểm thử", lastReviewedAt: null },
    })
    seededWordIds.push(word.id)
    return english
  }

  test.beforeAll(async () => {
    if (hasDatabase) {
      await prisma.word.deleteMany({
        where: { english: { startsWith: "e2e-toast-" } },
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
        where: { english: { startsWith: "e2e-toast-" } },
      })
      await prisma.$disconnect()
    }
  })

  test("adding a word confirms with a toast", async ({ page }) => {
    const english = uniqueEnglish("add")
    await page.goto("/")

    await page.getByLabel("English").fill(english)
    await page.getByLabel("Vietnamese").fill("nghĩa kiểm thử")
    await page.getByRole("button", { name: "Save word" }).click()

    // The form resets on success, so the toast is the only confirmation.
    const addedToast = toast(page, `Added "${english}"`)
    await expect(addedToast).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByLabel("English")).toHaveValue("")
    await expect(page.getByLabel("Vietnamese")).toHaveValue("")

    // The close button dismisses the toast.
    await addedToast.locator("[data-close-button]").click()
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  })

  test("adding a duplicate word keeps the error inline without a toast", async ({
    page,
  }) => {
    const english = await seedWord("duplicate")
    await page.goto("/")

    await page.getByLabel("English").fill(english)
    await page.getByLabel("Vietnamese").fill("nghĩa khác")
    await page.getByRole("button", { name: "Save word" }).click()

    await expect(
      page.getByText("That English word is already saved.")
    ).toBeVisible({ timeout: 15_000 })
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  })

  test("editing a word confirms with a toast", async ({ page }) => {
    const english = await seedWord("edit")
    await page.goto("/")

    const card = wordCard(page, english)
    await card.getByRole("button", { name: "Edit word" }).click()
    await card.getByLabel("Vietnamese").fill("nghĩa đã sửa")
    await card.getByRole("button", { name: "Save changes" }).click()

    await expect(toast(page, `Updated "${english}"`)).toBeVisible({
      timeout: 15_000,
    })
  })

  test("deleting a word confirms with a toast", async ({ page }) => {
    const english = await seedWord("delete")
    await page.goto("/")

    const card = wordCard(page, english)
    await card.getByRole("button", { name: "Delete word" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await dialog.getByRole("button", { name: "Delete", exact: true }).click()

    // The dialog closes and the card leaves the list, so the toast is the
    // only confirmation.
    await expect(toast(page, `Deleted "${english}"`)).toBeVisible({
      timeout: 15_000,
    })
    await expect(card).toHaveCount(0)
  })

  test("a failed save keeps the error inline without a toast", async ({
    page,
  }) => {
    const english = uniqueEnglish("fail")
    await page.goto("/")

    // Abort only server-action posts; the page itself keeps working and the
    // client must surface the thrown error inline instead of swallowing it.
    await page.route("**/*", (route) => {
      if (route.request().headers()["next-action"]) {
        return route.abort()
      }
      return route.continue()
    })

    await page.getByLabel("English").fill(english)
    await page.getByLabel("Vietnamese").fill("nghĩa kiểm thử")
    await page.getByRole("button", { name: "Save word" }).click()

    // The exact message comes from the browser's fetch error, so assert the
    // inline error region appears rather than matching its text.
    await expect(page.locator("form p.text-destructive")).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  })

  test("repeated edits update the toast without stacking duplicates", async ({
    page,
  }) => {
    const english = await seedWord("dedup")
    await page.goto("/")

    const card = wordCard(page, english)

    // First edit
    await card.getByRole("button", { name: "Edit word" }).click()
    await card.getByLabel("Vietnamese").fill("nghĩa lần một")
    await card.getByRole("button", { name: "Save changes" }).click()
    await expect(toast(page, `Updated "${english}"`)).toBeVisible({
      timeout: 15_000,
    })

    // Second edit on the same word before the first toast auto-dismisses
    await card.getByRole("button", { name: "Edit word" }).click()
    await card.getByLabel("Vietnamese").fill("nghĩa lần hai")
    await card.getByRole("button", { name: "Save changes" }).click()
    await expect(toast(page, `Updated "${english}"`)).toBeVisible({
      timeout: 15_000,
    })

    // Stable toast ID prevents duplicate toasts from stacking
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(1)
  })

  test("toasts follow dark theme", async ({ page }) => {
    const english = await seedWord("theme")
    await page.goto("/")

    // Switch to dark theme via the site header toggle
    await page.getByRole("button", { name: /Theme/i }).click()
    await page.getByRole("menuitemradio", { name: /Dark/i }).click()
    await expect(page.locator("html")).toHaveClass(/dark/)

    const card = wordCard(page, english)
    await card.getByRole("button", { name: "Edit word" }).click()
    await card.getByLabel("Vietnamese").fill("nghĩa chủ đề tối")
    await card.getByRole("button", { name: "Save changes" }).click()

    await expect(toast(page, `Updated "${english}"`)).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.locator("[data-sonner-toaster]")).toHaveAttribute(
      "data-sonner-theme",
      "dark"
    )
  })
})
