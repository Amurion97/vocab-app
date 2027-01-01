export function normalizeAnswer(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase()
}

export function isCorrectAnswer(guess: string, target: string): boolean {
  return normalizeAnswer(guess) === normalizeAnswer(target)
}
