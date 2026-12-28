import assert from "node:assert/strict"
import test from "node:test"

import {
  MODELS,
  buildCommentBody,
  buildPrompt,
  orderModels,
  reviewDiff,
  selectReviewableFiles,
  truncateDiff,
  type ReviewClient,
} from "@/scripts/ai-pr-review"

function fileSection(path: string, lines = 3): string {
  const body = Array.from({ length: lines }, (_, i) => `+line ${i}`).join("\n")
  return `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -0,0 +1,${lines} @@\n${body}\n`
}

test("orderModels returns both models once in the order chosen by random", () => {
  const forward = orderModels(() => 0.1)
  const reversed = orderModels(() => 0.9)

  assert.deepEqual(forward, [MODELS[0], MODELS[1]])
  assert.deepEqual(reversed, [MODELS[1], MODELS[0]])
  assert.deepEqual([...forward].sort(), [...MODELS].sort())
})

test("selectReviewableFiles drops lockfiles, images, and generated files", () => {
  const diff = [
    fileSection("app/page.tsx"),
    fileSection("bun.lock"),
    fileSection("public/logo.png"),
    fileSection("assets/icon.svg"),
    fileSection("lib/generated/client.ts"),
    fileSection("lib/service.ts"),
  ].join("")

  const kept = selectReviewableFiles(diff)

  assert.ok(kept.includes("diff --git a/app/page.tsx"))
  assert.ok(kept.includes("diff --git a/lib/service.ts"))
  assert.ok(!kept.includes("bun.lock"))
  assert.ok(!kept.includes("logo.png"))
  assert.ok(!kept.includes("icon.svg"))
  assert.ok(!kept.includes("lib/generated/client.ts"))
})

test("selectReviewableFiles drops quoted git diff paths for excluded files", () => {
  const quotedSection = (path: string) =>
    `diff --git "a/${path}" "b/${path}"\n--- "a/${path}"\n+++ "b/${path}"\n@@ -0,0 +1,1 @@\n+x\n`
  const diff = [
    quotedSection("public/my logo.png"),
    quotedSection('assets/icon \\"alt\\".svg'),
    fileSection("app/page.tsx"),
  ].join("")

  const kept = selectReviewableFiles(diff)

  assert.ok(!kept.includes("my logo.png"))
  assert.ok(!kept.includes("icon"))
  assert.ok(kept.includes("diff --git a/app/page.tsx"))
})

test("truncateDiff cuts an oversized first file at a newline and notes it", () => {
  const line = "+".padEnd(100, "a") + "\n"
  const diff = `diff --git a/huge.ts b/huge.ts\n${line.repeat(250)}`

  const result = truncateDiff(diff)

  assert.ok(result.includes("first file truncated"))
  assert.ok(result.includes("0 file(s) omitted"))
  assert.ok(result.includes("\n\n[Diff truncated at 20000 characters:"))
})

test("truncateDiff keeps whole files within the limit and notes the omission", () => {
  const sized = (path: string) =>
    `diff --git a/${path} b/${path}\n${"x".repeat(9_000)}\n`
  const diff = [sized("one.ts"), sized("two.ts"), sized("three.ts")].join("")

  const result = truncateDiff(diff)

  assert.ok(result.includes("diff --git a/one.ts"))
  assert.ok(result.includes("diff --git a/two.ts"))
  assert.ok(!result.includes("diff --git a/three.ts"))
  assert.ok(result.includes("truncated"))
  assert.ok(result.includes("1 file(s) omitted"))
})

test("truncateDiff names the files it omits", () => {
  const sized = (path: string) =>
    `diff --git a/${path} b/${path}\n${"x".repeat(15_000)}\n`
  const small = sized("one.ts") + sized("lib/two.ts") + sized("three.ts")
  const oversizedFirst =
    `diff --git a/huge.ts b/huge.ts\n${"+aaaaaaaaa\n".repeat(2_500)}` +
    sized("lib/two.ts")

  assert.ok(
    truncateDiff(small).includes("2 file(s) omitted: lib/two.ts, three.ts]")
  )
  assert.ok(
    truncateDiff(oversizedFirst).includes("1 file(s) omitted: lib/two.ts]")
  )
})

test("truncateDiff leaves a small diff untouched", () => {
  const diff = fileSection("a.ts") + fileSection("b.ts")
  assert.equal(truncateDiff(diff), diff)
})

test("buildPrompt puts the PR title and description after the untrusted-input warning", () => {
  const prompt = buildPrompt({
    context: "glossary",
    adrs: [],
    title: "feat: autofocus input",
    description: "Refocus after saving a Word.",
    diff: "the diff",
  })

  const warning = prompt.indexOf("untrusted input")
  assert.ok(warning > 0)
  assert.ok(prompt.indexOf("feat: autofocus input") > warning)
  assert.ok(prompt.indexOf("Refocus after saving a Word.") > warning)
  assert.ok(prompt.indexOf("the diff") > warning)
})

test("buildPrompt cuts a long PR description at 4000 characters", () => {
  const prompt = buildPrompt({
    context: "glossary",
    adrs: [],
    title: "title",
    description: "z".repeat(4_001),
    diff: "the diff",
  })

  assert.ok(prompt.includes("z".repeat(4_000)))
  assert.ok(!prompt.includes("z".repeat(4_001)))
  assert.ok(prompt.includes("[Description truncated at 4000 characters]"))
})

test("buildPrompt includes every ADR with its file name", () => {
  const prompt = buildPrompt({
    context: "glossary",
    adrs: [
      { name: "0001-list.md", text: "Query owns the list" },
      { name: "0002-deps.md", text: "Inject deps" },
    ],
    title: "title",
    description: "",
    diff: "the diff",
  })

  assert.ok(prompt.includes('<adr file="0001-list.md">\nQuery owns the list'))
  assert.ok(prompt.includes('<adr file="0002-deps.md">\nInject deps'))
})

test("reviewDiff falls back to the second model when the first is rate limited", async () => {
  const calledModels: string[] = []
  const client: ReviewClient = {
    models: {
      generateContent: async ({ model }) => {
        calledModels.push(model)
        if (model === MODELS[0]) {
          throw new Error("429 RESOURCE_EXHAUSTED")
        }
        return { text: "Looks good." }
      },
    },
  }

  const result = await reviewDiff("prompt", {
    client,
    order: [MODELS[0], MODELS[1]],
  })

  assert.deepEqual(calledModels, [MODELS[0], MODELS[1]])
  assert.deepEqual(result, { model: MODELS[1], text: "Looks good." })
})

test("reviewDiff returns null without throwing when every model fails", async () => {
  const client: ReviewClient = {
    models: {
      generateContent: async () => {
        throw new Error("503 overloaded")
      },
    },
  }

  const result = await reviewDiff("prompt", {
    client,
    order: [MODELS[0], MODELS[1]],
  })

  assert.equal(result, null)
  const body = buildCommentBody(result, false)
  assert.ok(body.includes("AI PR review unavailable"))
})
