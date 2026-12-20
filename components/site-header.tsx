"use client"

import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"

import { SessionSummaryDialog } from "@/components/session-summary-dialog"
import { ThemeToggle } from "@/components/theme-toggle"
import { buttonVariants } from "@/components/ui/button"

export function SiteHeader() {
  const segment = useSelectedLayoutSegment()

  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
        <Link href="/" className="font-heading text-sm font-medium">
          Vocab
        </Link>
        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1">
            <Link
              href="/"
              className={buttonVariants({
                variant: segment === null ? "default" : "ghost",
                size: "sm",
              })}
            >
              Words
            </Link>
            <Link
              href="/review"
              className={buttonVariants({
                variant: segment === "review" ? "default" : "ghost",
                size: "sm",
              })}
            >
              Review
            </Link>
          </nav>
          <SessionSummaryDialog />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
