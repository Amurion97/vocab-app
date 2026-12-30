import assert from "node:assert/strict"
import test from "node:test"

import { UsageCheckBusyError, type UsageCheck } from "@/lib/clients"
import { parseIssues } from "@/lib/services"
import { handleUsageCheck, type UsageCheckDeps } from "@/lib/services"

const passedMeaning: UsageCheck = {
  wordPresent: true,
  usedCorrectly: true,
  feedback: "Used with the right meaning.",
  suggestion: null,
}

function standIns(): UsageCheckDeps {
  return {
    checkMeaning: async () => {
      throw new Error("Meaning check should not run")
    },
    checkLanguageTool: async () => {
      throw new Error("LanguageTool should not run")
    },
    checkGroq: async () => {
      throw new Error("Groq should not run")
    },
    findWord: async () => {
      throw new Error("Word lookup should not run")
    },
    saveAttempt: async () => {
      throw new Error("Save should not run")
    },
    revalidateHome: () => {
      throw new Error("Refresh should not run")
    },
  }
}

function request(body: unknown) {
  return new Request("http://localhost/api/check-usage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

test("null body returns 400 with missing word or sentence", async () => {
  const response = await handleUsageCheck(request(null), standIns())

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Missing word or sentence.",
  })
})

test("missing sentence returns 400 with missing word or sentence", async () => {
  const response = await handleUsageCheck(
    request({
      english: "run",
      vietnamese: "chạy",
      checkers: ["LanguageTool"],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Missing word or sentence.",
  })
})

test("non-string sentence returns 400 with missing word or sentence", async () => {
  const response = await handleUsageCheck(
    request({
      english: "run",
      vietnamese: "chạy",
      sentence: 123,
      checkers: ["LanguageTool"],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Missing word or sentence.",
  })
})

test("empty checker selection is rejected before any checker runs", async () => {
  const response = await handleUsageCheck(
    request({
      english: "run",
      vietnamese: "chạy",
      sentence: "The dog run fast.",
      checkers: [],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Choose LanguageTool, Groq, or both.",
  })
})

test("an unknown checker is rejected before any checker runs", async () => {
  const response = await handleUsageCheck(
    request({
      english: "run",
      vietnamese: "chạy",
      sentence: "The dog run fast.",
      checkers: ["Harper"],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Choose LanguageTool, Groq, or both.",
  })
})

test("LanguageTool only returns that checker's warning", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkLanguageTool = async () => [{ message: "Use makes." }]

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    passed: true,
    wordPresent: true,
    feedback: "Used with the right meaning.",
    suggestion: null,
    issues: [
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "LanguageTool",
      },
    ],
    grammarChecks: [
      {
        checker: "LanguageTool",
        available: true,
        suggestions: [{ message: "Use makes." }],
      },
    ],
  })
})

test("Sapling is rejected as an inactive checker", async () => {
  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["Sapling"],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Choose LanguageTool, Groq, or both.",
  })
})

test("Groq only returns that checker's warning", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkGroq = async () => [{ message: "make → makes" }]

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["Groq"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    passed: true,
    wordPresent: true,
    feedback: "Used with the right meaning.",
    suggestion: null,
    issues: [
      {
        source: "grammar",
        severity: "warning",
        message: "make → makes",
        checker: "Groq",
      },
    ],
    grammarChecks: [
      {
        checker: "Groq",
        available: true,
        suggestions: [{ message: "make → makes" }],
      },
    ],
  })
})

test("both checkers keep separate sections for the same warning", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkLanguageTool = async () => [{ message: "Use makes." }]
  deps.checkGroq = async () => [{ message: "Use makes." }]

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["LanguageTool", "Groq"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    passed: true,
    wordPresent: true,
    feedback: "Used with the right meaning.",
    suggestion: null,
    issues: [
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "LanguageTool",
      },
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "Groq",
      },
    ],
    grammarChecks: [
      {
        checker: "LanguageTool",
        available: true,
        suggestions: [{ message: "Use makes." }],
      },
      {
        checker: "Groq",
        available: true,
        suggestions: [{ message: "Use makes." }],
      },
    ],
  })
})

test("one rejected checker leaves the other checker's warning", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkGroq = async () => [{ message: "make → makes" }]

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["LanguageTool", "Groq"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.passed, true)
  assert.deepEqual(body.issues, [
    {
      source: "grammar",
      severity: "warning",
      message: "make → makes",
      checker: "Groq",
    },
  ])
  assert.deepEqual(body.grammarChecks, [
    { checker: "LanguageTool", available: false, suggestions: [] },
    {
      checker: "Groq",
      available: true,
      suggestions: [{ message: "make → makes" }],
    },
  ])
})

test("a busy Meaning check returns 503", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => {
    const error = new Error("Usage check is busy. Try again in a moment.")
    error.name = "UsageCheckBusyError"
    throw error
  }

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Usage check is busy. Try again in a moment.",
    reason: "busy",
  })
})

test("any other Meaning check failure returns 500", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => {
    throw new Error("grader exploded")
  }

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["Groq"],
    }),
    deps
  )

  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "grader exploded",
  })
})

test("a grammar warning leaves a failed Meaning check failed", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => ({
    wordPresent: true,
    usedCorrectly: false,
    feedback: "Wrong sense.",
    suggestion: "She made a mistake.",
  })
  deps.checkLanguageTool = async () => [{ message: "Use makes." }]

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He make a mistake.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    passed: false,
    wordPresent: true,
    feedback: "Wrong sense.",
    suggestion: "She made a mistake.",
    issues: [
      {
        source: "meaning",
        severity: "error",
        message: "Wrong sense.",
      },
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "LanguageTool",
      },
    ],
    grammarChecks: [
      {
        checker: "LanguageTool",
        available: true,
        suggestions: [{ message: "Use makes." }],
      },
    ],
  })
})

test("issue reader keeps meaning issues and grammar issues with or without a checker", () => {
  assert.deepEqual(
    parseIssues([
      { source: "meaning", severity: "error", message: "Wrong sense." },
      { source: "grammar", severity: "warning", message: "Old warning." },
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "LanguageTool",
      },
    ]),
    [
      { source: "meaning", severity: "error", message: "Wrong sense." },
      { source: "grammar", severity: "warning", message: "Old warning." },
      {
        source: "grammar",
        severity: "warning",
        message: "Use makes.",
        checker: "LanguageTool",
      },
    ]
  )
})

test("a selected checker with no suggestions still has a section", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkGroq = async () => []

  const response = await handleUsageCheck(
    request({
      english: "make",
      vietnamese: "làm",
      sentence: "He makes a mistake.",
      checkers: ["Groq"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    ok: true,
    passed: true,
    wordPresent: true,
    feedback: "Used with the right meaning.",
    suggestion: null,
    issues: [],
    grammarChecks: [{ checker: "Groq", available: true, suggestions: [] }],
  })
})

test("a passed Meaning check clears stored reminders when LanguageTool fails", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.findWord = async () => ({
    id: "word-1",
    english: "make",
    vietnamese: "làm",
  })
  deps.revalidateHome = () => {}
  let savedIssueUpdate: unknown = "not-saved"
  deps.saveAttempt = async (input) => {
    savedIssueUpdate = input.issueUpdate
  }

  const response = await handleUsageCheck(
    request({
      wordId: "word-1",
      sentence: "He makes a mistake.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.passed, true)
  assert.deepEqual(body.grammarChecks, [
    { checker: "LanguageTool", available: false, suggestions: [] },
  ])
  assert.deepEqual(savedIssueUpdate, { kind: "clear" })
})

test("a passed Meaning check clears stored reminders when Groq fails", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.findWord = async () => ({
    id: "word-1",
    english: "make",
    vietnamese: "làm",
  })
  deps.revalidateHome = () => {}
  let savedIssueUpdate: unknown = "not-saved"
  deps.saveAttempt = async (input) => {
    savedIssueUpdate = input.issueUpdate
  }

  const response = await handleUsageCheck(
    request({
      wordId: "word-1",
      sentence: "He makes a mistake.",
      checkers: ["Groq"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.passed, true)
  assert.deepEqual(body.grammarChecks, [
    { checker: "Groq", available: false, suggestions: [] },
  ])
  assert.deepEqual(savedIssueUpdate, { kind: "clear" })
})

function sseRequest(body: unknown, signal?: AbortSignal) {
  return new Request("http://localhost/api/check-usage", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(body),
    signal,
  })
}

async function readSseEvents(response: Response) {
  assert.equal(response.status, 200)
  assert.match(response.headers.get("content-type") ?? "", /text\/event-stream/)
  const text = await response.text()
  const events: { event: string; data: unknown }[] = []
  for (const block of text.split("\n\n")) {
    if (!block.trim()) continue
    let event = "message"
    let dataStr = ""
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) {
        event = line.slice(6).trim()
      } else if (line.startsWith("data:")) {
        dataStr = line.slice(5).trim()
      }
    }
    if (dataStr) {
      events.push({ event, data: JSON.parse(dataStr) })
    }
  }
  return events
}

test("SSE stream emits grammar, meaning, and done events with full payload parity", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => passedMeaning
  deps.checkLanguageTool = async () => [{ message: "Grammar tip." }]
  deps.checkGroq = async () => []
  deps.findWord = async () => ({
    id: "word-1",
    english: "make",
    vietnamese: "làm",
  })
  let saved = false
  deps.saveAttempt = async () => {
    saved = true
  }
  deps.revalidateHome = () => {}

  const response = await handleUsageCheck(
    sseRequest({
      wordId: "word-1",
      sentence: "He makes a cake.",
      checkers: ["LanguageTool", "Groq"],
    }),
    deps
  )

  const events = await readSseEvents(response)
  assert.equal(saved, true)

  const eventNames = events.map((e) => e.event)
  assert.ok(eventNames.includes("grammar"))
  assert.ok(eventNames.includes("meaning"))
  assert.ok(eventNames.includes("done"))

  const doneEvent = events.find((e) => e.event === "done")?.data as {
    ok: boolean
    passed: boolean
    wordPresent: boolean
    grammarChecks: unknown[]
  }
  assert.equal(doneEvent.ok, true)
  assert.equal(doneEvent.passed, true)
  assert.equal(doneEvent.wordPresent, true)
  assert.deepEqual(doneEvent.grammarChecks, [
    {
      checker: "LanguageTool",
      available: true,
      suggestions: [{ message: "Grammar tip." }],
    },
    {
      checker: "Groq",
      available: true,
      suggestions: [],
    },
  ])
})

test("SSE stream emits grammar event before slow meaning check settles", async () => {
  const deps = standIns()
  let meaningResolve: (value: UsageCheck) => void = () => {}
  deps.checkMeaning = () =>
    new Promise((resolve) => {
      meaningResolve = resolve
    })
  deps.checkLanguageTool = async () => [{ message: "Fast check." }]

  const response = await handleUsageCheck(
    sseRequest({
      english: "run",
      vietnamese: "chạy",
      sentence: "I run every day.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  assert.equal(response.status, 200)
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()

  const { value } = await reader.read()
  const chunkText = decoder.decode(value)
  assert.match(chunkText, /event:\s*grammar/)
  assert.match(chunkText, /Fast check\./)

  meaningResolve(passedMeaning)

  let remainingText = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    remainingText += decoder.decode(value)
  }

  assert.match(remainingText, /event:\s*meaning/)
  assert.match(remainingText, /event:\s*done/)
})

test("SSE stream emits retrying event when checkMeaning notifies retry", async () => {
  const deps = standIns()
  deps.checkMeaning = async (_params, onRetry) => {
    onRetry?.({ attempt: 2, maxAttempts: 3, delayMs: 1000 })
    return passedMeaning
  }
  deps.checkLanguageTool = async () => []

  const response = await handleUsageCheck(
    sseRequest({
      english: "run",
      vietnamese: "chạy",
      sentence: "I run fast.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  const events = await readSseEvents(response)
  const retryEvent = events.find((e) => e.event === "retrying")
  assert.deepEqual(retryEvent?.data, {
    attempt: 2,
    maxAttempts: 3,
    delayMs: 1000,
  })
})

test("SSE stream emits error event with reason busy when checkMeaning is busy", async () => {
  const deps = standIns()
  deps.checkMeaning = async () => {
    throw new UsageCheckBusyError()
  }
  deps.checkLanguageTool = async () => []

  const response = await handleUsageCheck(
    sseRequest({
      english: "run",
      vietnamese: "chạy",
      sentence: "I run fast.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  const events = await readSseEvents(response)
  const errorEvent = events.find((e) => e.event === "error")
  assert.deepEqual(errorEvent?.data, {
    ok: false,
    error: "Usage check is busy. Try again in a moment.",
    reason: "busy",
  })
})

test("SSE stream abort before saveAttempt does not persist review attempt", async () => {
  const deps = standIns()
  deps.findWord = async () => ({
    id: "word-1",
    english: "run",
    vietnamese: "chạy",
  })
  let saved = false
  deps.saveAttempt = async () => {
    saved = true
  }
  deps.revalidateHome = () => {}

  const controller = new AbortController()
  deps.checkLanguageTool = async () => {
    controller.abort()
    return []
  }
  deps.checkMeaning = async () => passedMeaning

  const response = await handleUsageCheck(
    sseRequest(
      {
        wordId: "word-1",
        sentence: "I run fast.",
        checkers: ["LanguageTool"],
      },
      controller.signal
    ),
    deps
  )

  const reader = response.body!.getReader()
  try {
    while (true) {
      const { done } = await reader.read()
      if (done) break
    }
  } catch {
    // stream aborted
  }

  assert.equal(saved, false)
})

test("SSE stream reader.cancel() without request abort skips saveAttempt and revalidateHome", async () => {
  const deps = standIns()
  deps.findWord = async () => ({
    id: "word-1",
    english: "run",
    vietnamese: "chạy",
  })
  let saved = false
  let revalidated = false
  deps.saveAttempt = async () => {
    saved = true
  }
  deps.revalidateHome = () => {
    revalidated = true
  }

  let releaseLanguageTool!: () => void
  deps.checkLanguageTool = () =>
    new Promise((resolve) => {
      releaseLanguageTool = () => resolve([])
    })
  deps.checkMeaning = async () => passedMeaning

  const response = await handleUsageCheck(
    sseRequest({
      wordId: "word-1",
      sentence: "I run fast.",
      checkers: ["LanguageTool"],
    }),
    deps
  )

  const reader = response.body!.getReader()
  await reader.read()
  await reader.cancel()
  releaseLanguageTool()
  await new Promise((resolve) => setTimeout(resolve, 10))

  assert.equal(saved, false)
  assert.equal(revalidated, false)
})

test("validation error returns JSON 400 even with Accept: text/event-stream", async () => {
  const response = await handleUsageCheck(
    sseRequest({
      english: "run",
      vietnamese: "chạy",
      sentence: "",
      checkers: ["LanguageTool"],
    }),
    standIns()
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), {
    ok: false,
    error: "Write a sentence using the word.",
  })
})
