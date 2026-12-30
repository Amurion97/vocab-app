"use client"

import { Menu } from "@base-ui/react/menu"
import { cn } from "cn"
import { MenuIcon } from "lucide-react"
import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"
import * as React from "react"

import { SessionSummaryDialog } from "@/components/session-summary-dialog"
import { ThemeRadioGroup, ThemeToggle } from "@/components/theme-toggle"
import { buttonVariants } from "@/components/ui/button"

function MobileHeaderMenu({ segment }: { segment: string | null }) {
  const [open, setOpen] = React.useState(false)

  // Close the menu when expanding to desktop (>= sm). The trigger is hidden via
  // `sm:hidden`, but because Menu.Popup is portaled to document.body, it would
  // otherwise stay open and orphaned when rotating or resizing across breakpoints.
  React.useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 640px)")
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpen(false)
      }
    }

    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])

  return (
    <div className="sm:hidden">
      <Menu.Root open={open} onOpenChange={setOpen}>
        <Menu.Trigger
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "size-11 shrink-0 data-popup-open:bg-muted"
          )}
          aria-expanded={open}
          aria-label="Open menu"
        >
          <MenuIcon className="size-4" aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            className="z-50 outline-none"
            side="bottom"
            align="end"
            sideOffset={6}
            collisionPadding={8}
          >
            <Menu.Popup
              className={cn(
                "w-56 origin-(--transform-origin) rounded-xl bg-popover p-1 text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none",
                "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
                "motion-reduce:animate-none"
              )}
            >
              <Menu.Group>
                <Menu.GroupLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                  Pages
                </Menu.GroupLabel>
                <Menu.LinkItem
                  render={<Link href="/" />}
                  closeOnClick
                  aria-current={segment === null ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 cursor-default items-center rounded-lg px-2.5 outline-none select-none focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                    segment === null && "bg-muted font-medium"
                  )}
                >
                  Words
                </Menu.LinkItem>
                <Menu.LinkItem
                  render={<Link href="/review" />}
                  closeOnClick
                  aria-current={segment === "review" ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 cursor-default items-center rounded-lg px-2.5 outline-none select-none focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                    segment === "review" && "bg-muted font-medium"
                  )}
                >
                  Review
                </Menu.LinkItem>
              </Menu.Group>
              <Menu.Separator className="my-1 h-px bg-border" />
              <Menu.Group>
                <Menu.GroupLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                  Theme
                </Menu.GroupLabel>
                <ThemeRadioGroup />
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}

export function SiteHeader() {
  const segment = useSelectedLayoutSegment()

  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-3xl min-w-0 items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0 font-heading text-sm font-medium">
          Vocab
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <nav className="hidden items-center gap-1 sm:flex">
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
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <MobileHeaderMenu segment={segment} />
        </div>
      </div>
    </header>
  )
}
